"""Đăng nhập / làm mới / đăng xuất / xem danh tính.

Người dùng KHÔNG bao giờ nhìn thấy Keycloak: portal tự vẽ form đăng nhập rồi POST
về đây, backend mới là bên nói chuyện với Keycloak.

Backend KHÔNG đặt cookie — portal đặt. Lý do ở docstring của `TokenResponse`:
portal.* và api.* là hai domain khác nhau, cookie do api.* đặt sẽ là cookie bên
thứ ba đối với portal.

Chống dò mật khẩu do CHÍNH Keycloak lo (brute_force_detection bật ở
terraform/keycloak/realm.tf) — không nhân thêm một tầng đếm nữa ở đây, vì đặt
trên nhiều replica backend thì bộ đếm cục bộ chẳng chặn được gì.
"""

from fastapi import APIRouter, status

from app.api.deps import AuthServiceDep, CurrentUserDep
from app.schemas.auth import (
    CurrentUser,
    LoginRequest,
    LogoutRequest,
    RefreshRequest,
    TokenResponse,
)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=TokenResponse)
async def login(payload: LoginRequest, service: AuthServiceDep) -> TokenResponse:
    return await service.login(payload.username, payload.password)


@router.post("/refresh", response_model=TokenResponse)
async def refresh(payload: RefreshRequest, service: AuthServiceDep) -> TokenResponse:
    return await service.refresh(payload.refresh_token)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(payload: LogoutRequest, service: AuthServiceDep) -> None:
    """Thu hồi phiên ở phía Keycloak. Portal xoá cookie của nó riêng."""
    await service.logout(payload.refresh_token)


@router.get("/me", response_model=CurrentUser)
async def me(user: CurrentUserDep) -> CurrentUser:
    """Kiểm token và trả danh tính.

    Portal gọi endpoint này ở mỗi lần render trang cần đăng nhập — nó là chỗ
    portal thực sự KIỂM chữ ký token, chứ không chỉ đọc claim ra tin. Portal đọc
    thẳng Neon bằng Drizzle nên nếu tin cookie mà không kiểm thì một cookie giả
    là vào thẳng dashboard.
    """
    return user
