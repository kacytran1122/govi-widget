"""Tầng nghiệp vụ của đăng nhập: gọi Keycloak rồi nắn kết quả về schema của mình.

Mỏng có chủ ý — nhưng vẫn tách khỏi router để router không phải biết Keycloak trả
JSON hình gì, và để chỗ này là nơi duy nhất quyết định "token nào được trả ra".
"""

from typing import Any

from app.schemas.auth import TokenResponse
from app.services.auth.keycloak_client import KeycloakClient, get_keycloak_client


class AuthService:
    def __init__(self, client: KeycloakClient | None = None) -> None:
        self._client = client or get_keycloak_client()

    @staticmethod
    def _to_token_response(payload: dict[str, Any]) -> TokenResponse:
        # CHỈ lấy đúng bốn trường. Keycloak còn trả id_token, session_state,
        # not-before-policy, scope… — không cần thì không chuyển tiếp, mỗi thứ
        # chuyển tiếp thừa là một thứ có thể rò.
        return TokenResponse(
            access_token=payload["access_token"],
            refresh_token=payload["refresh_token"],
            expires_in=int(payload.get("expires_in", 0)),
            refresh_expires_in=int(payload.get("refresh_expires_in", 0)),
        )

    async def login(self, username: str, password: str) -> TokenResponse:
        return self._to_token_response(await self._client.password_grant(username, password))

    async def refresh(self, refresh_token: str) -> TokenResponse:
        return self._to_token_response(await self._client.refresh(refresh_token))

    async def logout(self, refresh_token: str) -> None:
        await self._client.logout(refresh_token)
