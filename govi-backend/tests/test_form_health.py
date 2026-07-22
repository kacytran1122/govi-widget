"""Ghim SỐ LIỆU của dashboard Form Health.

Chín endpoint này thay cho một mớ SQL đã chạy thật và đã được soi bằng mắt trên
portal. Nếu không có bài test nào chốt lại con số cụ thể thì không gì chứng minh
bản chuyển sang backend còn giữ đúng ngữ nghĩa cũ — mà sai ở đây thì dashboard
vẫn vẽ ra biểu đồ đẹp, chỉ là số bịa.

Bộ dữ liệu dựng bằng tay, nhỏ, mọi con số kỳ vọng đều tính nhẩm ra được:

    S1  ngày -1  thủ tục A  form_open, dwell(so_dinh_danh 1000ms/2 sửa),
                            3 lỗi so_dinh_danh (cccd_length x2, cccd_format),
                            validate_run x3, form_handoff
    S2  ngày -2  thủ tục A  form_open, 1 lỗi so_dinh_danh (cccd_length),
                            field_abandon(so_dinh_danh), validate_run
    S3  ngày -3  thủ tục B  form_open, dwell(ma_so_thue 3000ms/4 sửa),
                            1 lỗi ma_so_thue (required_missing), form_handoff
    S4  ngày -20 thủ tục A  hint_open  (loại sự kiện THỨ 7, chỉ nằm trong 30d)
    S9  ngày -45 thủ tục A  form_open, form_handoff, 1 lỗi ngay_sinh (kỳ trước của 30d)

`validate_run` x3 của S1 là cố ý: phễu phải đếm PHIÊN, một phiên soát ba lần vẫn
là một. S4 cũng cố ý nằm ngoài 7 ngày: nhờ vậy 7d có đúng 6 loại sự kiện (không
gộp) còn 30d có 7 loại (gộp đuôi thành "khac") — hai nhánh của cùng một luật.
"""

import uuid
from datetime import timedelta

import pytest

from app.models.field_event import FieldEvent
from app.services.form_health_service import _day_keys, _days_ago

BASE = "/api/v1/admin/form-health"
PROC_A = "1.004194"
PROC_B = "2.001646"

S1, S2, S3, S4, S9 = (uuid.uuid4() for _ in range(5))


def _ev(session_id, procedure_id, type_, days_ago, **kw) -> FieldEvent:
    return FieldEvent(
        event_id=uuid.uuid4(),
        session_id=session_id,
        procedure_id=procedure_id,
        type=type_,
        # +5 giây để mốc rơi hẳn vào trong khoảng, không đúng ngay biên.
        created_at=_days_ago(days_ago) + timedelta(seconds=5),
        meta={},
        **kw,
    )


@pytest.fixture
async def seeded(db_session):
    events = [
        # ── S1 ──
        _ev(S1, PROC_A, "form_open", 1),
        _ev(S1, PROC_A, "field_dwell", 1, field_id="so_dinh_danh", duration_ms=1000, edit_count=2),
        _ev(S1, PROC_A, "field_error", 1, field_id="so_dinh_danh", error_code="cccd_length"),
        _ev(S1, PROC_A, "field_error", 1, field_id="so_dinh_danh", error_code="cccd_length"),
        _ev(S1, PROC_A, "field_error", 1, field_id="so_dinh_danh", error_code="cccd_format"),
        _ev(S1, PROC_A, "validate_run", 1),
        _ev(S1, PROC_A, "validate_run", 1),
        _ev(S1, PROC_A, "validate_run", 1),
        _ev(S1, PROC_A, "form_handoff", 1),
        # ── S2 ──
        _ev(S2, PROC_A, "form_open", 2),
        _ev(S2, PROC_A, "field_error", 2, field_id="so_dinh_danh", error_code="cccd_length"),
        _ev(S2, PROC_A, "field_abandon", 2, field_id="so_dinh_danh"),
        _ev(S2, PROC_A, "validate_run", 2),
        # ── S3 ──
        _ev(S3, PROC_B, "form_open", 3),
        _ev(S3, PROC_B, "field_dwell", 3, field_id="ma_so_thue", duration_ms=3000, edit_count=4),
        _ev(S3, PROC_B, "field_error", 3, field_id="ma_so_thue", error_code="required_missing"),
        _ev(S3, PROC_B, "form_handoff", 3),
        # ── S4: loại sự kiện thứ 7, chỉ có mặt trong 30d ──
        _ev(S4, PROC_A, "hint_open", 20, field_id="ho_ten"),
        # ── S9: kỳ TRƯỚC của khoảng 30d ──
        _ev(S9, PROC_A, "form_open", 45),
        _ev(S9, PROC_A, "form_handoff", 45),
        _ev(S9, PROC_A, "field_error", 45, field_id="ngay_sinh", error_code="date_format"),
    ]
    db_session.add_all(events)
    await db_session.commit()
    return events


