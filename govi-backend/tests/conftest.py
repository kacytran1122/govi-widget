import os

# Đặt trước khi import app: chạy môi trường test (không auto init_db Postgres).
os.environ.setdefault("ENVIRONMENT", "test")

# ÉP tắt bypass cho toàn bộ test — gán thẳng, KHÔNG setdefault.
# Máy dev đang để AUTH_BYPASS=true trong .env (lúc Keycloak chưa dựng xong), mà
# pydantic-settings đọc file đó. Không chặn ở đây thì mọi test kiểm "route quản trị
# có đóng không" sẽ xanh giả: chúng xanh vì bypass đang bật, chứ không phải vì chốt
# cửa hoạt động. Biến môi trường thắng .env nên gán ở đây là đủ.
os.environ["AUTH_BYPASS"] = "false"
# Tắt rate limit trong test — hàng trăm request cùng IP sẽ 429 oan.
os.environ["AI_RATE_LIMIT_PER_MINUTE"] = "0"

import pytest  # noqa: E402
from httpx import ASGITransport, AsyncClient  # noqa: E402
from sqlalchemy.ext.asyncio import (  # noqa: E402
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.pool import StaticPool  # noqa: E402
from sqlmodel import SQLModel  # noqa: E402

import app.models  # noqa: E402,F401  — nạp mọi model vào SQLModel.metadata
from app.api.deps import get_current_user  # noqa: E402
from app.core.database import get_session  # noqa: E402
from app.main import app  # noqa: E402
from app.schemas.auth import CurrentUser  # noqa: E402

# Cán bộ giả cho test. Override ở tầng `get_current_user` chứ KHÔNG phải
# `require_admin`: nhờ vậy luật kiểm role thật vẫn chạy trong mọi test, chỉ mỗi
# bước kiểm chữ ký token là được thay.
TEST_ADMIN = CurrentUser(
    subject="00000000-0000-0000-0000-000000000001",
    username="can-bo-test",
    roles=["admin"],
)


@pytest.fixture
async def _sessionmaker():
    """SQLite in-memory dùng chung một connection (StaticPool) cho cả phiên test —
    request qua `client` và truy vấn kiểm chứng qua `db_session` thấy CÙNG dữ liệu."""
    engine = create_async_engine(
        "sqlite+aiosqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)
    maker = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    yield maker
    await engine.dispose()


@pytest.fixture
async def db_session(_sessionmaker) -> AsyncSession:
    """Session trực tiếp để test tự query kiểm chứng những gì endpoint đã ghi."""
    async with _sessionmaker() as session:
        yield session


@pytest.fixture
async def client(_sessionmaker) -> AsyncClient:
    """Client ĐÃ ĐĂNG NHẬP với vai trò admin — dùng cho phần lớn test."""

    async def _override_get_session():
        async with _sessionmaker() as session:
            yield session

    app.dependency_overrides[get_session] = _override_get_session
    app.dependency_overrides[get_current_user] = lambda: TEST_ADMIN
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as c:
        yield c
    app.dependency_overrides.pop(get_session, None)
    app.dependency_overrides.pop(get_current_user, None)


@pytest.fixture
async def anon_client(_sessionmaker) -> AsyncClient:
    """Client CHƯA đăng nhập — để khẳng định route quản trị thật sự đóng."""

    async def _override_get_session():
        async with _sessionmaker() as session:
            yield session

    app.dependency_overrides[get_session] = _override_get_session
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as c:
        yield c
    app.dependency_overrides.pop(get_session, None)
