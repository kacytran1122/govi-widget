"""Từ vựng thuộc tính — ánh xạ hồ sơ công dân sang tập thuộc tính ĐÓNG.

Hai nhóm test:
1. Ánh xạ đúng dữ liệu 3 persona mẫu (đây là dữ liệu sẽ lên sân khấu demo).
2. Chốt chặn an toàn: thuộc tính nhạy cảm bị khoá, thuộc tính cấm không tồn tại.

MỌI test tiêm `today` cố định — không có test nào phụ thuộc ngày chạy máy.
"""

from datetime import date

import pytest

from app.services.profile_service import fetch_profile
from app.services.radar import vocabulary as V

TODAY = date(2026, 7, 18)

FOREIGNER = "048290001234"  # Michael John Carter
BUSINESS = "001088012345"  # Trần Văn Nam
STUDENT = "079203045678"  # Nguyễn Minh Anh


def attrs_for(citizen_id: str) -> dict:
    return V.build_attributes(fetch_profile(citizen_id), today=TODAY)


# ── Persona 1: người nước ngoài, tạm trú ─────────────────────────────────


def test_foreigner_core_attributes():
    a = attrs_for(FOREIGNER)
    assert a["person.age"] == 36  # sinh 14/05/1990
    assert a["person.gender"] == "Nam"
    assert a["person.nationality"] == "Hoa Kỳ"
    assert a["person.is_foreigner"] is True
    assert a["person.marital_status"] == "Đã kết hôn"
    assert a["person.is_alive"] is True
    assert a["residence.province"] == "Thành phố Hồ Chí Minh"
    assert a["residence.status"] == "Tạm trú"
    assert a["residence.is_head_of_household"] is False  # quan hệ với chủ hộ = "Chồng"


def test_foreigner_expiry_attributes():
    a = attrs_for(FOREIGNER)
    # Thẻ căn cước, visa, thẻ tạm trú đều hết hạn 10/09/2026 -> còn 54 ngày.
    assert a["id.days_to_expiry"] == 54
    assert a["immi.visa_days_to_expiry"] == 54
    assert a["immi.residence_card_days_to_expiry"] == 54
    assert a["immi.visa_type"] == "LD (lao động)"
    assert a["si.health_days_to_expiry"] == 166  # BHYT hết 31/12/2026


def test_foreigner_has_no_business_land_or_license():
    a = attrs_for(FOREIGNER)
    assert a["business.count"] == 0
    assert a["land.parcel_count"] == 0
    # driverLicense = None -> thuộc tính GPLX phải VẮNG HẲN (unknown), không phải 0.
    assert "license.classes" not in a
    assert "license.days_to_expiry" not in a


# ── Persona 2: chủ hộ kinh doanh ─────────────────────────────────────────


def test_business_owner_attributes():
    a = attrs_for(BUSINESS)
    assert a["person.age"] == 38  # sinh 22/03/1988
    assert a["person.is_foreigner"] is False
    assert a["residence.province"] == "Thành phố Hà Nội"
    assert a["residence.status"] == "Thường trú"
    assert a["residence.is_head_of_household"] is True
    assert a["household.size"] == 3  # bản thân + vợ + con
    assert a["household.child_count"] == 1


def test_business_owner_business_and_land():
    a = attrs_for(BUSINESS)
    assert a["business.count"] == 1
    assert a["business.types"] == ["Hộ kinh doanh"]
    assert a["business.has_active"] is True
    assert a["business.max_years_active"] == 7  # đăng ký 08/05/2019
    assert a["land.parcel_count"] == 1
    assert a["land.total_area_m2"] == pytest.approx(62.5)
    assert a["land.types"] == ["Đất ở đô thị"]
    assert a["license.classes"] == ["B2"]
    assert a["license.days_to_expiry"] == 725  # hết hạn 12/07/2028


# ── Persona 3: sinh viên ─────────────────────────────────────────────────


def test_student_attributes():
    a = attrs_for(STUDENT)
    assert a["person.age"] == 22  # sinh 02/11/2003, chưa tới sinh nhật
    assert a["residence.status"] == "Tạm trú"
    assert a["residence.is_head_of_household"] is False
    assert a["si.health_days_to_expiry"] == 74  # BHYT hết 30/09/2026