async def _get(client, path, **params):
    r = await client.get(f"{BASE}{path}", params=params)
    assert r.status_code == 200, r.text
    return r.json()


# ── 1. Tổng quan ─────────────────────────────────────────────────────────────


async def test_overview_7d_delta_null_khi_ky_truoc_trong(client, seeded):
    """Kỳ trước (từ -14 tới -7 ngày) không có dòng nào → `delta` phải là null,
    KHÔNG phải 0 và cũng không phải "tăng vô hạn"."""
    body = await _get(client, "/overview", range="7d")

    assert body["sessions"] == {"value": 3, "delta": None}
    assert body["errors"] == {"value": 5, "delta": None}
    assert body["procedures"] == {"value": 2, "delta": None}
    assert body["completionRate"]["value"] == pytest.approx(2 / 3)
    assert body["completionRate"]["delta"] is None


async def test_overview_30d_delta_so_voi_ky_lien_truoc(client, seeded):
    """Kỳ này [-30, nay] có S1–S4; kỳ trước [-60, -30) có mỗi S9."""
    body = await _get(client, "/overview", range="30d")

    assert body["sessions"]["value"] == 3
    assert body["sessions"]["delta"] == pytest.approx(2.0)  # (3-1)/1
    assert body["errors"]["value"] == 5
    assert body["errors"]["delta"] == pytest.approx(4.0)  # (5-1)/1
    assert body["procedures"]["value"] == 2
    assert body["procedures"]["delta"] == pytest.approx(1.0)  # (2-1)/1
    # Kỳ này 2/3 hoàn tất, kỳ trước 1/1 → tụt một phần ba.
    assert body["completionRate"]["value"] == pytest.approx(2 / 3)
    assert body["completionRate"]["delta"] == pytest.approx(-1 / 3)


async def test_range_mac_dinh_la_30d(client, seeded):
    assert await _get(client, "/overview") == await _get(client, "/overview", range="30d")


async def test_range_la_enum_dong(client, seeded):
    r = await client.get(f"{BASE}/overview", params={"range": "365d"})
    assert r.status_code == 422


# ── 2. Field friction ────────────────────────────────────────────────────────


async def test_field_friction(client, seeded):
    rows = await _get(client, "/field-friction", range="7d")

    # `ho_ten` không lỗi cũng không bỏ cuộc → bị HAVING loại hẳn.
    assert len(rows) == 2

    top = rows[0]
    assert (top["procedureId"], top["fieldId"]) == (PROC_A, "so_dinh_danh")
    assert top["errors"] == 4  # 3 của S1 + 1 của S2
    assert top["abandons"] == 1
    assert top["topErrorCode"] == "cccd_length"  # 3 lần, so với cccd_format 1 lần
    assert top["avgDwellMs"] == pytest.approx(1000)

    assert rows[1]["fieldId"] == "ma_so_thue"
    assert rows[1]["errors"] == 1
    assert rows[1]["avgDwellMs"] == pytest.approx(3000)


async def test_field_friction_ton_trong_limit(client, seeded):
    assert len(await _get(client, "/field-friction", range="7d", limit=1)) == 1
    r = await client.get(f"{BASE}/field-friction", params={"limit": 0})
    assert r.status_code == 422


# ── 3. Procedure health ──────────────────────────────────────────────────────


async def test_procedure_health_va_thu_tu_friction_score(client, seeded):
    rows = await _get(client, "/procedure-health", range="7d")

    assert [r["procedureId"] for r in rows] == [PROC_A, PROC_B]

    a, b = rows
    # A: 2 phiên, 1 nộp → chưa hoàn tất 0.5*50 = 25
    #    4 lỗi / 2 phiên / 5 = 0.4 * 30 = 12
    #    1 bỏ cuộc / 2 phiên = 0.5 * 20 = 10   → 47
    assert a["sessions"] == 2
    assert a["completionRate"] == pytest.approx(0.5)
    assert a["errors"] == 4
    assert a["frictionScore"] == 47

    # B: 1 phiên, 1 nộp → 0 + (1/1/5)*30 = 6 + 0 → 6
    assert b["sessions"] == 1
    assert b["completionRate"] == pytest.approx(1.0)
    assert b["frictionScore"] == 6


