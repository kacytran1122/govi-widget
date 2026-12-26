"""Endpoint hồ sơ công dân. `GET /profile` MÔ PHỎNG tra cứu Cơ sở dữ liệu quốc
gia về dân cư — extension gọi để lấy hồ sơ (hiển thị) + search_profile (cá nhân
hoá tìm kiếm). Truyền `?citizen_id=` để đổi persona khi demo.

⚠️ KHÔNG AUTH LÀ CHỦ Ý — cùng lý do và cùng kế hoạch siết đã ghi đầy đủ ở
`radar.py`. Tóm tắt: người gọi là extension trong trình duyệt người dân, chưa có
phiên đăng nhập nào để kiểm; ghim token vào gói extension phát cho mọi người là
bí mật công khai chứ không phải xác thực.

Điều kiện tiên quyết cho việc để mở: KHÔNG CÓ DỮ LIỆU THẬT ở đây. `fetch_profile`
đọc `_PROFILES` — vài persona dựng sẵn trong RAM. `citizen_id` chỉ chọn persona,
không tra được ai có thật, và không khớp thì rơi về hồ sơ mặc định.

Route này phơi bày nhiều hơn `/radar/signals` (trả NGUYÊN hồ sơ, không phải thẻ
đã chưng cất), nên khi `fetch_profile()` được nối vào CSDL dân cư thật thì đây là
chỗ PHẢI siết trước tiên: `citizen_id` suy ra từ `sub` của token VNeID chứ không
nhận từ query — nếu không, đây đúng nghĩa là IDOR đọc hồ sơ toàn dân theo số định
danh. Nối dữ liệu thật và bắt xác thực là MỘT thay đổi, không tách rời."""

from fastapi import APIRouter

from app.schemas.profile import ProfileResponse
from app.services.profile_service import fetch_profile

router = APIRouter(prefix="/profile", tags=["profile"])


@router.get("", response_model=ProfileResponse)
async def get_profile(citizen_id: str | None = None) -> ProfileResponse:
    return fetch_profile(citizen_id)
