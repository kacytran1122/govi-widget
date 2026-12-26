from app.services.ai.document_templates import (
    CT01_TEMPLATE,
    _normalize_slot_value,
    find_template,
    persons_from_template_extract,
)
from app.services.ai.ocr_service import ReceivedFile


def _doc(field_id: str, name: str = "x.pdf") -> ReceivedFile:
    return ReceivedFile(field_id=field_id, name=name, content_type="application/pdf", size=1, data=b"x")


def test_find_ct01_template():
    tpl = find_template("1.004194", _doc("file_ct01", "CT01.pdf"))
    assert tpl is not None
    assert tpl.id == "ct01"


def test_no_template_for_other_procedure():
    tpl = find_template("2.001646", _doc("file_don_de_nghi", "don.pdf"))
    assert tpl is None


def test_ct01_map_fields():
    extracted, sources = CT01_TEMPLATE.map_fields(
        {
            "muc_4": "025205002439",
            "muc_9": "025194005818",
            "muc_7": "Phạm Quỳnh Anh",
        }
    )
    assert extracted["so_dinh_danh"] == "025205002439"
    assert extracted["so_dinh_danh_chu_ho"] == "025194005818"
    assert "mục 9" in sources["so_dinh_danh_chu_ho"].lower()


def test_normalize_slot_value_cccd_and_date():
    assert _normalize_slot_value("muc_4", "0 2 5 2 0 5 0 0 2 4 3 9") == "025205002439"
    assert _normalize_slot_value("muc_2", "25/11/2005") == "25/11/2005"
    assert _normalize_slot_value("muc_3", "nam") == "Nam"


def test_persons_from_ct01_extract():
    extracted = {
        "ho_ten": "Nguyễn Trần Đại Dương",
        "ngay_sinh": "25/11/2005",
        "so_dinh_danh": "025205002439",
        "ho_ten_chu_ho": "Phạm Quỳnh Anh",
        "so_dinh_danh_chu_ho": "025194005818",
    }
    persons = persons_from_template_extract("ct01", extracted)
    assert len(persons) == 2
    assert persons[0]["role"] == "nguoi_dang_ky"
    assert persons[1]["role"] == "chu_ho"
