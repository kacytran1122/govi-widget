"""Kiểm token do Keycloak phát: chữ ký, hạn, người phát, người nhận.

Vì sao backend tự kiểm chữ ký thay vì hỏi Keycloak mỗi request (token
introspection): kiểm cục bộ bằng khoá công khai là một phép tính vài trăm
micro-giây, không thêm một vòng mạng vào MỌI request. Đổi lại token bị thu hồi
giữa chừng vẫn sống tới lúc hết hạn — nên access token để ngắn (15 phút, đặt ở
terraform/keycloak/realm.tf).
"""

import logging
from typing import Any

import jwt

from app.core.config import settings
from app.core.exceptions import UnauthorizedError
from app.schemas.auth import CurrentUser
from app.services.auth.keycloak_client import get_keycloak_client

logger = logging.getLogger("govi")

# Ghim thuật toán. Đây là hàng rào chặn hai lỗ kinh điển của JWT: token khai
# `alg: none` (không chữ ký) và token khai `alg: HS256` để lừa server dùng CHÍNH
# khoá công khai làm khoá bí mật HMAC. Không bao giờ đọc `alg` từ token ra để tin.
_ALGORITHMS = ["RS256"]

# Keycloak đóng dấu access token là "Bearer". Kiểm để không ai đưa được ID token
# hay refresh token vào chỗ access token.
_EXPECTED_TYP = "Bearer"


def _find_key(jwks: dict[str, Any], kid: str | None) -> Any | None:
    for key in jwks.get("keys", []):
        # Bỏ khoá dùng để mã hoá — chỉ khoá ký mới kiểm được chữ ký.
        if key.get("use") not in (None, "sig"):
            continue
        if kid is not None and key.get("kid") != kid:
            continue
        try:
            return jwt.PyJWK.from_dict(key)
        except Exception:  # noqa: BLE001 — khoá lạ (EC, OKP…) thì bỏ qua, thử khoá kế
            continue
    return None


async def verify_access_token(token: str) -> CurrentUser:
    try:
        header = jwt.get_unverified_header(token)
    except jwt.PyJWTError as exc:
        raise UnauthorizedError("Token không hợp lệ.") from exc

    client = get_keycloak_client()
    kid = header.get("kid")

    jwks = await client.jwks()
    key = _find_key(jwks, kid)
    if key is None:
        # `kid` lạ = realm vừa xoay khoá. Nạp lại một lần rồi thử tiếp.
        jwks = await client.jwks(force_refresh=True)
        key = _find_key(jwks, kid)
    if key is None:
        logger.warning("Không tìm thấy khoá công khai cho kid=%s", kid)
        raise UnauthorizedError("Token không hợp lệ.")

    try:
        payload = jwt.decode(
            token,
            key.key,
            algorithms=_ALGORITHMS,
            audience=settings.keycloak_client_id,
            issuer=settings.keycloak_issuer,
            options={
                "require": ["exp", "iat", "iss", "aud", "sub"],
                "verify_exp": True,
                "verify_aud": True,
                "verify_iss": True,
                "verify_signature": True,
            },
        )
    except jwt.ExpiredSignatureError as exc:
        # Tách riêng để portal biết đây là lúc nên gọi /auth/refresh chứ không phải
        # đá người dùng ra màn hình đăng nhập.
        raise UnauthorizedError("Phiên đăng nhập đã hết hạn.") from exc
    except jwt.PyJWTError as exc:
        logger.info("Token bị từ chối: %s", exc)
        raise UnauthorizedError("Token không hợp lệ.") from exc

    if payload.get("typ") != _EXPECTED_TYP:
        raise UnauthorizedError("Token không hợp lệ.")

    # `azp` = client nào xin ra token này. Chặn token phát cho client khác trong
    # cùng realm được đem sang dùng ở đây.
    if payload.get("azp") != settings.keycloak_client_id:
        raise UnauthorizedError("Token không hợp lệ.")

    username = payload.get("preferred_username")
    if not username:
        # Scope govi-minimal luôn bơm claim này (terraform/keycloak/client.tf).
        # Thiếu nghĩa là cấu hình realm bị lệch — báo to còn hơn im lặng cho qua.
        logger.error("Token thiếu preferred_username — kiểm lại scope govi-minimal")
        raise UnauthorizedError("Token không hợp lệ.")

    roles = payload.get("realm_access", {}).get("roles", [])

    return CurrentUser(
        subject=payload["sub"],
        username=username,
        roles=list(roles),
    )
