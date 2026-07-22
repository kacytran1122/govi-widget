"""Sinh telemetry GIẢ cho phép đo holdout (§5) — để `EffectPanel` ở portal có số.

    python scripts/seed_nudge_effect.py                    # mọi gợi ý đã duyệt
    python scripts/seed_nudge_effect.py 2.000806           # một thủ tục
    python scripts/seed_nudge_effect.py --shown 400 --held 45
    python scripts/seed_nudge_effect.py --clean            # xoá dữ liệu script này sinh

⚠️ ĐÂY LÀ SỐ BỊA, KHÔNG PHẢI BẰNG CHỨNG.
Panel "Từ khi phát sóng" sinh ra để chống lại đúng việc trưng ra con số trông
như bằng chứng mà không phải. Dùng script này để xem giao diện chạy đúng khi có
dữ liệu, và khi trình bày thì gọi thẳng tên là dữ liệu mô phỏng. Muốn số thật
thì phải để extension chạy với `holdoutRate > 0` và đợi người dùng thật.

Bám đúng cách `effectiveness.collect` đọc dữ liệu:
  - Nhánh do `meta.holdout` quyết: `true` → đối chứng (`held`), còn lại → `shown`.
  - CHỈ tính sự kiện có `created_at >= insight.reviewed_at`, nên mọi dòng sinh ra
    đều nằm sau mốc duyệt của chính gợi ý đó.
  - Đếm theo PHIÊN, nên mỗi phiên chỉ một `nudge_shown`, và lỗi/bỏ dở của phiên
    nào phải mang đúng `session_id` của phiên ấy.

Mọi dòng mang `meta.seed = "nudge"` → `--clean` xoá đúng chúng, không đụng dữ
liệu thật lẫn dữ liệu của `seed_demo.py` / `seed_procedure.py`.
"""

import argparse
import asyncio
import random
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import insert, select, text  # noqa: E402

from app.core.config import settings  # noqa: E402
from app.core.database import AsyncSessionLocal, engine, mask_database_url  # noqa: E402
from app.models.field_event import FieldEvent  # noqa: E402
from app.models.field_insight import FieldInsight  # noqa: E402

SEED_TAG = "nudge"
BATCH = 400

# Nhóm thấy callout đỡ hơn nhóm bị nín — nhưng KHÔNG đỡ một trời một vực. Chênh
# lệch quá đẹp (kiểu lỗi giảm 90%) là dấu hiệu số bịa, người đọc tinh sẽ nhận ra
# ngay và mất luôn niềm tin vào phần còn lại.
SHOWN_ERROR_RATE = 0.22
SHOWN_ABANDON_RATE = 0.06
HELD_ERROR_RATE = 0.31
HELD_ABANDON_RATE = 0.11


def spread(start: datetime, end: datetime, i: int, n: int) -> datetime:
    """Rải đều n mốc trong khoảng [start, end]. Cửa sổ hẹp thì dồn sát `end` —
    không sao, phép đo chỉ quan tâm 'sau mốc duyệt' chứ không quan tâm phân bố."""
    if n <= 1 or end <= start:
        return end
    step = (end - start) / n
    return start + step * (i + 1)


def build_rows(insight, shown_n: int, held_n: int, now: datetime) -> list[dict]:
    rows: list[dict] = []
    start = insight.reviewed_at
    total = shown_n + held_n

    def push(session_id, type_, at, holdout=None):
        meta = {"seed": SEED_TAG}
        if holdout is not None:
            meta["holdout"] = holdout
        rows.append(
            {
                "id": uuid.uuid4(),
                "event_id": uuid.uuid4(),
                "session_id": session_id,
                "procedure_id": insight.procedure_id,
                "field_id": insight.field_id,
                "type": type_,
                "error_code": None,
                "severity": "error" if type_ == "field_error" else None,
                "duration_ms": None,
                "edit_count": None,
                "meta": meta,
                "client_ts": int(at.timestamp() * 1000),
                "created_at": at,
            }
        )

    for i in range(total):
        held = i >= shown_n
        session_id = uuid.uuid4()
        at = spread(start, now, i, total)

        # `holdout` phải là bool THẬT: `collect` so `is True`, chuỗi "true" sẽ
        # rơi nhầm vào nhánh `shown` và làm phép đo sai một cách âm thầm.
        push(session_id, "nudge_shown", at, holdout=held)

        err = HELD_ERROR_RATE if held else SHOWN_ERROR_RATE
        aban = HELD_ABANDON_RATE if held else SHOWN_ABANDON_RATE
        if random.random() < err:
            push(session_id, "field_error", at)
        if random.random() < aban:
            push(session_id, "field_abandon", at)

    return rows


