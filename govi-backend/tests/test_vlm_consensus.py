from app.services.ai.vlm_consensus import merge_structured_vlm_results, merge_vlm_meta


def test_merge_fields_similar_and_fill_missing():
    primary = {
        "fields": {
            "muc_1": "Nguyễn Văn A",
            "muc_4": "025205002439",
        },
        "meta": {"chu_ky_nguoi_khai": False},
    }
    secondary = {
        "fields": {
            "muc_1": "Nguyễn Văn A",
            "muc_5": "0862712205",
            "muc_4": "025205002439",
        },
        "meta": {"chu_ky_nguoi_khai": False, "ngay_sinh_khong_nhat_quan": True},
    }

    def norm(slot: str, val):
        return str(val or "").strip()

    merged = merge_structured_vlm_results(
        primary,
        secondary,
        slot_keys=["muc_1", "muc_4", "muc_5"],
        normalize=norm,
        slot_to_field={
            "muc_1": "ho_ten",
            "muc_4": "so_dinh_danh",
            "muc_5": "so_dien_thoai",
        },
    )

    assert merged["fields"]["muc_1"] == "Nguyễn Văn A"
    assert merged["fields"]["muc_4"] == "025205002439"
    assert merged["fields"]["muc_5"] == "0862712205"
    assert merged["meta"]["chu_ky_nguoi_khai"] is False
    assert merged["meta"]["ngay_sinh_khong_nhat_quan"] is True


def test_merge_fields_conflict_prefers_primary():
    primary = {"fields": {"muc_2": "25/11/2005"}}
    secondary = {"fields": {"muc_2": "25/10/2005"}}

    def norm(slot: str, val):
        from app.services.ai.document_templates import _normalize_slot_value

        return _normalize_slot_value(slot, val)

    merged = merge_structured_vlm_results(
        primary,
        secondary,
        slot_keys=["muc_2"],
        normalize=norm,
        slot_to_field={"muc_2": "ngay_sinh"},
    )
    assert merged["fields"]["muc_2"] == "25/11/2005"


def test_merge_meta_present_requires_both_true():
    assert merge_vlm_meta({"chu_ky_nguoi_khai": True}, {"chu_ky_nguoi_khai": False})[
        "chu_ky_nguoi_khai"
    ] is False
    assert merge_vlm_meta({"chu_ky_nguoi_khai": True}, {"chu_ky_nguoi_khai": True})[
        "chu_ky_nguoi_khai"
    ] is True
