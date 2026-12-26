"""Sinh telemetry GIẢ cho ĐÚNG MỘT thủ tục, đủ ngưỡng để `analyze` ra gợi ý nháp.

Khác `seed_demo.py` (rải mỏng 2 thủ tục để dashboard Form Health nhìn được),
script này bơm tập trung vào một thủ tục cho tới khi vượt `insight_min_sessions`,
mục đích là chạy thử end-to-end vòng đời gợi ý: seed → analyze → duyệt ở portal
→ thấy callout trên cổng thật.

    python scripts/seed_procedure.py 2.001646              # ô khó chọn tự động
    python scripts/seed_procedure.py 2.001646 --field ma_so_thue
    python scripts/seed_procedure.py 2.001646 --sessions 80
    python scripts/seed_procedure.py --clean               # xoá dữ liệu script này sinh

Danh sách ô KHÔNG gõ tay — đọc từ `app/data/forms.json` (bản sao của `forms.js`),
nên ô seed luôn là ô extension thật sự render. Thủ tục chưa có trong forms.js thì
extension không dựng form, seed cũng vô nghĩa — script báo lỗi và dừng.

Giữ đúng nguyên tắc telemetry-spec §0: KHÔNG một giá trị người dân điền nào.
Mọi dòng mang `meta.seed = "procedure"` nên `--clean` xoá đúng chúng, không đụng
dữ liệu thật lẫn dữ liệu của `seed_demo.py`.
"""

import argparse
import asyncio
import random
import sys
import uuid
from datetime import datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import insert, text  # noqa: E402

from app.core.config import settings  # noqa: E402
from app.core.database import AsyncSessionLocal, engine, mask_database_url  # noqa: E402
from app.models.field_event import FieldEvent  # noqa: E402
from app.services.insights.form_defs import get_form  # noqa: E402

SEED_TAG = "procedure"
DAYS = 45  # gọn hơn lookback 90 ngày, đủ để không dồn hết vào một ngày
BATCH = 400

# Ngưỡng ở evidence.py: repeat_edit ≥ 0.30 | error ≥ 0.25 | abandon ≥ 0.10 |
# p90 dwell ≥ 15s. Ô "khó" phải vượt ÍT NHẤT một cái, nếu không `needs_help`
# trả False và analyze im lặng — đúng thiết kế, nhưng làm người thử tưởng hỏng.
#
# ⚠️ `max_edits` của EASY phải là 1 (→ `edit_count` luôn = 1). Để 2 thì
# `1 + randrange(2)` cho ra 1 hoặc 2, tức ~50% lần rời ô có ≥2 sửa, vượt
# REPEAT_EDIT_THRESHOLD=0.30 → MỌI ô đều `needs_help` và analyze sinh gợi ý cho
# cả form. Đã dính đúng bẫy này lần chạy đầu: 12/12 ô "đạt tiêu chí".
HARD = {"error_rate": 0.45, "abandon_weight": 3.0, "dwell_max_ms": 22_000, "max_edits": 6}
EASY = {"error_rate": 0.04, "abandon_weight": 1.0, "dwell_max_ms": 5_000, "max_edits": 1}

# Mã lỗi phải nằm trong docs/error-codes.md — generator dùng chúng làm ngữ cảnh.
CODES_BY_TYPE = {
    "date": ["date_format"],
    "tel": ["phone_format"],
    "email": ["email_format"],
    "number": ["required_missing"],
    "select": ["required_missing"],
}
DEFAULT_CODES = ["required_missing", "llm_flag"]


def pick_fields(procedure_id: str, wanted: str | None) -> tuple[list[dict], str]:
    """Trả (danh sách ô, id ô khó). Ô khó là ô sẽ vượt ngưỡng → ra gợi ý."""
    form = get_form(procedure_id)
    if not form:
        raise SystemExit(
            f"Thủ tục {procedure_id} không có trong app/data/forms.json.\n"
            "→ Extension chưa cấu hình form cho thủ tục này nên không có gì để seed.\n"
            "  Thêm khoá vào govi-widget/apps/extension/forms.js rồi sinh lại forms.json\n"
            "  (lệnh ở đầu app/services/insights/form_defs.py)."
        )

    fields = [f for f in form.get("fields", []) if f.get("id")]
    if not fields:
        raise SystemExit(f"Thủ tục {procedure_id} không có ô nhập nào trong forms.json.")

    ids = [f["id"] for f in fields]
    if wanted:
        if wanted not in ids:
            raise SystemExit(
                f"Ô '{wanted}' không có trong thủ tục {procedure_id}.\n"
                f"Các ô hiện có: {', '.join(ids)}"
            )
        return fields, wanted

    # Không chỉ định thì chọn ô có khả năng sinh gợi ý HAY nhất. Thứ tự ưu tiên
    # phản ánh việc LLM cần ngữ cảnh để viết được câu tử tế: ô `select` (người
    # dân hay chọn nhầm mục) → ô có `hint` (đã có sẵn ràng buộc để diễn giải) →
    # ô bắt buộc bất kỳ. Ô như "họ tên" tuy bắt buộc nhưng chẳng có gì để gợi ý.
    for f in fields:
        if f.get("type") == "select":
            return fields, f["id"]
    for f in fields:
        if f.get("hint"):
            return fields, f["id"]
    for f in fields:
        if f.get("required"):
            return fields, f["id"]
    return fields, ids[0]


