"""API Insights — đường công khai (extension) và đường quản trị (portal).

Trọng tâm hai chốt chặn:
  1. Chỉ `approved` ra tới người dân, và ra KHÔNG KÈM số liệu nội bộ.
  2. Mỗi ô chỉ có MỘT bản phát sóng — duyệt bản mới phải retire bản cũ.
Chốt 2 đặc biệt quan trọng vì partial unique index KHÔNG chạy trên SQLite (test)
nên DB không đỡ hộ; nếu tầng service quên thì chỉ test này bắt được.
"""

import uuid

from app.models.field_insight import FieldInsight
from tests.conftest import TEST_ADMIN

_PUBLIC = "/api/v1/insights"
_ADMIN = "/api/v1/admin/insights"


def make(**kw) -> FieldInsight:
    base = dict(
        procedure_id="1.004194",
        field_id="quan_he_chu_ho",
        status="draft",
        stat_prefix="41% người dân sửa lại ô này ít nhất 2 lần",
        body="Ghi đúng quan hệ thực tế với người đứng tên hộ khẩu nơi bạn ở.",
        examples=["Người thuê nhà", "Con"],
        warning="Nếu ghi 'Người thuê nhà', cần thêm giấy tờ chứng minh chỗ ở.",
        related_field_id="file_cho_o",
        citation={"text": "Luật Cư trú 2020, Điều 27", "url": None},
        trigger_idle_ms=11_000,
        evidence={"sessionsAnalyzed": 214, "repeatEditRate": 0.41},
        model="Qwen2.5-VL-7B-Instruct",
    )
    base.update(kw)
    return FieldInsight(**base)


async def seed(db_session, **kw) -> FieldInsight:
    obj = make(**kw)
    db_session.add(obj)
    await db_session.commit()
    await db_session.refresh(obj)
    return obj


# ─────────────────────────── Đường công khai ───────────────────────────


async def test_chi_tra_ban_da_duyet(client, db_session):
    await seed(db_session, status="draft", field_id="a")
    await seed(db_session, status="rejected", field_id="b")
    await seed(db_session, status="retired", field_id="c")
    await seed(db_session, status="approved", field_id="d")

    r = await client.get(_PUBLIC, params={"procedure_id": "1.004194"})
    assert r.status_code == 200
    got = r.json()["insights"]
    assert [i["fieldId"] for i in got] == ["d"]


async def test_khong_bao_gio_lo_so_lieu_noi_bo(client, db_session):
    """`evidence`, `model`, `reviewedBy` là chuyện nội bộ — không xuống trình
    duyệt của người dân."""
    await seed(db_session, status="approved")
    r = await client.get(_PUBLIC, params={"procedure_id": "1.004194"})
    item = r.json()["insights"][0]
    for leak in ("evidence", "model", "reviewedBy", "status", "id", "reviewNote"):
        assert leak not in item, f"lộ trường nội bộ: {leak}"
    assert item["statPrefix"] and item["triggerIdleMs"] == 11_000


async def test_thu_tuc_khac_khong_lay_nham(client, db_session):
    await seed(db_session, status="approved")
    r = await client.get(_PUBLIC, params={"procedure_id": "2.001646"})
    assert r.json()["insights"] == []


async def test_thieu_procedure_id_thi_422(client):
    assert (await client.get(_PUBLIC)).status_code == 422


# ──────────────────────────── Đường quản trị ───────────────────────────


async def test_liet_ke_va_dem_theo_trang_thai(client, db_session):
    await seed(db_session, status="draft", field_id="a")
    await seed(db_session, status="draft", field_id="b")
    await seed(db_session, status="approved", field_id="c")

    r = await client.get(_ADMIN, params={"status": "draft"})
    assert r.status_code == 200
    assert r.json()["total"] == 2

    stats = (await client.get(f"{_ADMIN}/stats")).json()
    assert stats["draft"] == 2 and stats["approved"] == 1


async def test_duyet_thi_len_song_va_ghi_nguoi_duyet(client, db_session):
    """Người duyệt ghi vào bản ghi phải là người ĐANG ĐĂNG NHẬP, không phải cái tên
    client tự khai. Test cố tình gửi lên một tên khác để chứng minh nó bị bỏ:
    nếu body thắng được phiên thì dấu vết kiểm duyệt là bịa được."""
    obj = await seed(db_session, status="draft")
    r = await client.post(
        f"{_ADMIN}/{obj.id}/approve", json={"reviewedBy": "ke-mao-danh"}
    )
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "approved"
    assert body["reviewedBy"] == TEST_ADMIN.username
    assert body["reviewedAt"]


