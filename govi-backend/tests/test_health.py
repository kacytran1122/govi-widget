async def test_health(client):
    r = await client.get("/api/v1/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


async def test_root(client):
    r = await client.get("/")
    assert r.status_code == 200
    assert r.json()["api"] == "/api/v1"


def test_shared_database_is_never_auto_created():
    """`create_all` trên DB dùng chung tạo bảng theo model rồi không bao giờ sửa
    lại khi model đổi -> schema lệch trong im lặng. Alembic phải là đường duy nhất."""
    from app.core.database import is_shared_database

    assert is_shared_database("postgresql+asyncpg://u:p@ep-x.ap-southeast-1.aws.neon.tech/neondb")
    assert not is_shared_database("postgresql+asyncpg://u:p@localhost:5432/govi")
    assert not is_shared_database("postgresql+asyncpg://u:p@127.0.0.1:5432/govi")