# ── 4. Error breakdown ───────────────────────────────────────────────────────


async def test_error_breakdown(client, seeded):
    rows = await _get(client, "/error-breakdown", range="7d")

    assert rows[0]["errorCode"] == "cccd_length"
    assert rows[0]["count"] == 3
    assert rows[0]["share"] == pytest.approx(0.6)  # 3/5

    assert {r["errorCode"]: r["count"] for r in rows} == {
        "cccd_length": 3,
        "cccd_format": 1,
        "required_missing": 1,
    }
    assert sum(r["share"] for r in rows) == pytest.approx(1.0)


# ── 5. Daily series ──────────────────────────────────────────────────────────


async def test_daily_series_bu_ngay_trong(client, seeded):
    """Ngày không có dữ liệu vẫn phải có mặt với giá trị 0 — bỏ đi thì đường
    biểu đồ nối thẳng qua khoảng lặng và bịa ra xu hướng không có thật."""
    rows = await _get(client, "/daily-series", range="7d")

    assert len(rows) == 7
    keys = _day_keys(7)
    assert [r["day"] for r in rows] == keys  # cũ → mới, không đứt quãng

    by_day = {r["day"]: r for r in rows}
    assert by_day[keys[-2]] == {"day": keys[-2], "sessions": 1, "handoffs": 1, "errors": 3}  # -1
    assert by_day[keys[-3]] == {"day": keys[-3], "sessions": 1, "handoffs": 0, "errors": 1}  # -2
    assert by_day[keys[-4]] == {"day": keys[-4], "sessions": 1, "handoffs": 1, "errors": 1}  # -3
    for i in (0, 1, 2, 6):  # -6, -5, -4 và hôm nay: không có dòng nào
        assert by_day[keys[i]]["sessions"] == 0
        assert by_day[keys[i]]["errors"] == 0


async def test_daily_series_do_dai_theo_range(client, seeded):
    assert len(await _get(client, "/daily-series", range="30d")) == 30
    assert len(await _get(client, "/daily-series", range="90d")) == 90


# ── 6. Funnel ────────────────────────────────────────────────────────────────


async def test_funnel_dem_theo_phien_khong_theo_su_kien(client, seeded):
    """S1 có BA `validate_run`. Nếu đếm sự kiện thì bậc giữa phình lên 4 và cái
    phễu phình ra ở khúc thân — vô nghĩa. Đếm phiên thì S1 chỉ tính một lần."""
    rows = await _get(client, "/funnel", range="7d")

    assert [r["key"] for r in rows] == ["form_open", "validate_run", "form_handoff"]
    assert [r["sessions"] for r in rows] == [3, 2, 2]


# ── 7. Event mix ─────────────────────────────────────────────────────────────


async def test_event_mix_khong_gop_khi_chi_co_6_loai(client, seeded):
    rows = await _get(client, "/event-mix", range="7d")

    assert len(rows) == 6
    assert "khac" not in [r["type"] for r in rows]
    assert {r["type"]: r["count"] for r in rows} == {
        "field_error": 5,
        "validate_run": 4,
        "form_open": 3,
        "field_dwell": 2,
        "form_handoff": 2,
        "field_abandon": 1,
    }
    assert [r["type"] for r in rows[:3]] == ["field_error", "validate_run", "form_open"]


async def test_event_mix_gop_duoi_khi_co_7_loai(client, seeded):
    """30d kéo thêm `hint_open` của S4 vào → 7 loại → giữ 5, gộp đuôi."""
    rows = await _get(client, "/event-mix", range="30d")

    assert len(rows) == 6
    assert rows[-1] == {"type": "khac", "count": 2}  # field_abandon 1 + hint_open 1
    assert {r["type"] for r in rows[:5]} == {
        "field_error",
        "validate_run",
        "form_open",
        "field_dwell",
        "form_handoff",
    }


# ── 8. Field × error matrix ──────────────────────────────────────────────────


async def test_field_error_matrix(client, seeded):
    body = await _get(client, "/field-error-matrix", range="7d")

    assert [f["key"] for f in body["fields"]] == [
        f"{PROC_A}::so_dinh_danh",
        f"{PROC_B}::ma_so_thue",
    ]
    assert body["fields"][0]["total"] == 4
    assert body["fields"][0]["fieldId"] == "so_dinh_danh"
    assert body["errorCodes"][0] == "cccd_length"
    assert set(body["errorCodes"]) == {"cccd_length", "cccd_format", "required_missing"}

    cells = {(c["field"], c["errorCode"]): c["count"] for c in body["cells"]}
    assert cells == {
        (f"{PROC_A}::so_dinh_danh", "cccd_length"): 3,
        (f"{PROC_A}::so_dinh_danh", "cccd_format"): 1,
        (f"{PROC_B}::ma_so_thue", "required_missing"): 1,
    }


