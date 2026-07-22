"""Luồng người dân nộp hồ sơ: `/intake/submissions` → lưu giấy tờ → cán bộ xem.

AI thật bị thay bằng bản giả trong mọi test ở đây: gọi FPT Marketplace thì test
phụ thuộc mạng, phụ thuộc khoá API, và mỗi lần chạy ra một kết quả khác nhau.
Cái cần khẳng định là ĐƯỜNG ĐI (nhận gì, lưu gì, chặn gì), không phải AI đoán giỏi.
"""

import io
import json
import uuid

import pytest
from sqlalchemy import select

from app.models.submission import Submission, SubmissionDocument
from app.schemas.common import Issue, ValidateResponse
from app.services import storage as storage_module
from app.services import submission_intake_service as intake_module

PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 128


class FakeStore:
    """Kho giả — giữ trong RAM, cho test khẳng định 'đã lưu đúng những gì'."""

    def __init__(self) -> None:
        self.objects: dict[str, bytes] = {}

    @property
    def enabled(self) -> bool:
        return True

    async def put(self, object_name: str, data: bytes, content_type: str) -> None:
        self.objects[object_name] = data

    async def get(self, object_name: str) -> bytes:
        return self.objects[object_name]


@pytest.fixture
def store():
    fake = FakeStore()
    storage_module.reset_document_store(fake)
    yield fake
    storage_module.reset_document_store(None)


@pytest.fixture
def fake_ai(monkeypatch):
    """Thay `ai_validate` bằng bản trả kết quả cố định."""
    calls: list[tuple] = []

    async def _fake(procedure_id, values, files=None):
        calls.append((procedure_id, values, sorted((files or {}).keys())))
        return ValidateResponse(
            issues=[
                Issue(
                    field_id="ngay_sinh",
                    severity="error",
                    message="Ngày sinh trên CCCD không khớp với ô đã khai.",
                    fix="Sửa lại ngày sinh cho khớp giấy tờ.",
                )
            ],
            ready=False,
        )

    monkeypatch.setattr(intake_module, "ai_validate", _fake)
    return calls


def _multipart(values: dict, files: dict[str, bytes], mime="image/png"):
    payload = {"procedureId": "1.004194", "values": values}
    data = {"payload": json.dumps(payload)}
    parts = {k: (f"{k}.png", io.BytesIO(v), mime) for k, v in files.items()}
    return data, parts


async def test_nop_ho_so_luu_gia_to_va_ket_qua_ai(anon_client, db_session, store, fake_ai):
    """Đường chính: người dân nộp → hồ sơ + giấy tờ + ai_issues cùng được ghi."""
    data, parts = _multipart({"ho_ten": "Nguyễn Văn A"}, {"file_cccd": PNG})
    r = await anon_client.post("/api/v1/intake/submissions", data=data, files=parts)

    assert r.status_code == 201, r.text
    body = r.json()
    assert body["aiScanned"] is True
    assert body["ready"] is False
    assert body["issues"][0]["fieldId"] == "ngay_sinh"
    # Không vọng lại `values` — extension vừa gửi lên, trả lại chỉ tổ đẩy thêm PII.
    assert "values" not in body

    sub = (await db_session.execute(select(Submission))).scalars().one()
    assert sub.citizen_name == "Nguyễn Văn A"
    assert sub.status == "validated"
    assert sub.ai_scanned_at is not None
    assert sub.ai_issues[0]["fieldId"] == "ngay_sinh"

    doc = (await db_session.execute(select(SubmissionDocument))).scalars().one()
    assert doc.field_id == "file_cccd"
    assert doc.size == len(PNG)
    assert store.objects[doc.object_name] == PNG
    # sha256 phải là của CHÍNH file, không phải chuỗi rỗng cho có.
    assert len(doc.sha256) == 64


