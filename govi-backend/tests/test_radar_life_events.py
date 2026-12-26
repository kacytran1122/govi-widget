"""Tín hiệu `su_kien_doi` — mốc đời người suy từ hồ sơ.

Chỉ cài những mốc SUY ĐƯỢC CHẮC CHẮN từ dữ liệu đang có. Mốc cần dữ liệu ta
không có (vd tuổi từng người con — `PersonRef` không có ngày sinh) thì KHÔNG
đoán: xem `test_child_age_events_are_not_implemented_by_guessing`.
"""

from datetime import date, timedelta

from app.services.profile_service import fetch_profile
from app.services.radar import life_event_service as L

TODAY = date(2026, 7, 18)

FOREIGNER = "048290001234"
BUSINESS = "001088012345"
STUDENT = "079203045678"
NEAR_RETIREMENT = "046065007890"  # 61 tuổi, hộ kinh doanh vừa đăng ký


def signals_for(citizen_id: str, today: date = TODAY, **profile_updates):
    resp = fetch_profile(citizen_id)
    if profile_updates:
        resp.profile = resp.profile.model_copy(update=profile_updates)
    return L.build_life_event_signals(resp, today=today)


# ── Hiện trạng: 3 persona mẫu không kích hoạt mốc nào ────────────────────


def test_no_life_event_fires_for_the_three_original_personas():
    """Ba persona đầu không chạm mốc nào — im lặng đúng lúc cũng là yêu cầu."""
    for cid in (FOREIGNER, BUSINESS, STUDENT):
        assert L.build_life_event_signals(fetch_profile(cid), today=TODAY) == []


def test_fourth_persona_fires_both_life_events():
    """Persona thêm vào để loại tín hiệu `su_kien_doi` có thứ mà diễn: 61 tuổi
    (sắp hưu) và hộ kinh doanh đăng ký cách đây ~1 tháng (nhắc thuế ban đầu)."""
    sigs = L.build_life_event_signals(fetch_profile(NEAR_RETIREMENT), today=TODAY)
    slugs = {s.slug for s in sigs}
    assert "su_kien:sap_den_tuoi_huu" in slugs
    assert any(s.startswith("su_kien:ho_kinh_doanh_moi") for s in slugs)
    for s in sigs:
        assert s.why
        # Cả ba mốc đời người chưa có form khớp trong catalog -> không nút.
        # Xem ghi chú đầu life_event_service.py.
        assert s.procedure is None


# ── Mốc 1: đủ tuổi làm căn cước mà chưa có thẻ ───────────────────────────


def test_adult_without_id_card_is_reminded():
    sigs = signals_for(STUDENT, id_issued_date=None, id_expiry_date=None)
    assert [s.slug for s in sigs] == ["su_kien:chua_co_the_can_cuoc"]
    assert sigs[0].kind == "su_kien_doi"
    # Chưa có form cấp thẻ căn cước trong 135 form -> không hứa nút "Làm ngay".
    assert sigs[0].procedure is None


def test_child_under_14_without_id_card_is_not_reminded():
    """Dưới 14 tuổi chưa bắt buộc — nhắc là sai và gây hoang mang."""
    dob = (TODAY - timedelta(days=13 * 365)).isoformat()
    assert signals_for(STUDENT, date_of_birth=dob, id_issued_date=None) == []


def test_person_with_id_card_is_not_reminded():
    assert not any(s.slug == "su_kien:chua_co_the_can_cuoc" for s in signals_for(STUDENT))


# ── Mốc 2: hộ kinh doanh vừa đăng ký -> nhắc khai thuế ban đầu ───────────


def test_newly_registered_business_triggers_tax_filing_reminder():
    resp = fetch_profile(BUSINESS)
    resp.linked_records.businesses[0].registered_date = (TODAY - timedelta(days=10)).isoformat()
    sigs = L.build_life_event_signals(resp, today=TODAY)
    assert any(s.slug.startswith("su_kien:ho_kinh_doanh_moi") for s in sigs)


