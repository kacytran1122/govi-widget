"""Hình dạng dữ liệu của tầng đăng nhập.

Vẫn theo `CamelModel` như mọi schema khác — portal đọc camelCase (accessToken,
expiresIn). Riêng thân request gửi SANG Keycloak thì đúng chuẩn OAuth
(snake_case, form-urlencoded); chỗ đó nằm trong services/auth/keycloak_client.py,
không dùng schema ở đây.
"""

from pydantic import Field

from app.schemas.common import CamelModel


class LoginRequest(CamelModel):
    username: str = Field(min_length=1, max_length=255)
    password: str = Field(min_length=1, max_length=1024)


class RefreshRequest(CamelModel):
    refresh_token: str = Field(min_length=1)


class LogoutRequest(CamelModel):
    refresh_token: str = Field(min_length=1)


class TokenResponse(CamelModel):
    """Trả nguyên token cho portal, portal cất vào cookie httpOnly.

    Backend KHÔNG tự đặt cookie: portal và backend nằm ở hai domain khác nhau
    (portal.* và api.*), cookie do api.* đặt sẽ là cookie bên thứ ba với portal —
    trình duyệt ngày càng chặn thẳng tay. Để portal tự đặt cookie first-party.
    """

    access_token: str
    refresh_token: str
    expires_in: int  # giây, của access token
    refresh_expires_in: int  # giây, của refresh token


class CurrentUser(CamelModel):
    """Danh tính rút từ token ĐÃ kiểm chữ ký. Không bao giờ dựng từ dữ liệu client gửi lên."""

    subject: str  # claim `sub` — định danh bền, không đổi kể cả khi đổi username
    username: str  # claim `preferred_username`
    roles: list[str]
