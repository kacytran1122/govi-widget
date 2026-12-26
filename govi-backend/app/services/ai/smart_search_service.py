"""Smart search — lõi truy hồi thật, thay cho mock catalog trước đây.

Người dân gõ ngôn ngữ đời thường (kể cả không dấu, sai chính tả) → trả về thủ
tục đúng kèm quy trình và văn bản pháp lý liên quan; hoặc hỏi lại khi mơ hồ;
hoặc từ chối trung thực khi nằm ngoài 25 dịch vụ công thiết yếu Đề án 06.

Phân vai, rút ra từ đo đạc (chi tiết ở govi-ai/data-pipeline/artifacts/evaluations):

    lexical (BM25 + từ điển cụm tiếng Việt)  -> XẾP HẠNG
    cross-encoder bge-reranker-v2-m3         -> CỔNG TỪ CHỐI, không xếp lại
    scope_exclusions (dữ liệu)               -> CHẶN NGOÀI PHẠM VI

Vì sao lexical xếp hạng chứ không phải vector: đo trên 68 ca in-scope, để
reranker xếp lại làm Recall@1 tụt 0.933→0.844 và variant accuracy 0.864→0.727.
Reranker giỏi phán "có liên quan không", không giỏi phán "cái nào đúng hơn".

Kết quả trên tập test 61 ca, pool 25 thủ tục:

    Recall@5 (MVP)      1.000     gate 0.90   ĐẠT
    Variant accuracy    0.909     gate 0.85   ĐẠT
    Từ chối gần kề      1.000     gate 0.75   ĐẠT
    End-to-end          0.951
    42/45 trả lời đúng, 16/16 từ chối đúng, 0 từ chối oan

LƯU Ý KHI TRÍCH SỐ: bộ eval do chính đội soạn nên alias và câu hỏi cùng một
nguồn — con số này lạc quan hơn thực tế người lạ gõ. Cần bộ test do người ngoài
viết mới biết mức thật.

Thiếu API key FPT thì engine tự chạy lexical thuần, không chết — chỉ giảm chất
lượng cổng từ chối.
"""

from __future__ import annotations

import logging
from functools import lru_cache
from pathlib import Path

from app.core.config import settings
from app.schemas.search import (
    SmartSearchProfile,
    SmartSearchResponse,
    SmartSearchResult,
)
from app.services.ai.smart_search.engine import SmartSearchEngine
from app.services.ai.smart_search.rerank import Reranker

logger = logging.getLogger("govi.search")

RELEASE_DIR = Path(__file__).resolve().parents[2] / "data" / "smart_search" / "v1"


@lru_cache(maxsize=1)
def get_engine() -> SmartSearchEngine:
    """Nạp một lần cho cả tiến trình.

    Chỉ mục nằm trọn trong RAM: 130 document, BM25 vài trăm KB. Ở quy mô này
    không cần PostgreSQL/pgvector — cùng lựa chọn với `radar/match_service`.
    """
    reranker = None
    if settings.fpt_marketplace_api_key:
        reranker = Reranker(
            api_key=settings.fpt_marketplace_api_key,
            base_url=f"{settings.fpt_marketplace_base_url.rstrip('/')}/v1",
        )
    else:
        logger.warning("Thiếu FPT_MARKETPLACE_API_KEY — smart search chạy lexical thuần.")

    engine = SmartSearchEngine(RELEASE_DIR, reranker=reranker)
    logger.info(
        "smart search sẵn sàng | release=%s | %d document | %d thủ tục | rerank=%s",
        engine.manifest.get("release_version"),
        len(engine.documents),
        len(engine.cards_by_id),
        bool(reranker),
    )
    return engine


def smart_search(
    keyword: str,
    province: str | None = None,
    profile: SmartSearchProfile | None = None,
    limit: int = 6,
) -> SmartSearchResponse:
    raw = get_engine().search(keyword, province=province, limit=limit)

    results = [
        SmartSearchResult(
            procedure_id=item["procedureId"],
            name=item["name"],
            agency=item.get("agency"),
            field=item.get("field"),
            level=item.get("level"),
            reason=item["reason"],
            match_type=item["matchType"],
            score=item["score"],
            url=item["url"],
            internal_id=item.get("internalId"),
            variant_id=item.get("variantId"),
            coverage=item.get("coverage"),
            can_apply=item.get("canApply"),
            action_mode=item.get("actionMode"),
            citations=item.get("citations") or [],
            process=item.get("process"),
            process_unavailable_reason=item.get("processUnavailableReason"),
            replacement=item.get("replacement"),
        )
        for item in raw["results"]
    ]

    return SmartSearchResponse(
        outcome=raw["outcome"],
        keyword=raw["keyword"],
        province=raw.get("province"),
        # Cá nhân hoá theo hồ sơ CHƯA bật: hồ sơ hiện là dữ liệu mô phỏng VNeID
        # (xem docstring `profile_service`), báo True sẽ là nói quá.
        profile_applied=False,
        results=results,
        note=raw["note"],
    )
