"""Endpoint tìm kiếm thông minh — tách riêng khỏi `ai.py`.

Vì sao tách: `ai.py` là địa bàn của pipeline validate/OCR (đổi thường xuyên, nhiều
người đụng). Search là mối quan tâm khác hẳn; để chung một file thì hai luồng việc
song song sẽ đụng merge conflict vô cớ.

Giữ NGUYÊN prefix `/ai` để URL công khai không đổi (`/api/v1/ai/smart-search`) —
`background.js` của extension đang gọi thẳng đường dẫn này.
"""

from fastapi import APIRouter

from app.schemas.search import SmartSearchRequest, SmartSearchResponse
from app.services.ai.smart_search_service import smart_search

router = APIRouter(prefix="/ai", tags=["search"])


@router.post("/smart-search", response_model=SmartSearchResponse)
async def smart_search_endpoint(payload: SmartSearchRequest) -> SmartSearchResponse:
    """Tìm kiếm thông minh: người dân gõ ngôn ngữ đời thường (kể cả không dấu,
    sai chính tả) → trả thủ tục đúng kèm quy trình và văn bản pháp lý; hỏi lại
    khi mơ hồ; từ chối trung thực khi ngoài 25 dịch vụ công thiết yếu Đề án 06.

    Lõi: BM25 trên từ điển cụm tiếng Việt xếp hạng, cross-encoder làm cổng từ
    chối, `scope_exclusions` chặn ranh giới phạm vi. Không cần database.

    Cá nhân hoá theo `profile` CHƯA bật (`profileApplied` luôn false) — hồ sơ
    hiện là dữ liệu mô phỏng VNeID, báo true sẽ là nói quá."""
    return smart_search(
        keyword=payload.keyword,
        province=payload.province,
        profile=payload.profile,
        limit=payload.limit,
    )
