"""Nghiệp vụ dashboard Form Health: biến số đếm thô của repository thành đúng
hình dạng portal đang vẽ.

Mọi quyết định "vì sao lại tính thế" nằm ở đây — friction score, zero-fill ngày
trống, cắt top-N, gộp lát "khác", `delta = null` khi kỳ trước bằng 0. Trước đây
chỗ này là JavaScript chạy sau truy vấn Drizzle trong portal; chuyển sang backend
thì nó phải chạy nguyên vẹn ở server, không được rơi rớt cái nào.
"""

from datetime import UTC, datetime, timedelta

from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories.form_health import FormHealthRepository
from app.schemas.form_health import (
    DailyErrors,
    DailyPoint,
    ErrorBreakdown,
    EventCount,
    EventMix,
    FieldDetail,
    FieldErrorMatrix,
    FieldFriction,
    FunnelStep,
    MatrixCell,
    MatrixField,
    Metric,
    OverviewStats,
    ProcedureHealth,
    RangeKey,
)

# Phễu: thứ tự các bậc là CÓ NGHĨA — đổi chỗ là sai.
FUNNEL_STEPS = ("form_open", "validate_run", "form_handoff")
# Cơ cấu sự kiện: giữ 5 lát đầu, phần đuôi gộp lại.
EVENT_MIX_KEEP = 5
OTHER_LABEL = "khac"
# Lưới ô-nhập × mã-lỗi: quá ngần này lớp thì các bậc màu cạnh nhau nhoè.
MATRIX_MAX_FIELDS = 8
MATRIX_MAX_CODES = 5


def _days_ago(days: int) -> datetime:
    return datetime.now(UTC) - timedelta(days=days)


def _day_keys(days: int) -> list[str]:
    """Danh sách ngày `YYYY-MM-DD` của khoảng, KỂ CẢ ngày không có dữ liệu."""
    return [_days_ago(i).date().isoformat() for i in range(days - 1, -1, -1)]


def _delta(current: float, previous: float) -> float | None:
    """Biến động tương đối. Kỳ trước bằng 0 → `None`: "tăng vô hạn" không nói lên
    điều gì, thà không hiện pill còn hơn hiện một con số vô nghĩa."""
    if previous == 0:
        return None
    return (current - previous) / previous


def _metric(current: float, previous: float) -> Metric:
    return Metric(value=current, delta=_delta(current, previous))


def _rate(sessions: int, handoffs: int) -> float:
    return handoffs / sessions if sessions else 0.0


def friction_score(*, sessions: int, completion_rate: float, errors: int, abandons: int) -> int:
    """Friction Score 0–100 (spec Phụ lục A). Càng cao càng rắc rối.

    Trộn 3 tín hiệu, mỗi cái chuẩn hoá về 0–1 rồi chặn trần:
      - chưa hoàn tất (trọng số 50) — tín hiệu mạnh nhất
      - lỗi / phiên      (trọng số 30), coi 5 lỗi/phiên là kịch trần
      - bỏ cuộc / phiên  (trọng số 20)

    Con số cụ thể là heuristic để XẾP HẠNG, không phải đo lường tuyệt đối.
    """
    if sessions == 0:
        return 0
    incomplete = 1 - completion_rate
    error_load = min(errors / sessions / 5, 1)
    abandon_load = min(abandons / sessions, 1)
    return round(incomplete * 50 + error_load * 30 + abandon_load * 20)


def _num(value) -> float | None:
    return None if value is None else float(value)


