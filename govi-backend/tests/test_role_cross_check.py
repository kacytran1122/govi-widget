from app.services.ai.role_cross_check import (
    build_extracted_from_persons,
    verify_role_assignment,
)


def test_build_extracted_from_persons_ct01():
    persons = [
        {
            "role": "nguoi_dang_ky",
            "label": "Mục 1-4",
            "ho_ten": "Nguyễn Trần Đại Dương",
            "ngay_sinh": "25/10/2005",
            "so_dinh_danh": "025205002439",
            "quan_he": "Em",
        },
        {
            "role": "chu_ho",
            "label": "Mục 7-9",
            "ho_ten": "Phạm Quỳnh Anh",
            "so_dinh_danh": "025194005818",
        },
    ]
    extracted, sources = build_extracted_from_persons(persons, "1.004194")
    assert extracted["so_dinh_danh"] == "025205002439"
    assert extracted["so_dinh_danh_chu_ho"] == "025194005818"
    assert extracted["ho_ten_chu_ho"] == "Phạm Quỳnh Anh"
    assert "chu ho" in sources["so_dinh_danh_chu_ho"].lower()


def test_verify_role_assignment_catches_applicant_cccd_as_chu_ho():
    values = {
        "so_dinh_danh": "025205002439",
        "so_dinh_danh_chu_ho": "025205002439",
    }
    persons = [
        {"role": "nguoi_dang_ky", "ho_ten": "Nguyễn Trần Đại Dương", "so_dinh_danh": "025205002439"},
        {"role": "chu_ho", "ho_ten": "Phạm Quỳnh Anh", "so_dinh_danh": "025194005818"},
    ]
    extracted = {"so_dinh_danh_chu_ho": "025205002439"}
    issues = verify_role_assignment(values, extracted, persons, "1.004194")
    assert len(issues) >= 1
    assert issues[0].field_id == "so_dinh_danh_chu_ho"
    assert issues[0].severity == "error"
