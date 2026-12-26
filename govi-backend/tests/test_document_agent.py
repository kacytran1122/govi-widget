from app.services.ai.document_agent import (
    UPLOAD_HINTS,
    _enrich_from_persons,
    _issues_missing_and_mismatch,
    _merge_plans,
    _plan_to_extracted,
    _baseline_plan,
)
from app.services.ai.ocr_service import ReceivedFile

def _doc(field_id: str, name: str = "CT01.pdf") -> ReceivedFile:
    return ReceivedFile(field_id=field_id, name=name, content_type="application/pdf", size=1, data=b"x")


def test_upload_hints_cover_common_files():
    assert "file_ct01" in UPLOAD_HINTS
    assert "file_don_de_nghi" in UPLOAD_HINTS


def test_merge_plans_includes_ngay_sinh_gioi_tinh():
    values = {
        "ho_ten": "A",
        "ngay_sinh": "2005-10-25",
        "gioi_tinh": "Nam",
        "so_dinh_danh": "025205002439",
    }
    baseline = _baseline_plan("1.004194", _doc("file_ct01"), values)
    plan = _merge_plans({"fieldMapping": [], "extractSlots": {}}, baseline, values)
    mapped = {m["fieldId"] for m in plan["fieldMapping"]}
    assert "ngay_sinh" in mapped
    assert "gioi_tinh" in mapped
    assert "muc_2" in plan["extractSlots"]


def test_enrich_from_persons_fills_ngay_sinh_gioi_tinh():
    persons = [
        {
            "role": "nguoi_dang_ky",
            "ho_ten": "Nguyễn Trần Đại Dương",
            "ngay_sinh": "25/10/2005",
            "gioi_tinh": "Nam",
            "so_dinh_danh": "025205002439",
        }
    ]
    extracted, sources = _enrich_from_persons({"so_dinh_danh": "025205002439"}, {}, persons)
    assert extracted["ngay_sinh"] == "25/10/2005"
    assert extracted["gioi_tinh"] == "Nam"
    assert "ngay_sinh" in sources


def test_issues_when_ngay_sinh_mismatch():
    values = {"ngay_sinh": "2005-10-25", "gioi_tinh": "Nam"}
    extracted = {"ngay_sinh": "26/10/2005", "gioi_tinh": "Nam"}
    plan = {
        "fieldMapping": [
            {"fieldId": "ngay_sinh", "extractSlot": "muc_2"},
            {"fieldId": "gioi_tinh", "extractSlot": "muc_3"},
        ]
    }
    issues = _issues_missing_and_mismatch(values, extracted, plan)
    assert not any(i.field_id == "ngay_sinh" and i.severity == "error" for i in issues)
    assert not any(i.field_id == "gioi_tinh" for i in issues)


def test_issues_when_ngay_sinh_missing_from_ocr():
    values = {"ngay_sinh": "2005-10-25"}
    plan = {"fieldMapping": [{"fieldId": "ngay_sinh", "extractSlot": "muc_2"}]}
    issues = _issues_missing_and_mismatch(values, {}, plan)
    assert any(i.field_id == "ngay_sinh" and i.severity == "warning" for i in issues)


def test_plan_to_extracted_rejects_garbage_gioi_tinh():
    plan = {
        "documentType": "CT01",
        "fieldMapping": [
            {"fieldId": "gioi_tinh", "extractSlot": "muc_3", "source": "CT01 mục 3"},
            {"fieldId": "so_dien_thoai", "extractSlot": "muc_5", "source": "CT01 mục 5"},
        ],
    }
    raw = {"muc_3": "5", "muc_5": "Em", "muc_4": "025205002439"}
    values = {"gioi_tinh": "Nữ", "so_dien_thoai": "0987419322", "so_dinh_danh": "132123812739"}
    extracted, _ = _plan_to_extracted(plan, raw, values)
    assert "gioi_tinh" not in extracted
    assert "so_dien_thoai" not in extracted


def test_plan_to_extracted_maps_ct01_slots():
    plan = {
        "documentType": "CT01",
        "fieldMapping": [
            {"fieldId": "ngay_sinh", "extractSlot": "muc_2", "source": "CT01 mục 2"},
            {"fieldId": "gioi_tinh", "extractSlot": "muc_3", "source": "CT01 mục 3"},
        ],
    }
    raw = {"muc_2": "25/10/2005", "muc_3_gioi_tinh": "Nam"}
    values = {"ngay_sinh": "2005-10-25", "gioi_tinh": "Nam"}
    extracted, sources = _plan_to_extracted(plan, raw, values)
    assert extracted["ngay_sinh"] == "25/10/2005"
    assert extracted["gioi_tinh"] == "Nam"
    assert "mục 2" in sources["ngay_sinh"]
