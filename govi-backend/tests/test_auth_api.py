"""Tầng xác thực: route quản trị có thật sự đóng không, và token giả có lọt không.

Phần sau quan trọng hơn phần trước. Một endpoint quên chốt thì nhìn mắt thường
còn thấy; còn kiểm chữ ký sai kiểu `alg` thì trông vẫn "có auth" mà thủng hoàn toàn.
"""

import base64
import hashlib
import hmac
import json
import time
import uuid

import jwt
import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.exceptions import UnauthorizedError
from app.main import app
from app.schemas.auth import CurrentUser
from app.services.auth import jwt_service

_KID = "test-key-1"
_ISSUER_URL = "https://auth.test.local"
_REALM = "govi"
_CLIENT_ID = "govi-portal"


# ── Hạ tầng dựng token thật ──────────────────────────────────────────────────
@pytest.fixture
def rsa_key():
    return rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.fixture
def auth_env(monkeypatch, rsa_key):
    """Trỏ settings vào realm giả, và trỏ JWKS vào khoá công khai vừa sinh."""
    monkeypatch.setattr(settings, "keycloak_server_url", _ISSUER_URL)
    monkeypatch.setattr(settings, "keycloak_realm", _REALM)
    monkeypatch.setattr(settings, "keycloak_client_id", _CLIENT_ID)
    monkeypatch.setattr(settings, "keycloak_client_secret", "test-secret")

    jwk = json.loads(jwt.algorithms.RSAAlgorithm.to_jwk(rsa_key.public_key()))
    jwk.update({"kid": _KID, "use": "sig", "alg": "RS256"})
    jwks = {"keys": [jwk]}

    class _FakeClient:
        async def jwks(self, *, force_refresh: bool = False):
            return jwks

    monkeypatch.setattr(jwt_service, "get_keycloak_client", lambda: _FakeClient())
    return jwks


def _b64(raw: bytes) -> str:
    """base64url không dấu `=` — đúng cách JWT nối ba phần."""
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def _claims(**overrides):
    now = int(time.time())
    base = {
        "iss": f"{_ISSUER_URL}/realms/{_REALM}",
        "aud": _CLIENT_ID,
        "azp": _CLIENT_ID,
        "sub": str(uuid.uuid4()),
        "iat": now,
        "exp": now + 900,
        "typ": "Bearer",
        "preferred_username": "can-bo-a",
        "realm_access": {"roles": ["admin"]},
    }
    base.update(overrides)
    return base


def _sign(rsa_key, **overrides):
    return jwt.encode(_claims(**overrides), rsa_key, algorithm="RS256", headers={"kid": _KID})


# ── Token hợp lệ ─────────────────────────────────────────────────────────────
async def test_token_hop_le_cho_ra_dung_danh_tinh(auth_env, rsa_key):
    user = await jwt_service.verify_access_token(_sign(rsa_key))
    assert user.username == "can-bo-a"
    assert user.roles == ["admin"]


# ── Những cách token giả CÓ THỂ lọt nếu kiểm sai ─────────────────────────────
async def test_tu_choi_token_khong_chu_ky(auth_env, rsa_key):
    """`alg: none` — token tự khai là không cần chữ ký.

    Thư viện nào tin `alg` trong header sẽ chấp nhận thẳng. Chặn được là nhờ
    `algorithms=["RS256"]` ghim cứng ở jwt_service.
    """
    header = _b64(json.dumps({"alg": "none", "kid": _KID}).encode())
    payload = _b64(json.dumps(_claims()).encode())
    token = f"{header}.{payload}."

    with pytest.raises(UnauthorizedError):
        await jwt_service.verify_access_token(token)


async def test_tu_choi_token_doi_rs256_thanh_hs256(auth_env, rsa_key):
    """Lỗ "algorithm confusion" kinh điển.

    Kẻ tấn công lấy khoá CÔNG KHAI (ai cũng tải được từ JWKS) rồi ký HS256 bằng
    chính nó. Server nào chỉ đọc `alg` ra rồi dùng khoá công khai làm khoá HMAC
    sẽ thấy chữ ký khớp và cho qua — tức là bất kỳ ai cũng tự phát được token admin.
    """
    public_pem = rsa_key.public_key().public_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PublicFormat.SubjectPublicKeyInfo,
    )

    # Phải tự ghép token: PyJWT CHẶN việc encode HMAC bằng khoá PEM (đúng như nó
    # nên làm). Kẻ tấn công thật thì chẳng bị thư viện nào ngăn, nên test phải
    # dựng token bằng tay mới mô phỏng đúng đòn.
    header = _b64(json.dumps({"alg": "HS256", "kid": _KID}).encode())
    payload = _b64(json.dumps(_claims()).encode())
    signing_input = f"{header}.{payload}".encode()
    signature = _b64(hmac.new(public_pem, signing_input, hashlib.sha256).digest())
    token = f"{header}.{payload}.{signature}"

    with pytest.raises(UnauthorizedError):
        await jwt_service.verify_access_token(token)


async def test_tu_choi_token_ky_bang_khoa_khac(auth_env):
    """Token đúng hình dạng nhưng ký bằng khoá của kẻ khác."""
    ke_gia = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    token = jwt.encode(_claims(), ke_gia, algorithm="RS256", headers={"kid": _KID})

    with pytest.raises(UnauthorizedError):
        await jwt_service.verify_access_token(token)


