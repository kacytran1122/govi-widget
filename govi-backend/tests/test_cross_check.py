from app.services.ai.cross_check import (
    build_extracted_verdict,
    cross_check_extracted,
    field_value_plausible,
    normalize_extracted_keys,
    values_equal,
)


def test_normalize_extracted_label_keys():
    values = {"ho_ten": "A", "ngay_sinh": "1990-03-15"}
    raw = {"Họ, chữ đệm và tên": "Nguyễn Văn B", "Ngày sinh": "15/03/1990"}
    out = normalize_extracted_keys(raw, values)
    assert out["ho_ten"] == "Nguyễn Văn B"
    assert out["ngay_sinh"] == "15/03/1990"


def test_values_equal_date_formats():
    assert values_equal("ngay_sinh", "1990-03-15", "15/03/1990")
    assert not values_equal("ngay_sinh", "1990-03-15", "16/03/1990")


def test_values_equal_cccd():
    assert values_equal("so_dinh_danh", "001 234 567 890", "001234567890")
    assert not values_equal("so_dinh_danh", "001234567890", "001234567891")


def test_values_equal_thoi_han_bare_month():
    assert values_equal("thoi_han_tam_tru", "06 tháng", "6")
    assert values_equal("thoi_han_tam_tru", "12 tháng", "12 tháng")
    assert not values_equal("thoi_han_tam_tru", "06 tháng", "8")


def test_field_value_plausible_rejects_garbage():
    assert not field_value_plausible("gioi_tinh", "5")
    assert field_value_plausible("gioi_tinh", "Nam")
    assert not field_value_plausible("so_dien_thoai", "Em")
    assert field_value_plausible("so_dien_thoai", "0987419322")
    assert not field_value_plausible("email", "025205002439")
    assert field_value_plausible("email", "a@b.com")
    assert not field_value_plausible("quan_he_chu_ho", "8")
    assert field_value_plausible("so_dinh_danh", "123456789101112")
    assert not field_value_plausible("so_dinh_danh", "12345")


def test_build_extracted_verdict():
    values = {"ho_ten": "Nguyễn Văn A", "gioi_tinh": "Nữ"}
    extracted = {"ho_ten": "Nguyễn Văn B", "gioi_tinh": "Nam"}
    verdict = build_extracted_verdict(values, extracted)
    assert verdict["ho_ten"] == "mismatch"
    assert verdict["gioi_tinh"] == "mismatch"


def test_build_extracted_verdict_doc_only_when_form_empty():
    values = {"email": ""}
    extracted = {"email": "user@example.com"}
    sources = {"email": "CT01 mục 6 — Email"}
    verdict = build_extracted_verdict(values, extracted, sources)
    assert verdict["email"] == "doc_only"


def test_phone_not_match_without_muc5_source():
    values = {"so_dien_thoai": "0987419322"}
    extracted = {"so_dien_thoai": "0987419322"}
    sources = {"so_dien_thoai": "Người đăng ký — mục I — SĐT"}
    verdict = build_extracted_verdict(values, extracted, sources)
    assert verdict["so_dien_thoai"] == "uncertain"


def test_phone_match_with_muc5_source():
    values = {"so_dien_thoai": "0912345678"}
    extracted = {"so_dien_thoai": "0912345678"}
    sources = {"so_dien_thoai": "CT01 mục 5 — Số điện thoại"}
    verdict = build_extracted_verdict(values, extracted, sources)
    assert verdict["so_dien_thoai"] == "match"


def test_build_extracted_verdict_uncertain_for_bad_ocr():
    values = {"gioi_tinh": "Nữ"}
    verdict = build_extracted_verdict(values, {"gioi_tinh": "5"})
    assert verdict == {}


def test_cross_check_no_mismatch_issues():
    values = {"ho_ten": "Nguyễn Văn A", "so_dinh_danh": "001234567890"}
    raw = {"ho_ten": "Nguyễn Văn B", "so_dinh_danh": "001234567890"}
    issues, extracted = cross_check_extracted(values, raw, "file_ct01")
    assert extracted["ho_ten"] == "Nguyễn Văn B"
    assert len(issues) == 0


def test_cross_check_skips_empty_form_fields():
    values = {"ho_ten": "", "ngay_sinh": "1990-01-01"}
    raw = {"ho_ten": "X", "ngay_sinh": "01/01/1990"}
    issues, _ = cross_check_extracted(values, raw, "file_ct01")
    assert len(issues) == 0
