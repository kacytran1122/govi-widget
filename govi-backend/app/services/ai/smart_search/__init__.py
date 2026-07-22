"""Smart Search — lõi truy hồi thủ tục hành chính từ ngôn ngữ đời thường.

Module tự chứa: chỉ dùng thư viện chuẩn, không import gì từ `data-pipeline` hay
`govi_runtime`. Copy nguyên thư mục sang `govi-backend/app/services/ai/` là chạy.

Dùng:

    from smart_search import SmartSearchEngine, Reranker

    engine = SmartSearchEngine(
        "data-pipeline/releases/de_an_06_2022/smart_search/v1",
        reranker=Reranker(api_key=os.environ["SMART_SEARCH_FPT_API_KEY"]),
    )
    engine.search("mất căn cước")
"""

from .engine import EngineConfig, SearchOutcome, SmartSearchEngine
from .lexical import fold, has_diacritics
from .rerank import Reranker, RerankError

__all__ = [
    "SmartSearchEngine",
    "EngineConfig",
    "SearchOutcome",
    "Reranker",
    "RerankError",
    "fold",
    "has_diacritics",
]
