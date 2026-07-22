"""Nói chuyện với Keycloak: đổi mật khẩu lấy token, làm mới, đăng xuất, lấy JWKS.

Đây là NƠI DUY NHẤT trong repo gọi ra Keycloak. Router không biết Keycloak tồn tại,
nó chỉ thấy `TokenResponse` và các lỗi nghiệp vụ quen thuộc.

Luồng dùng ở đây là Direct Access Grant (ROPC): backend cầm user/mật khẩu và tự đổi
lấy token. Đây là đánh đổi CÓ CHỦ Ý để người dùng không phải rời portal sang giao
diện Keycloak. Vì backend chạm mật khẩu thật nên tuyệt đối không ghi log tham số
form, và mọi lỗi trả về đều chung một câu (xem `_INVALID_CREDENTIALS`).
"""

import logging
import time
from typing import Any

import httpx

from app.core.config import settings
from app.core.exceptions import ServiceUnavailableError, UnauthorizedError

logger = logging.getLogger("govi")

# Một câu duy nhất cho MỌI trường hợp sai — sai user, sai mật khẩu, user bị khoá,
# user không tồn tại. Phân biệt ra là tặng kẻ dò một máy đếm tài khoản có thật.
_INVALID_CREDENTIALS = "Tên đăng nhập hoặc mật khẩu không đúng."

_TIMEOUT = httpx.Timeout(10.0, connect=5.0)


class KeycloakClient:
    def __init__(self) -> None:
        # Cache JWKS trong tiến trình. Khoá công khai chỉ đổi khi xoay khoá realm.
        self._jwks: dict[str, Any] | None = None
        self._jwks_fetched_at: float = 0.0

    # ── Nội bộ ───────────────────────────────────────────────────────────────
    def _require_config(self) -> None:
        if not settings.auth_configured:
            raise ServiceUnavailableError(
                "Chưa cấu hình Keycloak — thiếu KEYCLOAK_SERVER_URL hoặc "
                "KEYCLOAK_CLIENT_SECRET trong .env của backend."
            )

    async def _post_form(self, url: str, data: dict[str, str]) -> httpx.Response:
        try:
            async with httpx.AsyncClient(timeout=_TIMEOUT) as client:
                return await client.post(
                    url,
                    data=data,
                    headers={"Content-Type": "application/x-www-form-urlencoded"},
                )
        except httpx.HTTPError as exc:
            # KHÔNG đưa `exc` vào message trả ra: URL nội bộ/chi tiết mạng là thông
            # tin thừa với người dùng và hữu ích với kẻ dò.
            logger.error("Không gọi được Keycloak tại %s: %s", url, exc)
            raise ServiceUnavailableError(
                "Không kết nối được máy chủ đăng nhập. Vui lòng thử lại sau."
            ) from exc

    def _token_payload(self, resp: httpx.Response) -> dict[str, Any]:
        if resp.status_code == 200:
            return resp.json()

        if resp.status_code in (400, 401):
            # Keycloak trả invalid_grant cho cả sai mật khẩu lẫn refresh token hết hạn.
            # Ghi chi tiết vào log server, trả câu chung chung ra ngoài.
            logger.info("Keycloak từ chối cấp token: %s", resp.text[:300])
            raise UnauthorizedError(_INVALID_CREDENTIALS)

        logger.error("Keycloak lỗi %s: %s", resp.status_code, resp.text[:300])
        raise ServiceUnavailableError("Máy chủ đăng nhập đang gặp sự cố.")

    # ── Công khai ────────────────────────────────────────────────────────────
    async def password_grant(self, username: str, password: str) -> dict[str, Any]:
        self._require_config()
        resp = await self._post_form(
            settings.keycloak_token_endpoint,
            {
                "grant_type": "password",
                "client_id": settings.keycloak_client_id,
                "client_secret": settings.keycloak_client_secret,
                "username": username,
                "password": password,
                # Không xin thêm scope nào: client đã bị khoá optional_scopes = []
                # bên Terraform, xin thêm cũng không được cấp.
            },
        )
        return self._token_payload(resp)

    async def refresh(self, refresh_token: str) -> dict[str, Any]:
        self._require_config()
        resp = await self._post_form(
            settings.keycloak_token_endpoint,
            {
                "grant_type": "refresh_token",
                "client_id": settings.keycloak_client_id,
                "client_secret": settings.keycloak_client_secret,
                "refresh_token": refresh_token,
            },
        )
        return self._token_payload(resp)

    async def logout(self, refresh_token: str) -> None:
        """Kết thúc phiên ở PHÍA KEYCLOAK, không chỉ xoá cookie.

        Xoá cookie thôi thì refresh token vẫn sống tới hạn — ai copy được nó vẫn
        đổi ra access token mới được. Gọi endpoint này mới thực sự thu hồi.
        """
        self._require_config()
        resp = await self._post_form(
            settings.keycloak_logout_endpoint,
            {
                "client_id": settings.keycloak_client_id,
                "client_secret": settings.keycloak_client_secret,
                "refresh_token": refresh_token,
            },
        )
        # 204 là thành công. Token đã hết hạn/không hợp lệ (400) cũng coi như xong:
        # mục tiêu "phiên này không dùng được nữa" đã đạt, không việc gì báo lỗi.
        if resp.status_code not in (200, 204, 400):
            logger.warning("Đăng xuất Keycloak trả %s: %s", resp.status_code, resp.text[:200])

    async def jwks(self, *, force_refresh: bool = False) -> dict[str, Any]:
        """Khoá công khai để kiểm chữ ký token.

        `force_refresh` dùng khi gặp token có `kid` lạ — dấu hiệu realm vừa xoay
        khoá. Không có đường này thì mọi token sẽ hỏng cho tới khi restart backend.
        """
        self._require_config()

        fresh_enough = (
            self._jwks is not None
            and (time.monotonic() - self._jwks_fetched_at) < settings.keycloak_jwks_cache_seconds
        )
        if fresh_enough and not force_refresh:
            assert self._jwks is not None
            return self._jwks

        try:
            async with httpx.AsyncClient(timeout=_TIMEOUT) as client:
                resp = await client.get(settings.keycloak_jwks_uri)
                resp.raise_for_status()
        except httpx.HTTPError as exc:
            logger.error("Không lấy được JWKS: %s", exc)
            if self._jwks is not None:
                # Thà dùng khoá cũ còn hơn đá văng mọi người đang đăng nhập chỉ vì
                # một cú mạng chập chờn. Khoá cũ vẫn kiểm được token cũ.
                logger.warning("Dùng tạm JWKS đã cache")
                return self._jwks
            raise ServiceUnavailableError(
                "Không lấy được khoá công khai từ máy chủ đăng nhập."
            ) from exc

        self._jwks = resp.json()
        self._jwks_fetched_at = time.monotonic()
        return self._jwks


_client: KeycloakClient | None = None


def get_keycloak_client() -> KeycloakClient:
    """Singleton — để cache JWKS sống qua nhiều request."""
    global _client
    if _client is None:
        _client = KeycloakClient()
    return _client


def reset_keycloak_client() -> None:
    """Gọi lúc startup, sau reload_settings() — cùng khuôn với reset_fpt_client()."""
    global _client
    _client = None