async def test_ai_hong_van_nhan_ho_so(anon_client, db_session, store, monkeypatch):
    """AI đổ thì hồ sơ vẫn phải vào DB — mất kết quả soát còn hơn mất công khai của dân."""

    async def _no(procedure_id, values, files=None):
        raise RuntimeError("FPT marketplace 503")

    monkeypatch.setattr(intake_module, "ai_validate", _no)

    data, parts = _multipart({"ho_ten": "B"}, {"file_cccd": PNG})
    r = await anon_client.post("/api/v1/intake/submissions", data=data, files=parts)

    assert r.status_code == 201
    assert r.json()["aiScanned"] is False  # nói thật là chưa soát được
    sub = (await db_session.execute(select(Submission))).scalars().one()
    assert sub.status == "submitted"
    assert sub.ai_issues is None


async def test_tu_choi_dinh_dang_la(anon_client, db_session, store, fake_ai):
    """Đường nộp CỐ Ý để mở, nên phải tự chặn thứ không phải giấy tờ."""
    data, parts = _multipart({}, {"file_cccd": b"MZ\x90\x00"}, mime="application/x-msdownload")
    r = await anon_client.post("/api/v1/intake/submissions", data=data, files=parts)

    assert r.status_code == 400
    assert "định dạng không nhận" in r.json()["error"]["message"]
    assert (await db_session.execute(select(Submission))).scalars().all() == []


async def test_tu_choi_file_qua_co(anon_client, db_session, store, fake_ai, monkeypatch):
    monkeypatch.setattr(intake_module.settings, "submission_max_file_bytes", 100, raising=False)
    data, parts = _multipart({}, {"file_cccd": b"\x89PNG\r\n\x1a\n" + b"0" * 500})
    r = await anon_client.post("/api/v1/intake/submissions", data=data, files=parts)

    assert r.status_code == 400
    assert "vượt mức" in r.json()["error"]["message"]
    assert (await db_session.execute(select(Submission))).scalars().all() == []


async def test_khong_co_bucket_van_nop_duoc(anon_client, db_session, fake_ai):
    """Máy dev/CI chưa cấu hình bucket: hồ sơ vẫn nộp, chỉ là không có file lưu."""
    storage_module.reset_document_store(storage_module.NullDocumentStore())
    try:
        data, parts = _multipart({"ho_ten": "C"}, {"file_cccd": PNG})
        r = await anon_client.post("/api/v1/intake/submissions", data=data, files=parts)
        assert r.status_code == 201
        assert (await db_session.execute(select(Submission))).scalars().one()
    finally:
        storage_module.reset_document_store(None)


# ── Đường của cán bộ ────────────────────────────────────────────────────────


async def test_can_bo_xem_duoc_giay_to(client, anon_client, store, fake_ai):
    data, parts = _multipart({"ho_ten": "D"}, {"file_cccd": PNG})
    sub_id = (await anon_client.post("/api/v1/intake/submissions", data=data, files=parts)).json()[
        "id"
    ]

    detail = await client.get(f"/api/v1/submissions/{sub_id}")
    assert detail.status_code == 200
    doc = detail.json()["documents"][0]
    assert doc["fieldId"] == "file_cccd"
    assert "objectName" not in doc  # đường dẫn nội bộ không lộ ra ngoài

    served = await client.get(f"/api/v1/submissions/{sub_id}/documents/{doc['id']}")
    assert served.status_code == 200
    assert served.content == PNG
    assert served.headers["x-content-type-options"] == "nosniff"
    assert "no-store" in served.headers["cache-control"]


async def test_giay_to_khong_doc_duoc_khi_chua_dang_nhap(anon_client, store, fake_ai):
    data, parts = _multipart({}, {"file_cccd": PNG})
    sub_id = (await anon_client.post("/api/v1/intake/submissions", data=data, files=parts)).json()[
        "id"
    ]

    r = await anon_client.get(f"/api/v1/submissions/{sub_id}/documents/{uuid.uuid4()}")
    assert r.status_code == 401


