"""Test smart search — lõi truy hồi thật (BM25 + cổng từ chối cross-encoder).

Phạm vi engine là 25 dịch vụ công thiết yếu của Đề án 06. Test ở đây khoá hai
nhóm bất biến, theo đúng thứ tự ưu tiên của sản phẩm:

  1. TÌM ĐÚNG   — gõ tiếng Việt đời thường, có dấu hay không, vẫn ra đúng thủ tục.
  2. TỪ CHỐI ĐÚNG — nằm ngoài phạm vi thì nói thẳng là chưa hỗ trợ, KHÔNG đoán
     bừa một thủ tục gần đúng. Nhóm 2 quan trọng hơn nhóm 1: một hướng dẫn sai
     trong lĩnh vực hành chính tốn của người dân cả chuyến đi.
"""

_URL = "/api/v1/ai/smart-search"


async def test_keyword_returns_exact_procedure_first(client):
    r = await client.post(_URL, json={"keyword": "khai sinh"})
    assert r.status_code == 200
    body = r.json()

    assert body["outcome"] == "result"
    top = body["results"][0]
    assert top["procedureId"] == "1.001193"  # Đăng ký khai sinh
    assert top["matchType"] == "keyword"
    # Liên thông khai sinh phải nổi lên như thủ tục liên quan — đây là gói
    # "khai sinh + thường trú + BHYT cho trẻ", thứ người dân thường không biết
    # là làm được một lần.
    assert "TTHC_015" in [x["procedureId"] for x in body["results"]]


async def test_accent_insensitive(client):
    """Người dân gõ không dấu rất nhiều. Không dấu phải ra cùng kết quả."""
    no_accent = await client.post(_URL, json={"keyword": "dang ky khai sinh"})
    accented = await client.post(_URL, json={"keyword": "đăng ký khai sinh"})

    assert no_accent.json()["results"][0]["procedureId"] == "1.001193"
    assert (
        no_accent.json()["results"][0]["procedureId"]
        == accented.json()["results"][0]["procedureId"]
    )


async def test_detailed_procedure_carries_citations(client):
    """Bất biến grounding: thủ tục đã thẩm định (coverage=detailed) PHẢI kèm
    căn cứ pháp lý để người dân tự kiểm chứng. Không trích dẫn được thì thà
    không nói — xem `engine._citations`."""
    r = await client.post(_URL, json={"keyword": "tạm trú"})
    top = r.json()["results"][0]

    assert top["procedureId"] == "1.004194"
    assert top["coverage"] == "detailed"
    assert len(top["citations"]) > 0


async def test_url_points_at_official_government_page(client):
    """Mỗi kết quả phải dẫn tới một trang .gov.vn thật để người dân tự kiểm chứng.

    Không ép về một cổng duy nhất: thủ tục cư trú do hệ chuyên ngành của Bộ Công
    an giải quyết nên link trỏ thẳng sang đó, đúng như nút "Nộp trực tuyến" gốc
    trên cổng vẫn làm.
    """
    for keyword in ("tạm trú", "khai sinh"):
        r = await client.post(_URL, json={"keyword": keyword})
        for item in r.json()["results"]:
            assert ".gov.vn" in item["url"], f"{keyword} -> {item['url']}"


async def test_out_of_scope_refuses_honestly(client):
    """Ngoài phạm vi thì trả rỗng + nói rõ vì sao, KHÔNG đoán thủ tục gần đúng."""
    r = await client.post(_URL, json={"keyword": "zzzxxx khong ton tai"})
    body = r.json()

    assert body["outcome"] == "out_of_scope"
    assert body["results"] == []
    assert "chưa hỗ trợ" in body["note"].lower()
    assert "đề án 06" in body["note"].lower()  # nói rõ ranh giới phạm vi


async def test_near_miss_is_refused_not_guessed(client):
    """Ca khó nhất của cổng từ chối: câu hỏi NGHE RẤT GIỐNG thủ tục trong phạm vi
    nhưng thực chất là thủ tục khác. Đăng ký hộ kinh doanh không nằm trong 25
    DVC thiết yếu, và nó gần với "đăng ký tạm trú/thường trú" đủ để BM25 chấm
    điểm cao. Engine phải từ chối chứ không được trả về thủ tục cư trú."""
    r = await client.post(_URL, json={"keyword": "tôi muốn đăng ký hộ kinh doanh"})
    body = r.json()

    assert body["outcome"] == "out_of_scope"
    assert body["results"] == []


async def test_profile_is_accepted_but_not_yet_applied(client):
    """Hồ sơ nhận đúng shape nhưng CỐ Ý chưa dùng để xếp hạng: nguồn hồ sơ hiện
    là dữ liệu mô phỏng VNeID, báo `profileApplied=True` sẽ là nói quá.
    Xem `smart_search_service.smart_search`."""
    r = await client.post(
        _URL,
        json={
            "keyword": "khai sinh",
            "profile": {"isForeigner": True, "nationality": "Hoa Kỳ"},
        },
    )
    assert r.status_code == 200
    body = r.json()
    assert body["profileApplied"] is False
    assert body["results"][0]["procedureId"] == "1.001193"
