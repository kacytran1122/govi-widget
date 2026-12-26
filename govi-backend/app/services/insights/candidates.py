"""Quét `field_events` → Evidence cho từng ô. Chỉ ĐỌC, không phán xét.

Phán xét ("ô này có cần cứu không") là việc của `evidence.py` — tách ra để phần
quyết định test được bằng số, không cần dựng DB.

Cú pháp cố ý giữ PORTABLE (không `percentile_cont`, không `mode() WITHIN GROUP`):
test chạy SQLite, prod chạy Postgres, và ở quy mô này chênh lệch hiệu năng không
đáng để đánh đổi lấy việc không test được.
"""

from collections import defaultdict
from datetime import datetime, timedelta, timezone

from sqlalchemy import func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from app.models.field_event import FieldEvent
from app.services.insights.evidence import Evidence, percentile


async def collect_evidence(
    session: AsyncSession,
    *,
    window_days: int,
    min_sessions: int,
    procedure_id: str | None = None,
    now: datetime | None = None,
) -> list[Evidence]:
    """Trả Evidence của mọi ô đạt ngưỡng số phiên tối thiểu.

    `now` tiêm vào để test tất định — không đọc đồng hồ trong thân hàm ngoài
    dòng biên này.
    """
    now = now or datetime.now(timezone.utc)
    since = now - timedelta(days=window_days)

    stmt = select(
        FieldEvent.procedure_id,
        FieldEvent.field_id,
        FieldEvent.type,
        FieldEvent.session_id,
        FieldEvent.duration_ms,
        FieldEvent.edit_count,
        FieldEvent.error_code,
    ).where(FieldEvent.created_at >= since, FieldEvent.field_id.is_not(None))
    if procedure_id:
        stmt = stmt.where(FieldEvent.procedure_id == procedure_id)

    rows = (await session.execute(stmt)).all()

    dwell_ms: dict[tuple[str, str], list[int]] = defaultdict(list)
    edits: dict[tuple[str, str], list[int]] = defaultdict(list)
    sessions: dict[tuple[str, str], set] = defaultdict(set)
    errors: dict[tuple[str, str], int] = defaultdict(int)
    abandons: dict[tuple[str, str], int] = defaultdict(int)
    codes: dict[tuple[str, str], dict[str, int]] = defaultdict(lambda: defaultdict(int))

    for procedure, fid, etype, session_id, duration, edit_count, code in rows:
        key = (procedure, fid)
        if etype == "field_dwell":
            sessions[key].add(session_id)
            if duration is not None:
                dwell_ms[key].append(int(duration))
            edits[key].append(int(edit_count or 0))
        elif etype == "field_error":
            errors[key] += 1
            codes[key][code or "unknown"] += 1
        elif etype == "field_abandon":
            abandons[key] += 1

    out: list[Evidence] = []
    for key, session_ids in sessions.items():
        touched = len(session_ids)
        if touched < min_sessions:
            continue  # dưới ngưỡng thì im lặng — spec §0.5
        procedure, fid = key
        edit_list = edits[key] or [0]
        code_counts = dict(codes[key])
        out.append(
            Evidence(
                procedure_id=procedure,
                field_id=fid,
                sessions_touched=touched,
                p90_dwell_ms=percentile(dwell_ms[key], 0.9),
                avg_edit_count=sum(edit_list) / len(edit_list),
                repeat_edit_rate=sum(1 for e in edit_list if e >= 2) / len(edit_list),
                error_rate=errors[key] / touched,
                abandon_rate=abandons[key] / touched,
                top_error_code=(
                    max(code_counts, key=code_counts.get) if code_counts else None
                ),
                window_days=window_days,
                error_codes=code_counts,
            )
        )
    return out


async def has_any_events(session: AsyncSession) -> bool:
    """Dùng cho thông điệp lỗi tử tế: chưa có dữ liệu khác hẳn với có dữ liệu
    nhưng chưa ô nào đạt ngưỡng."""
    result = await session.execute(select(func.count()).select_from(FieldEvent))
    return int(result.scalar_one()) > 0