class FormHealthService:
    def __init__(self, session: AsyncSession) -> None:
        self.repo = FormHealthRepository(session)

    # ── Tổng quan ────────────────────────────────────────────────────────

    async def overview(self, range_key: RangeKey) -> OverviewStats:
        days = range_key.days
        now = await self.repo.overview_counts(_days_ago(days))
        # Kỳ liền TRƯỚC, cùng độ dài. Vd `30d`: [-60 ngày, -30 ngày).
        before = await self.repo.overview_counts(_days_ago(days * 2), _days_ago(days))

        return OverviewStats(
            sessions=_metric(now["sessions"], before["sessions"]),
            completion_rate=_metric(
                _rate(now["sessions"], now["handoffs"]),
                _rate(before["sessions"], before["handoffs"]),
            ),
            errors=_metric(now["errors"], before["errors"]),
            procedures=_metric(now["procedures"], before["procedures"]),
        )

    # ── Bảng xếp hạng ────────────────────────────────────────────────────

    async def field_friction(self, range_key: RangeKey, limit: int) -> list[FieldFriction]:
        rows = await self.repo.field_friction(_days_ago(range_key.days), limit)
        return [
            FieldFriction(
                procedure_id=r["procedure_id"],
                field_id=r["field_id"] or "—",
                errors=r["errors"],
                abandons=r["abandons"],
                top_error_code=r["top_error_code"],
                avg_dwell_ms=_num(r["avg_dwell_ms"]),
            )
            for r in rows
        ]

    async def procedure_health(self, range_key: RangeKey, limit: int) -> list[ProcedureHealth]:
        rows = await self.repo.procedure_counts(_days_ago(range_key.days))

        items = []
        for r in rows:
            completion_rate = _rate(r["sessions"], r["handoffs"])
            items.append(
                ProcedureHealth(
                    procedure_id=r["procedure_id"],
                    sessions=r["sessions"],
                    completion_rate=completion_rate,
                    errors=r["errors"],
                    friction_score=friction_score(
                        sessions=r["sessions"],
                        completion_rate=completion_rate,
                        errors=r["errors"],
                        abandons=r["abandons"],
                    ),
                )
            )

        # Điểm rắc rối giảm dần; hoà điểm thì thủ tục đông phiên hơn đứng trên
        # (cùng mức rắc rối, cái ảnh hưởng nhiều người hơn phải sửa trước).
        items.sort(key=lambda p: (-p.friction_score, -p.sessions))
        return items[:limit]

    async def error_breakdown(self, range_key: RangeKey, limit: int) -> list[ErrorBreakdown]:
        rows = await self.repo.error_breakdown(_days_ago(range_key.days), limit)
        # Mẫu số là tổng của PHẦN ĐÃ CẮT, giống hệt bản portal: các lát cộng lại
        # đúng 100% của biểu đồ đang hiện.
        total = sum(r["count"] for r in rows)
        return [
            ErrorBreakdown(
                error_code=r["error_code"],
                count=r["count"],
                share=r["count"] / total if total else 0.0,
            )
            for r in rows
        ]

    # ── Biểu đồ ──────────────────────────────────────────────────────────

    async def daily_series(self, range_key: RangeKey) -> list[DailyPoint]:
        rows = await self.repo.daily_counts(_days_ago(range_key.days))
        by_day = {r["day"]: r for r in rows}
        # Ngày trống vẫn phải có mặt với giá trị 0 — bỏ đi thì đường sẽ nối thẳng
        # qua khoảng lặng và bịa ra một xu hướng không có thật.
        out = []
        for day in _day_keys(range_key.days):
            r = by_day.get(day)
            out.append(
                DailyPoint(
                    day=day,
                    sessions=r["sessions"] if r else 0,
                    handoffs=r["handoffs"] if r else 0,
                    errors=r["errors"] if r else 0,
                )
            )
        return out

    async def funnel(self, range_key: RangeKey) -> list[FunnelStep]:
        c = await self.repo.funnel_counts(_days_ago(range_key.days))
        counts = (c["opened"], c["validated"], c["handed"])
        return [FunnelStep(key=k, sessions=n) for k, n in zip(FUNNEL_STEPS, counts, strict=True)]

    async def event_mix(self, range_key: RangeKey) -> list[EventMix]:
        rows = await self.repo.event_mix(_days_ago(range_key.days))
        items = [EventMix(type=r["type"], count=r["count"]) for r in rows]
        # Chỉ gộp khi phần đuôi có từ 2 loại trở lên: gộp đúng một loại thành
        # "khác" thì chẳng giấu bớt được lát nào mà lại mất tên thật của nó.
        if len(items) <= EVENT_MIX_KEEP + 1:
            return items
        tail = sum(i.count for i in items[EVENT_MIX_KEEP:])
        return [*items[:EVENT_MIX_KEEP], EventMix(type=OTHER_LABEL, count=tail)]

    async def field_error_matrix(self, range_key: RangeKey) -> FieldErrorMatrix:
        rows = await self.repo.field_error_cells(_days_ago(range_key.days))

        field_totals: dict[str, MatrixField] = {}
        code_totals: dict[str, int] = {}
        for r in rows:
            key = f"{r['procedure_id']}::{r['field_id']}"
            entry = field_totals.get(key)
            if entry is None:
                entry = MatrixField(
                    key=key,
                    procedure_id=r["procedure_id"],
                    field_id=r["field_id"] or "—",
                    total=0,
                )
                field_totals[key] = entry
            entry.total += r["count"]
            code_totals[r["error_code"]] = code_totals.get(r["error_code"], 0) + r["count"]

        fields = sorted(field_totals.values(), key=lambda f: -f.total)[:MATRIX_MAX_FIELDS]
        error_codes = [
            code
            for code, _ in sorted(code_totals.items(), key=lambda kv: -kv[1])[:MATRIX_MAX_CODES]
        ]

        keep = {f.key for f in fields}
        keep_codes = set(error_codes)
        cells = [
            MatrixCell(
                field=f"{r['procedure_id']}::{r['field_id']}",
                error_code=r["error_code"],
                count=r["count"],
            )
            for r in rows
            if f"{r['procedure_id']}::{r['field_id']}" in keep and r["error_code"] in keep_codes
        ]

        return FieldErrorMatrix(fields=fields, error_codes=error_codes, cells=cells)

    # ── Chi tiết một ô nhập ──────────────────────────────────────────────

    async def field_detail(
        self, procedure_id: str, field_id: str, range_key: RangeKey
    ) -> FieldDetail:
        scope = {
            "since": _days_ago(range_key.days),
            "procedure_id": procedure_id,
            "field_id": field_id,
        }

        by_type = await self.repo.field_event_counts(**scope)
        by_error = await self.repo.field_error_counts(**scope)
        totals = await self.repo.field_totals(**scope)
        daily = await self.repo.field_daily_errors(**scope)

        total_errors = sum(e["count"] for e in by_error)
        daily_map = {d["day"]: d["errors"] for d in daily}

        return FieldDetail(
            procedure_id=procedure_id,
            field_id=field_id,
            event_counts=[EventCount(type=r["type"], count=r["count"]) for r in by_type],
            errors=[
                ErrorBreakdown(
                    error_code=e["error_code"],
                    count=e["count"],
                    share=e["count"] / total_errors if total_errors else 0.0,
                )
                for e in by_error
            ],
            sessions=int(totals["sessions"] or 0),
            avg_dwell_ms=_num(totals["avg_dwell_ms"]),
            avg_edit_count=_num(totals["avg_edit_count"]),
            abandons=int(totals["abandons"] or 0),
            daily=[
                DailyErrors(day=day, errors=daily_map.get(day, 0))
                for day in _day_keys(range_key.days)
            ],
        )
