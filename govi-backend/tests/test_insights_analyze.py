"""Đường đi đầy đủ: telemetry thật trong DB → phân tích → gợi ý nháp.

Giả lập ở ĐÚNG ranh giới LLM (client FPT) chứ không giả lập cả `generate_insight`
— nhờ vậy phần đáng ngờ nhất vẫn chạy thật: kiểm định đầu ra, và nhất là việc
`stat_prefix`/`trigger_idle_ms` do SQL tính chứ không do model trả về.
"""

import json
import uuid
from datetime import datetime, timedelta, timezone

import pytest

from app.models.field_event import FieldEvent
from app.services.insights import generator
from app.services.insights.analyze_service import InsightAnalyzeService

_ADMIN = "/api/v1/admin/insights"

LLM_REPLY = {
    "body": "Ghi đúng quan hệ thực tế với người đứng tên hộ khẩu nơi bạn ở.",
    "examples": ["Người thuê nhà", "Con"],
    "warning": "Nếu ghi 'Người thuê nhà', hồ sơ cần thêm giấy tờ chứng minh chỗ ở.",
    "relatedFieldId": "file_cho_o",
    "citation": {"text": "Luật Cư trú 2020, Điều 27"},
}


class _FakeCompletions:
    def __init__(self, payload: dict) -> None:
        self.payload = payload
        self.calls = 0

    async def create(self, **kwargs):
        self.calls += 1
        content = json.dumps(self.payload, ensure_ascii=False)
        message = type("M", (), {"content": content})()
        choice = type("C", (), {"message": message})()
        return type("R", (), {"choices": [choice]})()


@pytest.fixture
def fake_llm(monkeypatch):
    completions = _FakeCompletions(LLM_REPLY)
    client = type("Client", (), {"chat": type("Chat", (), {"completions": completions})()})()
    monkeypatch.setattr(generator, "get_fpt_client", lambda: client)
    return completions


async def seed_dwell(
    db_session,
    *,
    n_sessions: int,
    duration_ms: int,
    edit_count: int,
    field_id: str = "quan_he_chu_ho",
    procedure_id: str = "1.004194",
):
    """Giả lập n phiên, mỗi phiên một lần rời ô. `created_at` phải đặt tay vì
    server_default chỉ áp lúc INSERT không truyền giá trị."""
    now = datetime.now(timezone.utc) - timedelta(days=1)
    for _ in range(n_sessions):
        db_session.add(
            FieldEvent(
                event_id=uuid.uuid4(),
                session_id=uuid.uuid4(),
                procedure_id=procedure_id,
                field_id=field_id,
                type="field_dwell",
                duration_ms=duration_ms,
                edit_count=edit_count,
                meta={},
                created_at=now,
            )
        )
    await db_session.commit()


async def test_du_du_lieu_thi_sinh_duoc_goi_y_nhap(client, db_session, fake_llm):
    # 40 phiên, mỗi phiên sửa 3 lần → repeat_edit_rate = 1.0, vượt ngưỡng.
    await seed_dwell(db_session, n_sessions=40, duration_ms=18_400, edit_count=3)

    r = await client.post(f"{_ADMIN}/analyze", json={})
    assert r.status_code == 202
    assert r.json()["created"] == 1
    assert fake_llm.calls == 1

    rows = (await client.get(_ADMIN, params={"status": "draft"})).json()["items"]
    assert len(rows) == 1
    got = rows[0]

    assert got["fieldId"] == "quan_he_chu_ho"
    assert got["body"] == LLM_REPLY["body"]
    assert got["relatedFieldId"] == "file_cho_o"
    # SỐ DO SQL: model không hề trả hai trường này.
    assert got["statPrefix"] == "100% người dân sửa lại ô này ít nhất 2 lần"
    assert got["triggerIdleMs"] == 11_040  # 18400 × 0.6
    assert got["evidence"]["sessionsAnalyzed"] == 40


async def test_duoi_nguong_thi_khong_goi_llm(client, db_session, fake_llm):
    """`insight_min_sessions` mặc định 30 — 10 phiên là không đủ để kết luận gì."""
    await seed_dwell(db_session, n_sessions=10, duration_ms=30_000, edit_count=5)

    r = await client.post(f"{_ADMIN}/analyze", json={})
    assert r.json()["created"] == 0
    assert fake_llm.calls == 0, "gọi LLM khi chưa đủ dữ liệu = đốt tiền để sinh bịa"


async def test_o_binh_thuong_khong_sinh_goi_y(client, db_session, fake_llm):
    """Đủ phiên nhưng người dân điền trơn tru → không làm phiền."""
    await seed_dwell(db_session, n_sessions=50, duration_ms=2_000, edit_count=1)

    assert (await client.post(f"{_ADMIN}/analyze", json={})).json()["created"] == 0
    assert fake_llm.calls == 0


async def test_chay_lai_khong_sinh_trung(client, db_session, fake_llm):
    """Lượt sau thấy đã có draft chờ duyệt → bỏ qua. Không thì màn duyệt của cán
    bộ ngập rác chỉ sau vài ngày."""
    await seed_dwell(db_session, n_sessions=40, duration_ms=18_400, edit_count=3)

    assert (await client.post(f"{_ADMIN}/analyze", json={})).json()["created"] == 1
    assert (await client.post(f"{_ADMIN}/analyze", json={})).json()["created"] == 0
    assert fake_llm.calls == 1