def codes_for(field: dict) -> list[str]:
    return CODES_BY_TYPE.get(field.get("type", ""), DEFAULT_CODES)


def build_rows(procedure_id: str, fields: list[dict], hard_id: str, sessions: int) -> list[dict]:
    rows: list[dict] = []

    def push(session_id, type_, at, **extra):
        rows.append(
            {
                "id": uuid.uuid4(),
                "event_id": uuid.uuid4(),
                "session_id": session_id,
                "procedure_id": procedure_id,
                "field_id": extra.get("field_id"),
                "type": type_,
                "error_code": extra.get("error_code"),
                "severity": extra.get("severity"),
                "duration_ms": extra.get("duration_ms"),
                "edit_count": extra.get("edit_count"),
                "meta": {"seed": SEED_TAG, **extra.get("meta", {})},
                "client_ts": int(at.timestamp() * 1000),
                "created_at": at,
            }
        )

    for i in range(sessions):
        session_id = uuid.uuid4()
        at = (datetime.now() - timedelta(days=i % DAYS)).replace(
            hour=8 + random.randrange(10),
            minute=random.randrange(60),
            second=0,
            microsecond=0,
        )

        push(session_id, "form_open", at)

        issues = 0
        for f in fields:
            profile = HARD if f["id"] == hard_id else EASY
            dwell = round(1500 + random.random() * profile["dwell_max_ms"])
            push(
                session_id,
                "field_dwell",
                at,
                field_id=f["id"],
                duration_ms=dwell,
                edit_count=1 + random.randrange(profile["max_edits"]),
                meta={"first_input_ms": round(dwell * 0.3)},
            )

            if random.random() < profile["error_rate"]:
                issues += 1
                push(
                    session_id,
                    "field_error",
                    at,
                    field_id=f["id"],
                    error_code=random.choice(codes_for(f)),
                    severity="error",
                )

        push(
            session_id,
            "validate_run",
            at,
            meta={"issue_count": issues, "ready": issues == 0},
        )

        # ~35% bỏ dở, dồn về ô khó — abandon_rate của ô đó vượt ngưỡng 0.10.
        if random.random() < 0.35:
            push(
                session_id,
                "field_abandon",
                at,
                field_id=hard_id,
                meta={"reached_ready": False},
            )
        else:
            push(session_id, "form_handoff", at)

    return rows


async def clean() -> None:
    async with AsyncSessionLocal() as session:
        result = await session.execute(
            text("delete from field_events where meta->>'seed' = :tag"),
            {"tag": SEED_TAG},
        )
        await session.commit()
        print(f"Đã xoá {result.rowcount} event.")


async def seed(procedure_id: str, wanted_field: str | None, sessions: int) -> None:
    fields, hard_id = pick_fields(procedure_id, wanted_field)
    rows = build_rows(procedure_id, fields, hard_id, sessions)

    async with AsyncSessionLocal() as session:
        for start in range(0, len(rows), BATCH):
            await session.execute(insert(FieldEvent), rows[start : start + BATCH])
        await session.commit()

    print(f"Đã chèn {len(rows)} event cho {procedure_id} ({sessions} phiên).")
    print(f"Ô được bơm cho vượt ngưỡng: {hard_id}")
    print(f"Các ô khác: {', '.join(f['id'] for f in fields if f['id'] != hard_id)}")
    print()
    print("Bước tiếp:")
    print(f"  python scripts/run_insight_analysis.py {procedure_id}")
    print("  → mở portal /goi-y, tab 'Chờ duyệt', duyệt gợi ý")
    print(f"  curl -s 'http://localhost:8000/api/v1/insights?procedure_id={procedure_id}'")
    print()
    print("Xoá lại: python scripts/seed_procedure.py --clean")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("procedure_id", nargs="?", help="Mã thủ tục, ví dụ 2.001646")
    parser.add_argument("--field", help="Ép ô nào là ô 'khó' (mặc định tự chọn)")
    parser.add_argument(
        "--sessions",
        type=int,
        default=60,
        help=f"Số phiên (mặc định 60; ngưỡng tối thiểu là {settings.insight_min_sessions})",
    )
    parser.add_argument("--clean", action="store_true", help="Xoá dữ liệu script này sinh")
    args = parser.parse_args()

    print(f"Database: {mask_database_url(settings.database_url)}")

    if not args.clean:
        if not args.procedure_id:
            parser.error("thiếu mã thủ tục (hoặc dùng --clean)")
        if args.sessions < settings.insight_min_sessions:
            print(
                f"⚠️  {args.sessions} phiên < ngưỡng {settings.insight_min_sessions} "
                "→ analyze sẽ bỏ qua, không sinh gợi ý nào."
            )

    # MỘT vòng lặp cho cả việc chèn lẫn `engine.dispose()`. Tách thành hai
    # `asyncio.run()` thì lần thứ hai chạy trên vòng lặp mới, còn connection của
    # asyncpg lại thuộc vòng lặp cũ đã đóng → nôn ra `RuntimeError: Event loop is
    # closed` sau khi đã commit xong. Dữ liệu vẫn vào, nhưng traceback làm người
    # chạy tưởng seed hỏng.
    async def run() -> None:
        try:
            if args.clean:
                await clean()
            else:
                await seed(args.procedure_id, args.field, args.sessions)
        finally:
            await engine.dispose()

    asyncio.run(run())


if __name__ == "__main__":
    main()
