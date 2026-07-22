"""Tín hiệu `han_giay_to` — quét ngày hết hạn thẳng từ hồ sơ.

Loại tín hiệu này KHÔNG cần soạn chính sách nào: có dữ liệu là có thẻ. Cũng là
loại duy nhất vô hiệu hoá cache TẤT ĐỊNH được (biết trước ngày đổi bậc).
"""

from datetime import date

import pytest

from app.services.profile_service import fetch_profile
from app.services.radar import expiry_service as E

TODAY = date(2026, 7, 18)

FOREIGNER = "048290001234"
BUSINESS = "001088012345"
STUDENT = "079203045678"


def signals_for(citizen_id: str, today: date = TODAY):
    return E.build_expiry_signals(fetch_profile(citizen_id), today=today)


# ── Phân bậc khẩn cấp ────────────────────────────────────────────────────


@pytest.mark.parametrize(
    "days_left,expected",
    [
        (-1, "qua_han"),
        (-400, "qua_han"),
        (0, "gap"),  # đúng ngày hết hạn vẫn còn cứu được
        (7, "gap"),
        (8, "khan"),
        (30, "khan"),
        (31, "som"),
        (90, "som"),
        (91, None),  # ngoài 90 ngày: chưa nhắc, tránh làm phiền
        (5000, None),
    ],
)
def test_urgency_bands(days_left, expected):
    assert E.urgency_for(days_left) == expected


@pytest.mark.parametrize(
    "expiry,days_left,expected",
    [
        # Còn 54 ngày (bậc "som") -> đổi sang "khan" khi còn 30 ngày.
        (date(2026, 9, 10), 54, date(2026, 8, 11)),
        # Còn 30 ngày (bậc "khan") -> đổi sang "gap" khi còn 7 ngày.
        (date(2026, 9, 10), 30, date(2026, 9, 3)),
        # Bậc "gap" -> đổi sang "qua_han" vào ngày sau ngày hết hạn.
        (date(2026, 9, 10), 3, date(2026, 9, 11)),
        # Đã quá hạn thì không còn mốc nào nữa.
        (date(2026, 9, 10), -5, None),
    ],
)
def test_next_transition_is_exact(expiry, days_left, expected):
    """Đây là thứ cho phép cache tới ĐÚNG ngày trạng thái đổi — không đoán TTL."""
    assert E.next_transition_on(expiry, days_left) == expected


# ── Persona 1: người nước ngoài, 3 giấy tờ cùng hết hạn 10/09/2026 ───────


def test_foreigner_gets_three_expiry_signals():
    sigs = signals_for(FOREIGNER)
    slugs = {s.slug for s in sigs}
    assert slugs == {
        "han:the_can_cuoc:2026-09-10",
        "han:thi_thuc:2026-09-10",
        "han:the_tam_tru:2026-09-10",
    }
    for s in sigs:
        assert s.kind == "han_giay_to"
        assert s.days_left == 54
        assert s.urgency == "som"
        assert s.deadline == date(2026, 9, 10)
        assert s.next_transition_on == date(2026, 8, 11)


def test_foreigner_signals_carry_reason_and_procedure():
    sig = next(s for s in signals_for(FOREIGNER) if s.slug.startswith("han:the_tam_tru"))
    assert sig.why  # phải nói được vì sao
    assert "10/09/2026" in " ".join(sig.why)
    # Thẻ tạm trú là luật DUY NHẤT đã đối chiếu được mã, nên là luật duy nhất
    # có nút. Nút mang MÃ chứ không mang URL: extension ghép đường dẫn theo
    # giao diện cổng người dân đang mở (xem docstring LinkedProcedure).
    assert sig.procedure is not None
    assert sig.procedure.ma_thu_tuc == "1.002755"
    assert sig.procedure.url is None


def test_rules_without_a_verified_code_have_no_procedure():
    """Trước đây mọi thẻ đều có nút trỏ `https://dichvucong.gov.vn` trần — đúng
    tên miền nhưng là trang chủ, bấm vào rồi tự đi tìm. Nay luật chưa đối chiếu
    được mã thì KHÔNG có nút: thà thiếu nút còn hơn nút không giữ lời."""
    for sig in signals_for(FOREIGNER):
        if sig.slug.startswith("han:the_tam_tru"):
            continue
        assert sig.procedure is None, f"{sig.slug} không nên có nút khi chưa có mã"


