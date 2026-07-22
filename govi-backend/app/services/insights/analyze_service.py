"""Điều phối job phân tích: quét telemetry → chọn ô đáng cứu → sinh draft.

CHƯA CÓ SCHEDULER trong repo, và spec cố ý KHÔNG thêm: service chạy nhiều replica
trên Docker Swarm, cắm APScheduler vào sẽ đẻ ra chuyện "job chạy trùng trên 2
container". Thay vào đó MỘT điểm vào, hai cách gọi:

    POST /admin/insights/analyze          (nút "Phân tích ngay" ở portal)
    scripts/run_insight_analysis.py       (cron trên VM)

`now` tiêm vào, không đọc đồng hồ trong thân — test tất định, chạy lại được ở
mốc bất kỳ. Xem docs/insight-spec.md §2.6.
"""

import logging
from datetime import datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.repositories.field_insight import FieldInsightRepository
from app.services.insights import effectiveness
from app.services.insights.candidates import collect_evidence
from app.services.insights.errors import InsightGenerationError
from app.services.insights.evidence import Evidence, materially_changed, needs_help
from app.services.insights.generator import generate_insight

logger = logging.getLogger("govi.insights")


def select_candidates(
    evidences: list[Evidence],
    existing: dict[tuple[str, str], set[str]],
    approved_evidence: dict[tuple[str, str], dict],
    *,
    max_per_run: int,
) -> list[Evidence]:
    """Lọc ứng viên. HÀM THUẦN — toàn bộ luật loại trừ test được bằng số.

    Ba luật loại, mỗi luật chữa một kiểu phiền:
      1. `rejected` → không sinh lại. Không dí cán bộ đúng gợi ý họ vừa gạt đi.
      2. `draft` đang chờ → không sinh trùng. Màn duyệt không ngập rác.
      3. `approved` mà evidence chưa đổi đáng kể → để yên. Đang chạy tốt.
    """
    picked: list[Evidence] = []
    for ev in evidences:
        if not needs_help(ev):
            continue
        key = (ev.procedure_id, ev.field_id)
        statuses = existing.get(key, set())
        if "rejected" in statuses or "draft" in statuses:
            continue
        if "approved" in statuses and not materially_changed(
            ev, approved_evidence.get(key)
        ):
            continue
        picked.append(ev)

    # Ưu tiên ô "đau" nhất trước, để trần max_per_run cắt vào phần ít quan trọng.
    picked.sort(
        key=lambda e: (e.error_rate + e.abandon_rate + e.repeat_edit_rate),
        reverse=True,
    )
    return picked[:max_per_run]


class InsightAnalyzeService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = FieldInsightRepository(session)

    async def run(
        self,
        *,
        procedure_id: str | None = None,
        now: datetime | None = None,
    ) -> dict:
        """Chạy một lượt phân tích. Trả về thống kê để log/hiện cho cán bộ."""
        evidences = await collect_evidence(
            self.session,
            window_days=settings.insight_lookback_days,
            min_sessions=settings.insight_min_sessions,
            procedure_id=procedure_id,
            now=now,
        )

        existing = await self.repo.existing_pairs()
        approved_evidence = {
            (row.procedure_id, row.field_id): row.evidence
            for row in await self.repo.list_by_status("approved", limit=1000)
        }

        candidates = select_candidates(
            evidences,
            existing,
            approved_evidence,
            max_per_run=settings.insight_max_per_run,
        )

        # Trần cắt bớt thì phải NÓI RA. Im lặng cắt sẽ bị đọc thành "đã xét hết".
        eligible = sum(1 for ev in evidences if needs_help(ev))
        if eligible > len(candidates):
            logger.info(
                "Insights | %d ô đạt tiêu chí, chỉ xử lý %d lượt này (trần %d / đã có gợi ý)",
                eligible,
                len(candidates),
                settings.insight_max_per_run,
            )

        created = 0
        failures: list[str] = []
        # Tuần tự, KHÔNG asyncio.gather: đấm song song vào marketplace là cách
        # nhanh nhất ăn rate-limit, mà job nền thì không vội.
        for ev in candidates:
            try:
                insight = await generate_insight(ev)
            except InsightGenerationError as exc:
                logger.warning(
                    "Insights | bỏ %s/%s: %s", ev.procedure_id, ev.field_id, exc.reason
                )
                failures.append(f"{ev.procedure_id}/{ev.field_id}: {exc.reason}")
                continue
            await self.repo.create(insight)
            created += 1

        auto_retired = await self._auto_retire()

        result = {
            "analyzed": len(evidences),
            "eligible": eligible,
            "queued": len(candidates),
            "created": created,
            "failures": failures,
            "auto_retired": auto_retired,
        }
        logger.info("Insights | kết quả lượt chạy: %s", result)
        return result

    async def _auto_retire(self) -> int:
        """Gỡ những gợi ý đã chạy đủ lâu mà không giảm được lỗi (spec §5).

        Chạy CUỐI lượt, sau khi đã sinh bản mới: nếu một ô vừa có draft thay thế
        thì cán bộ vẫn thấy cả hai và tự quyết, còn ô không có gì thay thế thì
        thà trống còn hơn để một câu gợi ý đã chứng minh là vô ích nằm trên cổng.

        Sai sót ở đây chỉ tốn một gợi ý, nên KHÔNG để nó đánh đổ cả lượt phân
        tích — bọc try/except và ghi log.
        """
        try:
            live = await self.repo.list_by_status("approved", limit=1000)
            effects = await effectiveness.collect(self.session, live)
        except Exception:  # noqa: BLE001 — xem docstring
            logger.exception("Insights | không đo được hiệu quả, bỏ qua bước tự gỡ")
            return 0

        retired = 0
        for insight in live:
            effect = effects.get(str(insight.id))
            if effect is None or not effectiveness.should_auto_retire(effect):
                continue
            await self.repo.set_status(
                insight,
                "retired",
                reviewed_by="govi-auto",
                review_note=(
                    f"Tự gỡ: sau {effect.shown.sessions} phiên, lỗi ở ô này không "
                    f"thấp hơn nhóm đối chứng ({effect.held.sessions} phiên)."
                ),
            )
            logger.info(
                "Insights | tự gỡ %s (%s/%s) — không cải thiện",
                insight.id,
                insight.procedure_id,
                insight.field_id,
            )
            retired += 1
        return retired
