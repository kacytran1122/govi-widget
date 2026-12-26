"""Kết nối DB async + session dependency.

Dùng SQLAlchemy 2.0 async engine dưới SQLModel. Route/service lấy session qua
`Depends(get_session)` — mỗi request một session, tự đóng, tự rollback nếu lỗi.
"""

import logging
from collections.abc import AsyncGenerator
from urllib.parse import urlparse

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlmodel import SQLModel

from app.core.config import settings

logger = logging.getLogger("govi.db")

# asyncpg sau PgBouncer (Neon '-pooler', transaction mode): tắt prepared statement
# cache, nếu không sẽ gặp lỗi "prepared statement does not exist" ngẫu nhiên.
_connect_args = {"statement_cache_size": 0} if "+asyncpg" in settings.database_url else {}

engine = create_async_engine(
    settings.database_url,
    echo=settings.debug,
    future=True,
    pool_pre_ping=True,
    connect_args=_connect_args,
)

AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


async def get_session() -> AsyncGenerator[AsyncSession, None]:
    """FastAPI dependency: cấp một session cho mỗi request."""
    async with AsyncSessionLocal() as session:
        yield session


def mask_database_url(url: str) -> str:
    """Ẩn mật khẩu khi log DATABASE_URL."""
    try:
        parsed = urlparse(url)
        user = parsed.username or ""
        host = parsed.hostname or ""
        port = parsed.port or ""
        db = parsed.path.lstrip("/") if parsed.path else ""
        return f"{parsed.scheme}://{user}:****@{host}:{port}/{db}"
    except Exception:
        return "<database>"


def is_shared_database(url: str) -> bool:
    """DB dùng chung (Neon) — không phải Postgres cục bộ của một máy dev."""
    host = (urlparse(url).hostname or "").lower()
    return bool(host) and host not in ("localhost", "127.0.0.1", "::1", "db", "postgres")


async def init_db() -> None:
    """Tạo bảng theo model — CHỈ cho Postgres cục bộ.

    Trên DB dùng chung (Neon), `create_all` là cái bẫy: nó âm thầm tạo bảng theo
    model hiện tại rồi KHÔNG BAO GIỜ sửa lại khi model đổi. Đúng chuyện đã xảy ra —
    bảng `policies` được tạo thiếu cột `retract_reason` vì model thêm cột sau, và
    Alembic thì tưởng chưa có gì. Kết quả: schema lệch trong im lặng.

    Nên với DB dùng chung, Alembic là ĐƯỜNG DUY NHẤT đổi schema.
    """
    if is_shared_database(settings.database_url):
        logger.warning(
            "init_db: BỎ QUA create_all vì %s là database dùng chung. "
            "Đổi schema bằng `alembic upgrade head`.",
            mask_database_url(settings.database_url),
        )
        return

    logger.info("init_db: kết nối %s", mask_database_url(settings.database_url))

    # import để metadata biết mọi bảng trước khi create_all
    import app.models  # noqa: F401

    table_names = sorted(SQLModel.metadata.tables.keys())
    logger.debug(
        "init_db: metadata có %d bảng: %s", len(table_names), ", ".join(table_names) or "(trống)"
    )

    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)

    logger.info("init_db: tạo bảng xong (%d bảng)", len(table_names))
