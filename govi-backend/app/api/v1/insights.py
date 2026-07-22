"""Gợi ý tại chỗ — đường CÔNG KHAI, extension gọi.

⚠️ KHÔNG AUTH LÀ CHỦ Ý, KHÔNG PHẢI LỖ BẢO MẬT BỊ BỎ QUÊN.

Người gọi route này là extension chạy trong trình duyệt của người dân, ở giai
đoạn hiện tại chưa có phiên đăng nhập nào để mà kiểm: extension chỉ chèn form
vào Cổng Dịch vụ công, chưa tích hợp với danh tính của cổng. Bắt token ở đây bây
giờ nghĩa là ghim một bí mật vào gói extension phát cho mọi người — thứ đó không
phải xác thực, chỉ là bí mật công khai và tạo cảm giác an toàn giả.

KẾ HOẠCH SIẾT (sau khi extension tích hợp đăng nhập với Cổng Dịch vụ công):
đổi sang token của phiên người dân trên cổng, kiểm ở đây như `/admin/*` đang
làm. Đến lúc đó sửa đúng file này + `background.js` phía extension.

Rủi ro chấp nhận trong lúc chờ, và vì sao chấp nhận được:
  · Chỉ ĐỌC, không có đường ghi.
  · Chỉ trả nội dung ĐÃ QUA DUYỆT của cán bộ — vốn để công khai cho dân đọc,
    hệt như nội dung thủ tục trên chính cổng.
  · KHÔNG có dữ liệu cá nhân, không có số liệu nội bộ (xem đoạn dưới).
Cùng mức phơi bày với `/telemetry/events` và `/radar/signals`, cả ba đều là
đường của extension/người dân.

QUAN TRỌNG: response dùng `InsightPublicRead`, KHÔNG có `evidence`/`model`/
`reviewedBy`. Số liệu nội bộ không bao giờ được xuống trình duyệt người dân.
"""

from fastapi import APIRouter, Query, Response

from app.api.deps import InsightServiceDep
from app.schemas.insights import InsightsPublicResponse

router = APIRouter(prefix="/insights", tags=["insights"])


@router.get("", response_model=InsightsPublicResponse)
async def list_published_insights(
    response: Response,
    service: InsightServiceDep,
    procedure_id: str = Query(..., min_length=1, max_length=64),
) -> InsightsPublicResponse:
    insights = await service.published_for(procedure_id.strip())
    # Nội dung đã duyệt, đổi rất chậm — cho service worker và CDN cache thoải mái.
    response.headers["Cache-Control"] = "public, max-age=1800"
    return InsightsPublicResponse(insights=insights)