async def test_khong_doc_duoc_giay_to_cua_ho_so_khac(client, anon_client, store, fake_ai):
    """Đoán trúng UUID giấy tờ vẫn không đọc được nếu nó thuộc hồ sơ khác."""
    data, parts = _multipart({}, {"file_cccd": PNG})
    a = (await anon_client.post("/api/v1/intake/submissions", data=data, files=parts)).json()
    data, parts = _multipart({}, {"file_cccd": PNG})
    b = (await anon_client.post("/api/v1/intake/submissions", data=data, files=parts)).json()

    doc_b = (await client.get(f"/api/v1/submissions/{b['id']}")).json()["documents"][0]
    r = await client.get(f"/api/v1/submissions/{a['id']}/documents/{doc_b['id']}")
    assert r.status_code == 404


# ── Duyệt hồ sơ ─────────────────────────────────────────────────────────────


async def _nop(anon_client, store):
    data, parts = _multipart({"ho_ten": "E"}, {"file_cccd": PNG})
    return (await anon_client.post("/api/v1/intake/submissions", data=data, files=parts)).json()


async def test_duyet_lay_ten_can_bo_tu_phien(client, anon_client, db_session, store, fake_ai):
    """`reviewedBy` KHÔNG nhận từ body — cán bộ tự khai tên thì dấu vết bịa được."""
    sub = await _nop(anon_client, store)

    r = await client.post(
        f"/api/v1/submissions/{sub['id']}/review",
        json={"decision": "approved", "note": "Đã đối chiếu bản gốc", "reviewedBy": "ai-do-khac"},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "approved"
    assert body["reviewedBy"] == "can-bo-test"  # từ phiên, không phải body
    assert body["reviewNote"] == "Đã đối chiếu bản gốc"


async def test_duyet_du_con_canh_bao_error_thi_ghi_lai(client, anon_client, store, fake_ai):
    """AI chỉ là gợi ý: vẫn duyệt được, nhưng phải để lại dấu."""
    sub = await _nop(anon_client, store)  # fake_ai luôn trả 1 issue severity=error

    r = await client.post(f"/api/v1/submissions/{sub['id']}/review", json={"decision": "approved"})
    assert r.status_code == 200
    assert r.json()["overrodeAiIssues"] is True


async def test_tu_choi_khong_tinh_la_bo_qua_canh_bao(client, anon_client, store, fake_ai):
    sub = await _nop(anon_client, store)
    r = await client.post(f"/api/v1/submissions/{sub['id']}/review", json={"decision": "rejected"})
    assert r.status_code == 200
    assert r.json()["status"] == "rejected"
    assert r.json()["overrodeAiIssues"] is False


async def test_khong_duyet_lai_ho_so_da_quyet(client, anon_client, store, fake_ai):
    sub = await _nop(anon_client, store)
    await client.post(f"/api/v1/submissions/{sub['id']}/review", json={"decision": "approved"})
    again = await client.post(
        f"/api/v1/submissions/{sub['id']}/review", json={"decision": "rejected"}
    )
    assert again.status_code == 409


async def test_chua_dang_nhap_thi_khong_duyet_duoc(anon_client, store, fake_ai):
    sub = await _nop(anon_client, store)
    r = await anon_client.post(
        f"/api/v1/submissions/{sub['id']}/review", json={"decision": "approved"}
    )
    assert r.status_code == 401


async def test_danh_sach_co_so_dem_canh_bao(client, anon_client, store, fake_ai):
    await _nop(anon_client, store)
    item = (await client.get("/api/v1/submissions")).json()["items"][0]
    assert item["aiErrorCount"] == 1
    assert item["aiWarningCount"] == 0
    assert item["aiScanned"] is True
    # Số đếm thôi — câu chữ cảnh báo hay trích lại giá trị người dân khai.
    assert "aiIssues" not in item
