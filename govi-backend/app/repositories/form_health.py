"""Truy vấn tổng hợp cho dashboard Form Health — TOÀN BỘ SQL của tính năng này
nằm ở đây, đúng nguyên tắc "service không viết SQL".

Nguyên tắc (giữ nguyên từ bản Drizzle ở portal):

- **Aggregate lúc query, không dựng bảng tổng hợp.** Lưu raw, tính lúc đọc
  (`docs/telemetry-spec.md`). Dữ liệu demo còn nhỏ nên đủ nhanh; khi nào chậm thì
  thêm materialized view, KHÔNG đổi shape trả về.
- **Mốc thời gian luôn là `created_at` (giờ server), không bao giờ `client_ts`** —
  giờ máy người dân không đáng tin (spec §1.1).
- Repo trả về SỐ LIỆU THÔ (list các mapping). Zero-fill, friction score, cắt top-N,
  gộp "khác" là chuyện của service.

Mọi giá trị do người dùng đưa vào (`procedure_id`, `field_id`, `limit`) đều đi qua
bind param của SQLAlchemy — không nội suy chuỗi, nên `%` hay dấu nháy trong mã thủ
tục ("1.004194") không bao giờ thành một mảnh SQL.

**SQL ở đây cố ý viết bằng phần giao của Postgres và SQLite**, dù chạy thật chỉ
trên Postgres. Lý do: bộ test dựng SQLite in-memory, và một tầng tổng hợp không
test được thì không ai chứng minh nổi nó còn đúng sau khi sửa. Cụ thể:

- `date(created_at)` thay cho `to_char(date_trunc('day', ...), 'YYYY-MM-DD')`.
  Postgres trả kiểu `date`, SQLite trả chuỗi — `_day_str` chuẩn hoá về `YYYY-MM-DD`.
- Mã lỗi hay gặp nhất lấy bằng `row_number() over (...)` thay cho `mode() within
  group (...)`: ordered-set aggregate là đồ riêng của Postgres. Bản window còn
  hơn ở chỗ hoà phiếu thì phá bằng mã lỗi tăng dần → kết quả tất định.
- `filter (where ...)` giữ nguyên: SQLite ≥ 3.30 có.
"""

from datetime import date, datetime
from typing import Any

from sqlalchemy import DateTime, bindparam, text
from sqlalchemy.ext.asyncio import AsyncSession

# Tham số mốc thời gian PHẢI khai kiểu. Không khai thì `text()` giao thẳng object
# datetime cho driver: sqlite3 tự chuyển thành "YYYY-MM-DDTHH:MM:SS" (có chữ T)
# trong khi cột lưu "YYYY-MM-DD HH:MM:SS" — so sánh chuỗi lệch, và bộ lọc thời
# gian âm thầm trả sai chứ không báo lỗi. Khai kiểu thì SQLAlchemy dùng đúng bộ
# chuyển của dialect, giống hệt lúc ghi.
_DT_PARAMS = ("since", "until")

# Bộ đếm dùng lại ở nhiều query. `filter (where ...)` để một lượt quét trả nhiều
# phép đếm khác nhau, thay vì quét lại bảng cho từng loại sự kiện.
_SESSIONS = "count(distinct session_id) filter (where type = 'form_open')"
_HANDOFFS = "count(distinct session_id) filter (where type = 'form_handoff')"
_ERRORS = "count(*) filter (where type = 'field_error')"
_ABANDONS = "count(*) filter (where type = 'field_abandon')"
# Mã lỗi trống quy về 'unknown' — vẫn phải đếm, mất dấu mới là tệ.
_CODE = "coalesce(error_code, 'unknown')"
_DAY = "date(created_at)"


def _day_str(value: Any) -> str:
    """Postgres trả `datetime.date`, SQLite trả chuỗi — cả hai về `YYYY-MM-DD`."""
    if isinstance(value, date | datetime):
        return value.isoformat()[:10]
    return str(value)[:10]


class FormHealthRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def _rows(self, sql: str, params: dict[str, Any]) -> list[dict[str, Any]]:
        stmt = text(sql)
        dt_keys = [k for k in _DT_PARAMS if k in params]
        if dt_keys:
            stmt = stmt.bindparams(
                *[bindparam(k, type_=DateTime(timezone=True)) for k in dt_keys]
            )
        result = await self.session.execute(stmt, params)
        rows = [dict(r) for r in result.mappings().all()]
        for row in rows:
            if "day" in row:
                row["day"] = _day_str(row["day"])
        return rows

    async def _row(self, sql: str, params: dict[str, Any]) -> dict[str, Any] | None:
        rows = await self._rows(sql, params)
        return rows[0] if rows else None

    # ── Tổng quan ────────────────────────────────────────────────────────

    async def overview_counts(
        self, since: datetime, until: datetime | None = None
    ) -> dict[str, int]:
        """Bộ đếm thô của MỘT khoảng. `until=None` = tới hiện tại (kỳ này);
        có `until` = kỳ liền trước, nửa khoảng [since, until)."""
        where = "created_at >= :since"
        params: dict[str, Any] = {"since": since}
        if until is not None:
            where += " and created_at < :until"
            params["until"] = until

        row = await self._row(
            f"""
            select {_SESSIONS} as sessions,
                   {_HANDOFFS} as handoffs,
                   {_ERRORS} as errors,
                   count(distinct procedure_id) as procedures
            from field_events
            where {where}
            """,
            params,
        )
        empty = {"sessions": 0, "handoffs": 0, "errors": 0, "procedures": 0}
        return {k: int(row[k] or 0) for k in empty} if row else empty

    # ── Bảng xếp hạng ────────────────────────────────────────────────────

    async def field_friction(self, since: datetime, limit: int) -> list[dict[str, Any]]:
        """Field gây rối nhất — xếp theo số lỗi rồi tới số lần bỏ cuộc.

        `top` là mã lỗi hay gặp nhất của chính field đó, lấy bằng window function
        rồi join vào (xem chú thích đầu file: `mode()` là đồ riêng Postgres).
        Mã lỗi NULL bị loại, đúng như `mode()` vẫn bỏ qua NULL.
        """
        return await self._rows(
            f"""
            with agg as (
                select procedure_id,
                       field_id,
                       {_ERRORS} as errors,
                       {_ABANDONS} as abandons,
                       avg(duration_ms) filter (where type = 'field_dwell') as avg_dwell_ms
                from field_events
                where created_at >= :since and field_id is not null
                group by procedure_id, field_id
                having count(*) filter (where type in ('field_error', 'field_abandon')) > 0
            ),
            ranked as (
                select procedure_id,
                       field_id,
                       error_code,
                       row_number() over (
                           partition by procedure_id, field_id
                           order by count(*) desc, error_code
                       ) as rn
                from field_events
                where created_at >= :since
                  and type = 'field_error'
                  and field_id is not null
                  and error_code is not null
                group by procedure_id, field_id, error_code
            )
            select agg.procedure_id,
                   agg.field_id,
                   agg.errors,
                   agg.abandons,
                   agg.avg_dwell_ms,
                   ranked.error_code as top_error_code
            from agg
            left join ranked
              on ranked.procedure_id = agg.procedure_id
             and ranked.field_id = agg.field_id
             and ranked.rn = 1
            order by agg.errors desc, agg.abandons desc
            limit :limit
            """,
            {"since": since, "limit": limit},
        )

    async def procedure_counts(self, since: datetime) -> list[dict[str, Any]]:
        """Bộ đếm theo thủ tục. KHÔNG limit ở đây: friction score tính ở service
        rồi mới xếp hạng — cắt trước là cắt nhầm."""
        return await self._rows(
            f"""
            select procedure_id,
                   {_SESSIONS} as sessions,
                   {_HANDOFFS} as handoffs,
                   {_ERRORS} as errors,
                   {_ABANDONS} as abandons
            from field_events
            where created_at >= :since
            group by procedure_id
            """,
            {"since": since},
        )

    async def error_breakdown(self, since: datetime, limit: int) -> list[dict[str, Any]]:
        return await self._rows(
            f"""
            select {_CODE} as error_code, count(*) as count
            from field_events
            where created_at >= :since and type = 'field_error'
            group by {_CODE}
            order by count(*) desc
            limit :limit
            """,
            {"since": since, "limit": limit},
        )

    # ── Biểu đồ ──────────────────────────────────────────────────────────

    async def daily_counts(self, since: datetime) -> list[dict[str, Any]]:
        """Chỉ những ngày CÓ dữ liệu. Zero-fill là việc của service."""
        return await self._rows(
            f"""
            select {_DAY} as day,
                   {_SESSIONS} as sessions,
                   {_HANDOFFS} as handoffs,
                   {_ERRORS} as errors
            from field_events
            where created_at >= :since
            group by date(created_at)
            """,
            {"since": since},
        )

    async def funnel_counts(self, since: datetime) -> dict[str, int]:
        """Đếm theo PHIÊN chứ không theo sự kiện: một phiên soát 5 lần vẫn chỉ là
        một phiên đã-tới-bậc-soát. Đếm sự kiện sẽ thổi phồng bậc giữa."""
        row = await self._row(
            f"""
            select {_SESSIONS} as opened,
                   count(distinct session_id) filter (where type = 'validate_run') as validated,
                   {_HANDOFFS} as handed
            from field_events
            where created_at >= :since
            """,
            {"since": since},
        )
        empty = {"opened": 0, "validated": 0, "handed": 0}
        return {k: int(row[k] or 0) for k in empty} if row else empty

    async def event_mix(self, since: datetime) -> list[dict[str, Any]]:
        return await self._rows(
            """
            select type, count(*) as count
            from field_events
            where created_at >= :since
            group by type
            order by count(*) desc
            """,
            {"since": since},
        )

    async def field_error_cells(self, since: datetime) -> list[dict[str, Any]]:
        """Toàn bộ ô (thủ tục, field, mã lỗi). Cắt top-N làm ở service vì phải
        biết tổng của từng field/từng mã trước khi biết giữ cái nào."""
        return await self._rows(
            f"""
            select procedure_id, field_id, {_CODE} as error_code, count(*) as count
            from field_events
            where created_at >= :since
              and type = 'field_error'
              and field_id is not null
            group by procedure_id, field_id, {_CODE}
            """,
            {"since": since},
        )

    # ── Chi tiết một ô nhập (drawer) ─────────────────────────────────────

    _SCOPE = "created_at >= :since and procedure_id = :procedure_id and field_id = :field_id"

    async def field_event_counts(self, **p: Any) -> list[dict[str, Any]]:
        return await self._rows(
            f"""
            select type, count(*) as count
            from field_events
            where {self._SCOPE}
            group by type
            order by count(*) desc
            """,
            p,
        )

    async def field_error_counts(self, **p: Any) -> list[dict[str, Any]]:
        return await self._rows(
            f"""
            select {_CODE} as error_code, count(*) as count
            from field_events
            where {self._SCOPE} and type = 'field_error'
            group by {_CODE}
            order by count(*) desc
            """,
            p,
        )

    async def field_totals(self, **p: Any) -> dict[str, Any]:
        row = await self._row(
            f"""
            select count(distinct session_id) as sessions,
                   avg(duration_ms) filter (where type = 'field_dwell') as avg_dwell_ms,
                   avg(edit_count) filter (where type = 'field_dwell') as avg_edit_count,
                   {_ABANDONS} as abandons
            from field_events
            where {self._SCOPE}
            """,
            p,
        )
        return row or {
            "sessions": 0,
            "avg_dwell_ms": None,
            "avg_edit_count": None,
            "abandons": 0,
        }

    async def field_daily_errors(self, **p: Any) -> list[dict[str, Any]]:
        return await self._rows(
            f"""
            select {_DAY} as day, {_ERRORS} as errors
            from field_events
            where {self._SCOPE}
            group by date(created_at)
            """,
            p,
        )