async def test_duyet_kem_sua_chu(client, db_session):
    """Cán bộ hiếm khi duyệt nguyên văn AI viết — sửa và duyệt phải là MỘT thao tác."""
    obj = await seed(db_session, status="draft")
    r = await client.post(
        f"{_ADMIN}/{obj.id}/approve",
        json={
            "reviewedBy": "can.bo",
            "patch": {"body": "Câu đã viết lại cho dễ hiểu hơn.", "examples": ["Con"]},
        },
    )
    assert r.json()["body"] == "Câu đã viết lại cho dễ hiểu hơn."
    assert r.json()["examples"] == ["Con"]


async def test_khong_sua_duoc_so_lieu_qua_patch(client, db_session):
    """`statPrefix`/`triggerIdleMs` do SQL tính — sửa tay là mở đường cho con số
    không còn khớp bằng chứng bên dưới."""
    obj = await seed(db_session, status="draft")
    r = await client.post(
        f"{_ADMIN}/{obj.id}/approve",
        json={
            "reviewedBy": "can.bo",
            "patch": {"body": "Nội dung mới.", "statPrefix": "99% bịa", "triggerIdleMs": 1},
        },
    )
    assert r.json()["statPrefix"] == "41% người dân sửa lại ô này ít nhất 2 lần"
    assert r.json()["triggerIdleMs"] == 11_000


async def test_duyet_ban_moi_thi_retire_ban_cu(client, db_session):
    """Một ô chỉ có MỘT bản phát sóng. SQLite bỏ qua partial unique index nên
    tầng service phải tự lo — test này là thứ duy nhất bắt được."""
    cu = await seed(db_session, status="approved", body="Câu cũ.")
    moi = await seed(db_session, status="draft", body="Câu mới.")

    r = await client.post(f"{_ADMIN}/{moi.id}/approve", json={"reviewedBy": "can.bo"})
    assert r.status_code == 200

    r_cu = await client.get(f"{_ADMIN}/{cu.id}")
    assert r_cu.json()["status"] == "retired"

    pub = (await client.get(_PUBLIC, params={"procedure_id": "1.004194"})).json()
    assert len(pub["insights"]) == 1
    assert pub["insights"][0]["body"] == "Câu mới."


async def test_tu_choi_bat_buoc_co_ly_do(client, db_session):
    obj = await seed(db_session, status="draft")
    assert (
        await client.post(f"{_ADMIN}/{obj.id}/reject", json={"reviewedBy": "x"})
    ).status_code == 422


async def test_tu_choi_roi_thi_khong_duyet_lai_duoc(client, db_session):
    obj = await seed(db_session, status="draft")
    await client.post(
        f"{_ADMIN}/{obj.id}/reject",
        json={"reviewedBy": "x", "reviewNote": "Câu chữ sai luật."},
    )
    r = await client.post(f"{_ADMIN}/{obj.id}/approve", json={"reviewedBy": "x"})
    assert r.status_code == 409


async def test_duyet_hai_lan_thi_409(client, db_session):
    obj = await seed(db_session, status="approved")
    r = await client.post(f"{_ADMIN}/{obj.id}/approve", json={"reviewedBy": "x"})
    assert r.status_code == 409


async def test_go_ban_dang_phat_song(client, db_session):
    obj = await seed(db_session, status="approved")
    r = await client.post(f"{_ADMIN}/{obj.id}/retire", json={"reviewedBy": "x"})
    assert r.json()["status"] == "retired"
    pub = (await client.get(_PUBLIC, params={"procedure_id": "1.004194"})).json()
    assert pub["insights"] == []


async def test_khong_go_duoc_ban_chua_duyet(client, db_session):
    obj = await seed(db_session, status="draft")
    assert (
        await client.post(f"{_ADMIN}/{obj.id}/retire", json={"reviewedBy": "x"})
    ).status_code == 409


async def test_duyet_hang_loat_trong_mot_loi_goi(client, db_session):
    a = await seed(db_session, status="draft", field_id="a")
    b = await seed(db_session, status="draft", field_id="b")
    r = await client.post(
        f"{_ADMIN}/approve-batch",
        json={"ids": [str(a.id), str(b.id), str(uuid.uuid4())], "reviewedBy": "x"},
    )
    assert r.json() == {"approved": 2, "skipped": 1}


async def test_khong_tim_thay_thi_404(client):
    r = await client.get(f"{_ADMIN}/{uuid.uuid4()}")
    assert r.status_code == 404


async def test_phan_tich_khi_chua_co_du_lieu_thi_khong_sinh_gi(client):
    """Dưới ngưỡng thì im lặng — KHÔNG gọi LLM, không sinh bịa. Test này chạy
    được mà không cần khoá AI chính vì luật ngưỡng chặn trước khi tới LLM."""
    r = await client.post(f"{_ADMIN}/analyze", json={})
    assert r.status_code == 202
    assert r.json()["created"] == 0