async def test_tu_choi_token_het_han(auth_env, rsa_key):
    now = int(time.time())
    token = _sign(rsa_key, iat=now - 3600, exp=now - 60)

    with pytest.raises(UnauthorizedError):
        await jwt_service.verify_access_token(token)


async def test_tu_choi_token_sai_nguoi_phat(auth_env, rsa_key):
    """Token thật, nhưng do một Keycloak khác phát ra."""
    with pytest.raises(UnauthorizedError):
        await jwt_service.verify_access_token(
            _sign(rsa_key, iss="https://keycloak-cua-ke-khac.example/realms/govi")
        )


async def test_tu_choi_token_phat_cho_client_khac(auth_env, rsa_key):
    """Cùng realm nhưng phát cho ứng dụng khác — không được đem sang dùng ở đây."""
    with pytest.raises(UnauthorizedError):
        await jwt_service.verify_access_token(_sign(rsa_key, aud="mot-app-khac"))


async def test_tu_choi_khi_azp_khong_khop(auth_env, rsa_key):
    with pytest.raises(UnauthorizedError):
        await jwt_service.verify_access_token(_sign(rsa_key, azp="mot-app-khac"))


async def test_tu_choi_id_token_dung_thay_access_token(auth_env, rsa_key):
    """ID token cũng do Keycloak ký hợp lệ — phân biệt bằng claim `typ`."""
    with pytest.raises(UnauthorizedError):
        await jwt_service.verify_access_token(_sign(rsa_key, typ="ID"))


# ── Chốt cửa ở tầng route ────────────────────────────────────────────────────
_PROTECTED = [
    ("GET", "/api/v1/policies"),
    ("GET", "/api/v1/submissions"),
    ("GET", "/api/v1/admin/insights"),
    ("GET", "/api/v1/admin/form-health/overview"),
    ("GET", "/api/v1/auth/me"),
]


@pytest.mark.parametrize("method,path", _PROTECTED)
async def test_chua_dang_nhap_thi_401(anon_client, method, path):
    r = await anon_client.request(method, path)
    assert r.status_code == 401
    assert r.json()["error"]["code"] == "unauthorized"


@pytest.mark.parametrize("method,path", _PROTECTED)
async def test_token_hong_thi_401(anon_client, method, path):
    r = await anon_client.request(
        method, path, headers={"Authorization": "Bearer khong-phai-jwt"}
    )
    assert r.status_code == 401


async def test_dang_nhap_roi_nhung_khong_du_quyen_thi_403(anon_client):
    """403 chứ không phải 401: đăng nhập lại cũng không giải quyết được."""
    app.dependency_overrides[get_current_user] = lambda: CurrentUser(
        subject="u2", username="nhan-vien", roles=["viewer"]
    )
    try:
        r = await anon_client.get("/api/v1/policies")
        assert r.status_code == 403
        assert r.json()["error"]["code"] == "forbidden"
    finally:
        app.dependency_overrides.pop(get_current_user, None)


async def test_me_tra_ve_danh_tinh_cua_phien(client):
    r = await client.get("/api/v1/auth/me")
    assert r.status_code == 200
    assert r.json()["username"] == "can-bo-test"


# ── Fail-closed khi chưa cấu hình ────────────────────────────────────────────
async def test_chua_cau_hinh_keycloak_thi_login_tra_503(anon_client, monkeypatch):
    """Thiếu cấu hình thì báo hỏng, TUYỆT ĐỐI không mở cửa."""
    monkeypatch.setattr(settings, "keycloak_server_url", "")
    monkeypatch.setattr(settings, "keycloak_client_secret", "")

    r = await anon_client.post(
        "/api/v1/auth/login", json={"username": "admin", "password": "admin"}
    )
    assert r.status_code == 503
    assert r.json()["error"]["code"] == "service_unavailable"


# ── Công tắc tắt xác thực ────────────────────────────────────────────────────
async def test_bypass_mac_dinh_phai_tat():
    """Cái quan trọng nhất trong file này: mặc định KHÔNG được bypass.

    Nếu ai đó lỡ commit `auth_bypass: bool = True` thì mọi test bảo vệ ở trên vẫn
    xanh (vì chúng override get_current_user), mà production thì mở toang.
    """
    from app.core.config import Settings

    # `_env_file=None` để đọc ĐÚNG giá trị mặc định trong code, không bị .env của
    # máy dev (đang bật bypass) trả lời hộ.
    assert Settings(_env_file=None).auth_bypass is False


async def test_bypass_bat_len_thi_vao_duoc_khong_can_token(anon_client, monkeypatch):
    monkeypatch.setattr(settings, "auth_bypass", True)

    r = await anon_client.get("/api/v1/policies")
    assert r.status_code == 200


async def test_route_cong_khai_van_mo(anon_client):
    """Đường của extension/người dân KHÔNG được dính auth — kiểm để không vô tình chặn."""
    r = await anon_client.get("/api/v1/insights", params={"procedure_id": "1.004194"})
    assert r.status_code == 200
