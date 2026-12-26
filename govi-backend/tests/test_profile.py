"""Test API hồ sơ mock (mô phỏng CSDL quốc gia về dân cư)."""

_URL = "/api/v1/profile"


async def test_default_profile_is_foreigner(client):
    r = await client.get(_URL)
    assert r.status_code == 200
    body = r.json()
    assert "dân cư" in body["source"]
    assert body["profile"]["nationality"] == "Hoa Kỳ"
    # search_profile suy ra đúng: nước ngoài, người lớn
    sp = body["searchProfile"]
    assert sp["isForeigner"] is True
    assert sp["ageGroup"] == "adult"


async def test_business_persona_by_citizen_id(client):
    r = await client.get(_URL, params={"citizen_id": "001088012345"})
    body = r.json()
    assert body["profile"]["fullName"] == "Trần Văn Nam"
    assert body["searchProfile"]["isForeigner"] is False
    assert body["searchProfile"]["hasBusiness"] is True
    assert body["searchProfile"]["province"] == "Thành phố Hà Nội"


async def test_unknown_id_falls_back_to_default(client):
    r = await client.get(_URL, params={"citizen_id": "000000000000"})
    assert r.status_code == 200
    assert r.json()["profile"]["nationality"] == "Hoa Kỳ"  # persona mặc định


async def test_linked_records_match_persona_context(client):
    """Tra chéo CSDL chuyên ngành phải hợp hoàn cảnh từng persona."""
    # Người nước ngoài: có hồ sơ xuất nhập cảnh, không sở hữu đất.
    nn = (await client.get(_URL)).json()["linkedRecords"]
    assert nn["immigration"]["passportCountry"] == "Hoa Kỳ"
    assert nn["landRecords"] == []
    assert nn["businesses"] == []

    # Chủ hộ kinh doanh: có hộ kinh doanh + sổ đỏ + GPLX, không có XNC.
    kd = (await client.get(_URL, params={"citizen_id": "001088012345"})).json()["linkedRecords"]
    assert kd["immigration"] is None
    assert kd["businesses"][0]["businessType"] == "Hộ kinh doanh"
    assert kd["landRecords"][0]["landType"] == "Đất ở đô thị"
    assert kd["driverLicense"]["classes"] == ["B2"]

    # Sinh viên: chỉ BHYT diện HSSV, chưa có mã số thuế.
    sv = (await client.get(_URL, params={"citizen_id": "079203045678"})).json()["linkedRecords"]
    assert sv["tax"] is None
    assert "sinh viên" in sv["socialInsurance"]["status"]


async def test_no_biometric_data_exposed(client):
    """Cố ý KHÔNG trả dữ liệu sinh trắc/ảnh — kiểm để không vô tình thêm sau này."""
    body = (await client.get(_URL)).json()
    blob = str(body).lower()
    for banned in ("photo", "portrait", "fingerprint", "iris", "van_tay", "anh_chan_dung"):
        assert banned not in blob


def test_fetch_profile_returns_independent_copies():
    """`_PROFILES`/`_LINKED` là trạng thái dùng chung ở mức module. Nếu trả thẳng
    object gốc thì một lời gọi sửa dữ liệu sẽ làm hỏng mọi lời gọi sau — hỏng
    trong im lặng. Test này khoá bất biến đó lại."""
    from app.services.profile_service import fetch_profile

    a = fetch_profile("048290001234")
    a.profile.id_expiry_date = "1999-01-01"
    a.linked_records.immigration.visa_expiry = "1999-01-01"

    b = fetch_profile("048290001234")
    assert b.profile.id_expiry_date == "2026-09-10"
    assert b.linked_records.immigration.visa_expiry == "2026-09-10"


async def test_profile_feeds_smart_search_shape(client):
    """`searchProfile` phải cắm thẳng vào /ai/smart-search được (đúng shape).

    Lưu ý: cá nhân hoá theo hồ sơ CHƯA bật — engine nhận hồ sơ nhưng chưa dùng
    để xếp hạng, vì nguồn hồ sơ hiện là dữ liệu mô phỏng VNeID. Test này khoá
    phần hợp đồng đã có thật (shape đi lọt, không vỡ), không khoá phần chưa làm.
    """
    prof = (await client.get(_URL)).json()["searchProfile"]
    r = await client.post(
        "/api/v1/ai/smart-search", json={"keyword": "khai sinh", "profile": prof}
    )
    assert r.status_code == 200
    body = r.json()
    assert body["profileApplied"] is False
    assert body["results"][0]["procedureId"] == "1.001193"
