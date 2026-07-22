"""Sinh dữ liệu telemetry GIẢ để xem dashboard Form Health khi chưa có lượt dùng thật.

    python scripts/seed_demo.py           # chèn ~600 event trong 60 ngày qua
    python scripts/seed_demo.py --clean   # xoá sạch dữ liệu do script này sinh

CHỈ dùng cho dev/demo. Mọi dòng sinh ra đều mang `meta.seed = true` nên `--clean`
xoá đúng chúng, không đụng dữ liệu thật.

Vẫn giữ nguyên tắc của telemetry-spec: KHÔNG có giá trị người dân điền, chỉ
metadata (field nào, sự kiện gì, bao lâu, mã lỗi).

Bản gốc là `govi-portal/scripts/seed-demo.mjs`, tự đọc `.env.local` bằng regex.
Bản này dùng đúng `settings.database_url` + engine của app: một chỗ khai DB, và
`--clean` không bao giờ trỏ nhầm sang database khác với chỗ chèn.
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

# Thủ tục + ô nhập, khớp `forms.js` của extension.
PROCEDURES = [
    {
        "id": "1.004194",
        "fields": [
            "ho_ten",
            "so_dinh_danh",
            "ngay_sinh",
            "dia_chi_thuong_tru",
            "so_dien_thoai",
        ],
        # Xác suất phiên đi tới bước nộp — thủ tục này khó hơn.
        "completion": 0.48,
    },
    {
        "id": "2.001646",
        "fields": ["ten_doanh_nghiep", "ma_so_thue", "dia_chi_tru_so", "cong_suat_thiet_ke"],
        "completion": 0.71,
    },
]

# Ô càng "khó" càng hay sinh lỗi — để dashboard có thứ hạng nhìn ra được.
HARD_FIELDS = {
    "so_dinh_danh": {"rate": 0.55, "codes": ["cccd_length", "cccd_format"]},
    "ngay_sinh": {"rate": 0.34, "codes": ["date_format"]},
    "dia_chi_thuong_tru": {"rate": 0.28, "codes": ["required_missing"]},
    "ma_so_thue": {"rate": 0.30, "codes": ["required_missing"]},
    "cong_suat_thiet_ke": {"rate": 0.22, "codes": ["required_missing", "llm_flag"]},
}

DAYS = 60  # 60 ngày để kỳ trước (dùng cho % biến động) cũng có dữ liệu.
BATCH = 400  # Chèn theo lô để không vượt giới hạn tham số của Postgres (65535).


def build_rows() -> list[dict]:
    rows: list[dict] = []

    def push(session_id, procedure_id, type_, created_at, **extra):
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
                "meta": {"seed": True, **extra.get("meta", {})},
                "client_ts": int(created_at.timestamp() * 1000),
                "created_at": created_at,
            }
        )

    for day in range(DAYS):
        # Gần đây nhiều phiên hơn — để biến động kỳ này so kỳ trước là dương.
        sessions = 3 + random.randrange(5) + (2 if day < 30 else 0)

        for _ in range(sessions):
            proc = random.choice(PROCEDURES)
            session_id = uuid.uuid4()
            at = (datetime.now() - timedelta(days=day)).replace(
                hour=8 + random.randrange(10),
                minute=random.randrange(60),
                second=0,
                microsecond=0,
            )

            push(session_id, proc["id"], "form_open", at)

            issues = 0
            for field_id in proc["fields"]:
                hard = HARD_FIELDS.get(field_id)
                dwell = round(2000 + random.random() * (16000 if hard else 6000))
                push(
                    session_id,
                    proc["id"],
                    "field_dwell",
                    at,
                    field_id=field_id,
                    duration_ms=dwell,
                    edit_count=1 + random.randrange(5 if hard else 2),
                    meta={"first_input_ms": round(dwell * 0.3)},
                )

                if hard and random.random() < hard["rate"]:
                    issues += 1
                    push(
                        session_id,
                        proc["id"],
                        "field_error",
                        at,
                        field_id=field_id,
                        error_code=random.choice(hard["codes"]),
                        severity="error",
                    )

            push(
                session_id,
                proc["id"],
                "validate_run",
                at,
                meta={"issue_count": issues, "ready": issues == 0},
            )

            if random.random() < proc["completion"]:
                push(session_id, proc["id"], "form_handoff", at)
            else:
                # Bỏ dở — thiên về đúng ô khó, đó chính là tín hiệu ta muốn thấy.
                hard_ones = [f for f in proc["fields"] if f in HARD_FIELDS] or proc["fields"]
                push(
                    session_id,
                    proc["id"],
                    "field_abandon",
                    at,
                    field_id=random.choice(hard_ones),
                    meta={"reached_ready": False},
                )

    return rows


async def clean() -> None:
    async with AsyncSessionLocal() as session:
        result = await session.execute(
            text("delete from field_events where meta->>'seed' = 'true'")
        )
        await session.commit()
        print(f"Đã xoá {result.rowcount} event demo.")


async def seed() -> None:
    """Chèn theo lô. Dùng `insert()` của SQLAlchemy chứ không dựng chuỗi SQL:
    kiểu dữ liệu (UUID, JSON, timestamptz) do chính model khai, không phải đoán."""
    rows = build_rows()
    async with AsyncSessionLocal() as session:
        for start in range(0, len(rows), BATCH):
            await session.execute(insert(FieldEvent), rows[start : start + BATCH])
        await session.commit()
    print(f"Đã chèn {len(rows)} event demo. Xoá lại: python scripts/seed_demo.py --clean")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--clean", action="store_true", help="Xoá dữ liệu demo (meta->>'seed' = 'true')"
    )
    args = parser.parse_args()

    print(f"Database: {mask_database_url(settings.database_url)}")

    async def run() -> None:
        await (clean() if args.clean else seed())
        await engine.dispose()

    asyncio.run(run())


if __name__ == "__main__":
    main()
