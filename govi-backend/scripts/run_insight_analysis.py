"""Chạy một lượt phân tích sinh gợi ý — dùng cho cron trên VM.

Cùng ĐIỂM VÀO với nút "Phân tích ngay" ở portal (`InsightAnalyzeService.run`),
nên hai đường không bao giờ lệch hành vi. Xem docs/insight-spec.md §2.6.

Chạy:
    python scripts/run_insight_analysis.py                # mọi thủ tục
    python scripts/run_insight_analysis.py 1.004194       # một thủ tục

Trên VM (container đang chạy):
    docker exec <container> python scripts/run_insight_analysis.py

NHỊP ĐÚNG LÀ THEO LƯỢNG DỮ LIỆU, KHÔNG THEO THỜI GIAN: cron mỗi đêm chỉ là nhịp
quét. Cái quyết định có gọi LLM hay không là `insight_min_sessions` và luật
"evidence chưa đổi đáng kể". Phần lớn đêm sẽ không gọi LLM lần nào — đó là hành
vi ĐÚNG, không phải job hỏng.
"""

import asyncio
import logging
import sys

from app.core.database import AsyncSessionLocal
from app.core.logging_config import setup_logging
from app.services.insights.analyze_service import InsightAnalyzeService


async def main() -> int:
    setup_logging()
    logger = logging.getLogger("govi.insights")

    procedure_id = sys.argv[1] if len(sys.argv) > 1 else None
    async with AsyncSessionLocal() as session:
        service = InsightAnalyzeService(session)
        result = await service.run(procedure_id=procedure_id)

    logger.info(
        "Xong: quét %d ô, %d đạt tiêu chí, sinh %d gợi ý nháp.",
        result["analyzed"],
        result["eligible"],
        result["created"],
    )
    for failure in result["failures"]:
        logger.warning("Bỏ qua — %s", failure)

    # Không sinh được gợi ý nào KHÔNG phải lỗi (thường là chưa đủ dữ liệu).
    # Chỉ báo mã lỗi khi có ô đạt tiêu chí mà sinh hỏng toàn bộ.
    if result["eligible"] > 0 and result["created"] == 0:
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