async def test_loc_theo_thu_tuc(client, db_session, fake_llm):
    await seed_dwell(db_session, n_sessions=40, duration_ms=18_400, edit_count=3)
    await seed_dwell(
        db_session,
        n_sessions=40,
        duration_ms=18_400,
        edit_count=3,
        procedure_id="2.001646",
        field_id="quy_mo_san_xuat",
    )

    r = await client.post(f"{_ADMIN}/analyze", json={"procedureId": "2.001646"})
    assert r.json()["created"] == 1
    rows = (await client.get(_ADMIN, params={"status": "draft"})).json()["items"]
    assert [x["procedureId"] for x in rows] == ["2.001646"]


async def test_llm_bia_so_thi_bo_o_do_khong_sinh_bua(client, db_session, monkeypatch):
    """Bất biến §1.3 chạy thật trong đường ống: model trả câu có thống kê →
    không sinh gì, chứ không degrade thành gợi ý nửa vời."""
    completions = _FakeCompletions({**LLM_REPLY, "body": "41% người dân sai ô này."})
    fake = type("C", (), {"chat": type("X", (), {"completions": completions})()})()
    monkeypatch.setattr(generator, "get_fpt_client", lambda: fake)

    await seed_dwell(db_session, n_sessions=40, duration_ms=18_400, edit_count=3)
    r = await client.post(f"{_ADMIN}/analyze", json={})
    assert r.json()["created"] == 0
    assert (await client.get(_ADMIN, params={"status": "draft"})).json()["total"] == 0


async def test_khong_co_khoa_ai_thi_khong_no(client, db_session, monkeypatch):
    """Thiếu khoá FPT → job bỏ qua ô đó và ghi log, KHÔNG ném 500 ra portal."""
    from app.core.exceptions import ServiceUnavailableError

    def _no_key():
        raise ServiceUnavailableError("Chưa cấu hình FPT_MARKETPLACE_API_KEY.")

    monkeypatch.setattr(generator, "get_fpt_client", _no_key)
    await seed_dwell(db_session, n_sessions=40, duration_ms=18_400, edit_count=3)

    r = await client.post(f"{_ADMIN}/analyze", json={})
    assert r.status_code == 202
    assert r.json()["created"] == 0


async def test_phan_biet_chua_du_du_lieu_voi_tang_sinh_hong(
    client, db_session, monkeypatch
):
    """Hai tình huống cùng cho `created = 0` nhưng ý nghĩa NGƯỢC NHAU — response
    phải tách được, nếu không portal sẽ báo "bình thường" lúc hệ thống đang hỏng.

    Đây chính là lỗi đã xảy ra thật: thiếu khoá FPT, 9 ô cần gợi ý, mà màn hình
    nói "chưa ô nào đủ dữ liệu".
    """
    from app.core.exceptions import ServiceUnavailableError

    # (a) Chưa đủ dữ liệu — eligible = 0. BÌNH THƯỜNG.
    r = (await client.post(f"{_ADMIN}/analyze", json={})).json()
    assert r["eligible"] == 0 and r["created"] == 0 and r["failures"] == []

    # (b) Có ô cần cứu nhưng tầng sinh hỏng — eligible > 0. KHÔNG bình thường.
    monkeypatch.setattr(
        generator,
        "get_fpt_client",
        lambda: (_ for _ in ()).throw(ServiceUnavailableError("Chưa cấu hình khoá.")),
    )
    await seed_dwell(db_session, n_sessions=40, duration_ms=18_400, edit_count=3)

    r = (await client.post(f"{_ADMIN}/analyze", json={})).json()
    assert r["eligible"] == 1
    assert r["created"] == 0
    assert len(r["failures"]) == 1
    assert "khoá" in r["failures"][0].lower() or "key" in r["failures"][0].lower()


async def test_field_id_khong_co_trong_forms_json_thi_bao_ro(
    client, db_session, fake_llm
):
    """`app/data/forms.json` lệch với `forms.js` → phải nói ra, không im lặng bỏ."""
    await seed_dwell(
        db_session,
        n_sessions=40,
        duration_ms=18_400,
        edit_count=3,
        field_id="o_khong_ton_tai",
    )
    r = (await client.post(f"{_ADMIN}/analyze", json={})).json()
    assert r["eligible"] == 1 and r["created"] == 0
    assert "forms.json" in r["failures"][0]
    assert fake_llm.calls == 0, "không có định nghĩa form thì đừng tốn một lượt gọi LLM"


async def test_service_tra_ve_thong_ke_day_du(db_session, fake_llm):
    """`run()` trả đủ số để script cron log tử tế — không chỉ mỗi 'created'."""
    await seed_dwell(db_session, n_sessions=40, duration_ms=18_400, edit_count=3)
    result = await InsightAnalyzeService(db_session).run()
    assert result["analyzed"] == 1
    assert result["eligible"] == 1
    assert result["created"] == 1
    assert result["failures"] == []