# ── 9. Field detail ──────────────────────────────────────────────────────────


async def test_field_detail(client, seeded):
    body = await _get(
        client, "/field-detail", procedure_id=PROC_A, field_id="so_dinh_danh", range="7d"
    )

    assert body["procedureId"] == PROC_A
    assert body["fieldId"] == "so_dinh_danh"
    assert {e["type"]: e["count"] for e in body["eventCounts"]} == {
        "field_error": 4,
        "field_dwell": 1,
        "field_abandon": 1,
    }
    assert body["errors"][0] == {"errorCode": "cccd_length", "count": 3, "share": 0.75}
    assert body["errors"][1]["share"] == pytest.approx(0.25)
    assert body["sessions"] == 2  # S1 và S2
    assert body["avgDwellMs"] == pytest.approx(1000)
    assert body["avgEditCount"] == pytest.approx(2)
    assert body["abandons"] == 1

    keys = _day_keys(7)
    assert [d["day"] for d in body["daily"]] == keys
    assert {d["day"]: d["errors"] for d in body["daily"]}[keys[-2]] == 3
    assert {d["day"]: d["errors"] for d in body["daily"]}[keys[-3]] == 1
    assert sum(d["errors"] for d in body["daily"]) == 4


async def test_field_detail_ma_khong_ton_tai_tra_ve_rong(client, seeded):
    """Không 404: "chưa có số liệu" là một câu trả lời hợp lệ của dashboard."""
    body = await _get(
        client, "/field-detail", procedure_id=PROC_A, field_id="khong_co", range="7d"
    )
    assert body["eventCounts"] == []
    assert body["errors"] == []
    assert body["sessions"] == 0
    assert body["avgDwellMs"] is None
    assert len(body["daily"]) == 7


async def test_field_detail_bat_buoc_co_tham_so(client, seeded):
    r = await client.get(f"{BASE}/field-detail", params={"procedure_id": PROC_A})
    assert r.status_code == 422


async def test_field_detail_khong_bi_dinh_ky_tu_dac_biet(client, seeded):
    """Mã thủ tục có dấu chấm, mã ô nhập là chuỗi tuỳ ý. `%` và nháy đơn phải đi
    qua bind param, không được thành một mảnh SQL."""
    body = await _get(
        client, "/field-detail", procedure_id="x' or '1'='1", field_id="%", range="7d"
    )
    assert body["sessions"] == 0


# ── Chốt cửa ─────────────────────────────────────────────────────────────────


async def test_form_health_dong_voi_khach_vang_lai(anon_client):
    r = await anon_client.get(f"{BASE}/overview")
    assert r.status_code == 401
    assert r.json()["error"]["code"] == "unauthorized"


async def test_submissions_dong_voi_khach_vang_lai(anon_client):
    r = await anon_client.get("/api/v1/submissions")
    assert r.status_code == 401


async def test_danh_sach_ho_so_khong_lo_du_lieu_cong_dan_da_khai(client):
    """`values` là những gì người dân gõ vào form. Màn hình danh sách không vẽ
    chúng, nên trả về là phát tán PII cho không."""
    created = await client.post(
        "/api/v1/submissions",
        json={
            "procedureId": PROC_A,
            "citizenName": "Nguyễn Văn A",
            "values": {"so_dinh_danh": "001199000123"},
        },
    )
    assert created.status_code == 201

    listed = await client.get("/api/v1/submissions")
    assert listed.status_code == 200
    item = listed.json()["items"][0]
    assert "values" not in item
    # So sánh TẬP KHOÁ CHÍNH XÁC, không phải `issubset`: mỗi trường thêm vào danh
    # sách phải là một quyết định có ý thức, vì đây là chỗ PII rò ra dễ nhất.
    # Ba trường ai* là SỐ ĐẾM và một cờ boolean — không mang câu chữ cảnh báo, vốn
    # hay trích lại chính giá trị người dân khai.
    assert set(item) == {
        "id",
        "procedureId",
        "citizenName",
        "status",
        "updatedAt",
        "aiErrorCount",
        "aiWarningCount",
        "aiScanned",
    }

    # Mở đúng một hồ sơ thì vẫn thấy đầy đủ.
    full = await client.get(f"/api/v1/submissions/{item['id']}")
    assert full.json()["values"] == {"so_dinh_danh": "001199000123"}
