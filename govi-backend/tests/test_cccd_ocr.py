from app.services.ai.cccd_ocr import join_cccd_boxes, parse_cccd_from_fields
from app.services.ai.cross_check import field_value_plausible
from app.services.ai.document_templates import CT01_TEMPLATE


def test_join_demo_form_muc4_boxes():
    boxes = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"]
    assert join_cccd_boxes(boxes) == "123456789101112"
    assert field_value_plausible("so_dinh_danh", join_cccd_boxes(boxes))


def test_join_demo_form_muc9_boxes():
    boxes = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"]
    assert join_cccd_boxes(boxes) == "01234567891011"
    assert field_value_plausible("so_dinh_danh_chu_ho", join_cccd_boxes(boxes))


def test_map_fields_from_boxes():
    extracted, sources = CT01_TEMPLATE.map_fields(
        {
            "muc_1": "NGUYỄN VĂN B",
            "muc_4_boxes": ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"],
            "muc_9_boxes": ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"],
        }
    )
    assert extracted["so_dinh_danh"] == "123456789101112"
    assert extracted["so_dinh_danh_chu_ho"] == "01234567891011"
    assert "mục 4" in sources["so_dinh_danh"].lower()


def test_parse_cccd_prefers_boxes_over_empty_muc4():
    fields = {
        "muc_4": "",
        "muc_4_boxes": ["0", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0"],
    }
    assert parse_cccd_from_fields(fields, "muc_4") == "001234567890"