def test_business_registered_long_ago_does_not_trigger():
    """Hộ kinh doanh của persona đăng ký 08/05/2019 — quá lâu, không nhắc."""
    assert not any(s.slug.startswith("su_kien:ho_kinh_doanh_moi") for s in signals_for(BUSINESS))


def test_business_reminder_window_boundary_is_90_days():
    resp = fetch_profile(BUSINESS)
    for days, should_fire in ((90, True), (91, False)):
        resp.linked_records.businesses[0].registered_date = (
            TODAY - timedelta(days=days)
        ).isoformat()
        sigs = L.build_life_event_signals(resp, today=TODAY)
        fired = any(s.slug.startswith("su_kien:ho_kinh_doanh_moi") for s in sigs)
        assert fired is should_fire, f"{days} ngày: kỳ vọng {should_fire}"


# ── Mốc 3: sắp đến tuổi nghỉ hưu ─────────────────────────────────────────


def test_man_approaching_retirement_is_reminded():
    dob = date(TODAY.year - L.RETIREMENT_AGE["Nam"], TODAY.month, TODAY.day) + timedelta(days=200)
    sigs = signals_for(BUSINESS, date_of_birth=dob.isoformat(), gender="Nam")
    assert any(s.slug == "su_kien:sap_den_tuoi_huu" for s in sigs)


def test_woman_uses_her_own_retirement_age():
    """Tuổi hưu nam/nữ khác nhau — dùng nhầm bảng là nhắc sai cả một giới."""
    age_f = L.RETIREMENT_AGE["Nữ"]
    age_m = L.RETIREMENT_AGE["Nam"]
    assert age_f != age_m, "test này chỉ có nghĩa khi hai mốc khác nhau"
    # Người vừa đủ tuổi hưu nữ nhưng chưa tới tuổi hưu nam.
    dob = date(TODAY.year - age_f, TODAY.month, TODAY.day) + timedelta(days=100)
    assert any(
        s.slug == "su_kien:sap_den_tuoi_huu"
        for s in signals_for(STUDENT, date_of_birth=dob.isoformat(), gender="Nữ")
    )
    assert not any(
        s.slug == "su_kien:sap_den_tuoi_huu"
        for s in signals_for(STUDENT, date_of_birth=dob.isoformat(), gender="Nam")
    )


def test_far_from_retirement_is_not_reminded():
    dob = date(TODAY.year - 40, 1, 1)
    assert not any(
        s.slug == "su_kien:sap_den_tuoi_huu"
        for s in signals_for(BUSINESS, date_of_birth=dob.isoformat(), gender="Nam")
    )


def test_retirement_age_table_is_flagged_for_legal_verification():
    """Lộ trình tuổi hưu tăng dần theo Bộ luật Lao động 2019 — con số trong code
    PHẢI được đánh dấu là cần đối chiếu văn bản, không được coi là chân lý."""
    assert L.RETIREMENT_AGE_NEEDS_VERIFICATION is True


# ── Điều cố ý KHÔNG cài ──────────────────────────────────────────────────


def test_child_age_events_are_not_implemented_by_guessing():
    """`PersonRef` không có ngày sinh. Suy tuổi con từ số định danh là PHỎNG ĐOÁN
    -> cấm. Mốc 'con vào lớp 1' chờ nguồn dữ liệu thật.
    Xem docs/policy-radar-spec.md §11."""
    resp = fetch_profile(BUSINESS)
    assert resp.profile.children, "persona này phải có con để test có nghĩa"
    sigs = L.build_life_event_signals(resp, today=TODAY)
    assert not any("con" in s.slug for s in sigs)


# ── Phòng thủ ────────────────────────────────────────────────────────────


def test_missing_gender_or_dob_does_not_crash():
    assert signals_for(STUDENT, gender="", date_of_birth="") == []


def test_deceased_person_gets_no_life_event_signals():
    """Không bao giờ nhắc thủ tục cho người đã mất — lỗi này không được phép xảy ra."""
    assert signals_for(STUDENT, date_of_death="2026-01-01", id_issued_date=None) == []
