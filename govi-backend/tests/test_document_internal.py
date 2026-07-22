from app.services.ai.document_templates import _ct01_internal_issues


def test_ct01_internal_missing_signature():
    fields = {f"muc_{i}": f"v{i}" for i in range(1, 10)}
    fields["muc_6"] = "a@b.com"
    meta = {"chu_ky_nguoi_khai": False, "ngay_ky_nguoi_khai": True}
    issues = _ct01_internal_issues(fields, meta, "file_ct01")
    assert any("chữ ký" in i.message.lower() for i in issues)
    assert all(i.field_id == "file_ct01" for i in issues)


def test_ct01_internal_empty_meta_flags_missing_signature_and_date():
    fields = {f"muc_{i}": f"v{i}" for i in range(1, 10)}
    issues = _ct01_internal_issues(fields, {}, "file_ct01")
    assert any("chữ ký" in i.message.lower() for i in issues)
    assert any("ngày" in i.message.lower() for i in issues)
    assert any(i.severity == "error" for i in issues)


def test_ct01_internal_empty_muc():
    fields = {"muc_1": "Nguyễn Văn A", "muc_4": "025205002439"}
    issues = _ct01_internal_issues(fields, {}, "file_ct01")
    assert any("mục 2" in i.message or "Ngày sinh" in i.message for i in issues)
    assert any(i.severity == "error" for i in issues)