def test_passport_far_from_expiry_produces_no_signal():
    """Hộ chiếu hết hạn 30/04/2029 — ngoài 90 ngày, không được nhắc."""
    assert not any(s.slug.startswith("han:ho_chieu") for s in signals_for(FOREIGNER))


def test_health_insurance_not_yet_in_window_for_foreigner():
    """BHYT hết 31/12/2026 = còn 166 ngày -> chưa nhắc."""
    assert not any(s.slug.startswith("han:bhyt") for s in signals_for(FOREIGNER))


# ── Persona 2 & 3 ────────────────────────────────────────────────────────


def test_business_owner_has_no_expiry_signal_at_all():
    """Căn cước 2038, GPLX 2028, BHYT 166 ngày — không có gì để nhắc.
    Im lặng đúng lúc cũng quan trọng như nhắc đúng lúc."""
    assert signals_for(BUSINESS) == []


def test_student_gets_only_health_insurance_signal():
    sigs = signals_for(STUDENT)
    assert [s.slug for s in sigs] == ["han:bhyt:2026-09-30"]
    assert sigs[0].days_left == 74
    assert sigs[0].urgency == "som"


def test_licence_without_expiry_date_is_skipped():
    """GPLX hạng A1 không thời hạn (`expiryDate = None`) -> không sinh tín hiệu."""
    assert not any(s.slug.startswith("han:gplx") for s in signals_for(STUDENT))


# ── Ngưỡng & thứ tự ──────────────────────────────────────────────────────


def test_signal_appears_exactly_at_90_days_not_91():
    """Biên dưới của cửa sổ nhắc — lệch một ngày là nhắc sai hàng loạt."""
    at_91 = signals_for(FOREIGNER, today=date(2026, 6, 11))  # còn 91 ngày
    at_90 = signals_for(FOREIGNER, today=date(2026, 6, 12))  # còn 90 ngày
    assert at_91 == []
    assert len(at_90) == 3


def test_expired_documents_produce_qua_han_signals():
    sigs = signals_for(FOREIGNER, today=date(2026, 10, 1))  # quá hạn 21 ngày
    assert sigs
    for s in sigs:
        assert s.urgency == "qua_han"
        assert s.days_left == -21
        assert s.next_transition_on is None
    # Quá hạn phải nêu hệ quả, không chỉ báo ngày.
    assert any(s.detail for s in sigs)


def test_signals_sorted_by_urgency_soonest_first():
    """Trên cùng phải là thứ gấp nhất — người dân chỉ đọc thẻ đầu tiên."""
    sigs = signals_for(FOREIGNER, today=date(2026, 9, 8))  # 3 giấy tờ còn 2 ngày
    days = [s.days_left for s in sigs]
    assert days == sorted(days)


def test_ordering_puts_overdue_before_upcoming():
    resp = fetch_profile(FOREIGNER)
    # Đẩy BHYT vào diện quá hạn, giữ 3 giấy tờ kia còn 54 ngày.
    resp.linked_records.social_insurance.health_insurance_valid_until = "2026-07-01"
    sigs = E.build_expiry_signals(resp, today=TODAY)
    assert sigs[0].urgency == "qua_han"
    assert sigs[0].days_left == -17


# ── Phòng thủ dữ liệu bẩn ────────────────────────────────────────────────


def test_unparsable_date_is_skipped_silently():
    resp = fetch_profile(FOREIGNER)
    resp.profile.id_expiry_date = "khong-phai-ngay"
    sigs = E.build_expiry_signals(resp, today=TODAY)
    assert not any(s.slug.startswith("han:the_can_cuoc") for s in sigs)
    assert len(sigs) == 2  # hai giấy tờ còn lại vẫn nhắc bình thường


def test_missing_linked_records_does_not_crash():
    resp = fetch_profile(STUDENT)
    resp.linked_records.social_insurance = None
    resp.linked_records.driver_license = None
    resp.linked_records.immigration = None
    assert E.build_expiry_signals(resp, today=TODAY) == []