async def clean() -> None:
    async with AsyncSessionLocal() as session:
        result = await session.execute(
            text("delete from field_events where meta->>'seed' = :tag"),
            {"tag": SEED_TAG},
        )
        await session.commit()
        print(f"Đã xoá {result.rowcount} event.")


async def seed(procedure_id: str | None, shown_n: int, held_n: int) -> None:
    now = datetime.now(timezone.utc)

    async with AsyncSessionLocal() as session:
        stmt = select(FieldInsight).where(
            FieldInsight.status == "approved",
            FieldInsight.reviewed_at.is_not(None),
        )
        if procedure_id:
            stmt = stmt.where(FieldInsight.procedure_id == procedure_id)
        insights = list((await session.execute(stmt)).scalars())

        if not insights:
            where = f" cho thủ tục {procedure_id}" if procedure_id else ""
            raise SystemExit(
                f"Không có gợi ý nào đã duyệt{where}.\n"
                "→ Phép đo holdout chỉ tính từ mốc `reviewed_at`, nên phải duyệt\n"
                "  ở portal /goi-y trước rồi mới seed được."
            )

        rows: list[dict] = []
        for ins in insights:
            rows.extend(build_rows(ins, shown_n, held_n, now))
            print(f"  {ins.procedure_id} / {ins.field_id} — duyệt lúc {ins.reviewed_at}")

        for start in range(0, len(rows), BATCH):
            await session.execute(insert(FieldEvent), rows[start : start + BATCH])
        await session.commit()

    print()
    print(f"Đã chèn {len(rows)} event cho {len(insights)} gợi ý.")
    print(f"Mỗi gợi ý: {shown_n} phiên thấy callout, {held_n} phiên đối chứng.")
    print(
        f"Ngưỡng đủ mẫu: shown ≥ {settings.insight_effect_min_shown}, "
        f"held ≥ {settings.insight_effect_min_held} → "
        + (
            "ĐỦ, panel sẽ hiện số."
            if shown_n >= settings.insight_effect_min_shown
            and held_n >= settings.insight_effect_min_held
            else "CHƯA đủ, panel vẫn ghi 'chưa đủ dữ liệu'."
        )
    )
    print()
    print("⚠️  Số này là mô phỏng. Đừng trình bày như bằng chứng gợi ý có tác dụng.")
    print("Xoá lại: python scripts/seed_nudge_effect.py --clean")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("procedure_id", nargs="?", help="Giới hạn một thủ tục")
    parser.add_argument(
        "--shown",
        type=int,
        default=220,
        help=f"Số phiên thấy callout (mặc định 220; ngưỡng {settings.insight_effect_min_shown})",
    )
    parser.add_argument(
        "--held",
        type=int,
        default=25,
        help=f"Số phiên đối chứng (mặc định 25; ngưỡng {settings.insight_effect_min_held})",
    )
    parser.add_argument("--clean", action="store_true", help="Xoá dữ liệu script này sinh")
    args = parser.parse_args()

    print(f"Database: {mask_database_url(settings.database_url)}")

    async def run() -> None:
        try:
            if args.clean:
                await clean()
            else:
                await seed(args.procedure_id, args.shown, args.held)
        finally:
            await engine.dispose()

    asyncio.run(run())


if __name__ == "__main__":
    main()