def test_student_missing_branches_are_absent_not_none():
    """`tax = None` nghĩa là KHÔNG CÓ DỮ LIỆU -> khoá phải vắng để predicate ra
    `unknown`, chứ không được có mặt với giá trị None."""
    a = attrs_for(STUDENT)
    assert "tax.status" not in a
    assert "tax.has_code" not in a
    # GPLX hạng A1 không thời hạn -> có classes nhưng KHÔNG có ngày hết hạn.
    assert a["license.classes"] == ["A1"]
    assert "license.days_to_expiry" not in a


# ── Bất biến của từ vựng ─────────────────────────────────────────────────


def test_every_built_attribute_is_declared_in_vocabulary():
    """Không được sinh ra khoá ngoài từ vựng — bắt lỗi ngay khi dev thêm ẩu."""
    for cid in (FOREIGNER, BUSINESS, STUDENT):
        for name in attrs_for(cid):
            assert name in V.ATTRIBUTES, f"{name} chưa khai trong ATTRIBUTES"


def test_no_attribute_ever_holds_none():
    """Bất biến nền: vắng mặt = unknown. None không bao giờ được xuất hiện."""
    for cid in (FOREIGNER, BUSINESS, STUDENT):
        for name, value in attrs_for(cid).items():
            assert value is not None, f"{name} = None — phải bỏ khoá thay vì gán None"


def test_no_identifying_data_leaks_into_attributes():
    """CHỐT CHẶN: thuộc tính chỉ để SÀNG LỌC, không được mang định danh.
    Xem docs/policy-radar-spec.md §0.5."""
    banned_substrings = ("name", "personal_id", "phone", "email", "address", "number")
    for name in V.ATTRIBUTES:
        assert not any(b in name for b in banned_substrings), f"{name} nghi mang định danh"

    for cid in (FOREIGNER, BUSINESS, STUDENT):
        resp = fetch_profile(cid)
        blob = str(attrs_for(cid))
        assert resp.profile.full_name not in blob
        assert resp.profile.personal_id not in blob
        if resp.profile.phone:
            assert resp.profile.phone not in blob
        if resp.profile.email:
            assert resp.profile.email not in blob


def test_forbidden_attributes_do_not_exist_at_all():
    """Nhóm máu + sinh trắc: không có trong từ vựng thì không ai dùng được."""
    for forbidden in ("person.blood_type", "person.biometric", "person.photo"):
        assert forbidden not in V.ATTRIBUTES


def test_sensitive_attributes_are_locked():
    assert V.ATTRIBUTES["person.ethnicity"].sensitivity is V.Sensitivity.LOCKED
    assert V.ATTRIBUTES["person.religion"].sensitivity is V.Sensitivity.LOCKED


def test_attributes_outside_luat_can_cuoc_carry_a_source_caveat():
    """Nghề nghiệp/học vấn đã bị bỏ khỏi Điều 9 Luật Căn cước 2023 — phải có ghi
    chú nguồn để thẻ nói rõ với người dân."""
    for name in ("occupation.raw", "education.level"):
        assert V.ATTRIBUTES[name].note, f"{name} thiếu ghi chú nguồn"


def test_every_attribute_has_vietnamese_label_for_portal_builder():
    """PredicateBuilder ở portal render theo `label` — thiếu là cán bộ thấy khoá kỹ thuật."""
    for name, spec in V.ATTRIBUTES.items():
        assert spec.label.strip(), f"{name} thiếu label tiếng Việt"


# ── Số học ngày tháng: các bẫy kinh điển ─────────────────────────────────


@pytest.mark.parametrize(
    "dob,today,expected",
    [
        ("1990-05-14", date(2026, 5, 13), 35),  # trước sinh nhật 1 ngày
        ("1990-05-14", date(2026, 5, 14), 36),  # đúng sinh nhật
        ("1990-05-14", date(2026, 5, 15), 36),
        ("2004-02-29", date(2026, 2, 28), 21),  # sinh 29/02, năm không nhuận
        ("2004-02-29", date(2026, 3, 1), 22),
    ],
)
def test_age_boundaries(dob, today, expected):
    assert V.years_between(date.fromisoformat(dob), today) == expected


def test_bad_date_string_is_treated_as_missing_not_crash():
    assert V.parse_date("khong-phai-ngay") is None
    assert V.parse_date("") is None
    assert V.parse_date(None) is None
    assert V.parse_date("2026-13-45") is None
