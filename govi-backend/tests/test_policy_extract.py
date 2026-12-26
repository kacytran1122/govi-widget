"""LLM đọc văn bản pháp luật -> thẻ chính sách NHÁP.

Trích theo HAI CHẶNG (xem docstring của service). Test dùng client giả nên chạy
được không cần FPT_MARKETPLACE_API_KEY, và quan trọng hơn: kiểm được đúng những chỗ
mà một lời gọi LLM thật khó bắt — điều kiện không ánh xạ được, thuộc tính bịa,
độ tự tin tính sai.

NGUYÊN TẮC BỊ KHOÁ Ở ĐÂY: AI chỉ được đề xuất BẢN NHÁP. Nó không tự lưu, không
tự xuất bản, và không được đẻ thuộc tính ngoài từ vựng.
"""

import json

import pytest

from app.services.ai import policy_extract_service as E

DOC = """Nghị định 99/2026/NĐ-CP về hỗ trợ hộ kinh doanh chuyển đổi số.
Điều 2. Đối tượng áp dụng
1. Hộ kinh doanh đã đăng ký và đang hoạt động.
2. Hoạt động liên tục từ 05 năm trở lên.
3. Có trụ sở tại Hà Nội hoặc Thành phố Hồ Chí Minh."""

READING = {
    "title": "Hỗ trợ hộ kinh doanh chuyển đổi số",
    "issuer": "Chính phủ",
    "docNo": "Nghị định 99/2026/NĐ-CP",
    "benefitPlain": "Hỗ trợ 50% chi phí chuyển đổi số, tối đa 30 triệu đồng.",
    "summaryPlain": "Dành cho hộ kinh doanh lâu năm tại hai thành phố lớn.",
    "deadline": "2026-12-31",
    "combinator": "all",
    "conditions": [
        {"text": "là hộ kinh doanh đang hoạt động", "citation": "Điều 2 khoản 1"},
        {"text": "hoạt động liên tục từ 05 năm trở lên", "citation": "Điều 2 khoản 2"},
        {"text": "trụ sở tại Hà Nội hoặc TP.HCM", "citation": "Điều 2 khoản 3"},
    ],
}

MAPPINGS = [
    {
        "mappable": True,
        "attr": "business.count",
        "op": "gte",
        "valueNumber": 1,
        "because": "bạn đang có hộ kinh doanh",
    },
    {
        "mappable": True,
        "attr": "business.max_years_active",
        "op": "gte",
        "valueNumber": 5,
        "because": "hộ kinh doanh đã hoạt động đủ 5 năm",
    },
    {
        "mappable": True,
        "attr": "residence.province",
        "op": "in",
        "valueList": ["Thành phố Hà Nội", "Thành phố Hồ Chí Minh"],
        "because": "trụ sở tại Hà Nội",
    },
]


# Giả lập hình dạng response của API OpenAI-compatible (FPT Marketplace):
# choices[0].message.tool_calls[].function.{name, arguments-là-chuỗi-JSON}.


class FakeFunction:
    def __init__(self, name, data):
        self.name = name
        self.arguments = json.dumps(data, ensure_ascii=False)


class FakeToolCall:
    def __init__(self, name, data):
        self.type = "function"
        self.function = FakeFunction(name, data)


class FakeMessage:
    def __init__(self, name, data):
        self.content = None
        self.tool_calls = [FakeToolCall(name, data)]


class FakeChoice:
    def __init__(self, name, data):
        self.message = FakeMessage(name, data)


class FakeResponse:
    def __init__(self, name, data):
        self.choices = [FakeChoice(name, data)]


class FakeClient:
    """Trả lần lượt: 1 lần đọc hiểu, rồi mỗi điều kiện một lần ánh xạ."""

    def __init__(self, reading, mappings):
        self._queue = [("read_document", reading)] + [("map_condition", m) for m in mappings]
        self.calls = []
        self.chat = self
        self.completions = self

    async def create(self, **kw):
        self.calls.append(kw)
        name, data = self._queue.pop(0)
        return FakeResponse(name, data)


async def extract(reading=READING, mappings=MAPPINGS, text=DOC):
    return await E.extract_policy(text, client=FakeClient(reading, mappings))


# ── Đường thuận ──────────────────────────────────────────────────────────


async def test_extracts_document_metadata():
    d = await extract()
    assert d.title == "Hỗ trợ hộ kinh doanh chuyển đổi số"
    assert d.doc_no == "Nghị định 99/2026/NĐ-CP"
    assert d.issuer == "Chính phủ"
    assert str(d.deadline) == "2026-12-31"


async def test_builds_a_valid_predicate():
    d = await extract()
    assert d.predicate == {
        "all": [
            {"gte": ["business.count", 1], "because": "bạn đang có hộ kinh doanh"},
            {
                "gte": ["business.max_years_active", 5],
                "because": "hộ kinh doanh đã hoạt động đủ 5 năm",
            },
            {
                "in": ["residence.province", ["Thành phố Hà Nội", "Thành phố Hồ Chí Minh"]],
                "because": "trụ sở tại Hà Nội",
            },
        ]
    }


async def test_predicate_passes_the_same_validator_used_at_publish_time():
    """Trích ra mà validator từ chối thì cán bộ nhận rác — vô nghĩa."""
    from app.services.radar import predicate as P

    assert P.validate((await extract()).predicate).errors == []


async def test_every_condition_becomes_a_citation():
    """Mỗi điều kiện phải neo được vào một điều/khoản — không neo thì không dùng."""
    d = await extract()
    assert [c.text for c in d.citations] == ["Điều 2 khoản 1", "Điều 2 khoản 2", "Điều 2 khoản 3"]


async def test_confidence_is_computed_not_guessed_by_the_model():
    """Độ tự tin = tỉ lệ điều kiện ánh xạ được. Số đếm được, không phải model tự chấm."""
    assert (await extract()).confidence == pytest.approx(1.0)


async def test_starts_as_draft_and_is_never_auto_published():
    d = await extract()
    assert d.status == "draft"


# ── Điều kiện không ánh xạ được ──────────────────────────────────────────


async def test_unmappable_condition_is_reported_not_invented():
    """Từ vựng đóng là ràng buộc THẬT: không diễn đạt được thì báo cáo để người
    duyệt xử lý tay, tuyệt đối không bịa thuộc tính mới."""
    mappings = MAPPINGS[:2] + [{"mappable": False}]
    d = await extract(mappings=mappings)
    assert d.unmapped_conditions == ["trụ sở tại Hà Nội hoặc TP.HCM"]
    assert len(d.predicate["all"]) == 2
    assert d.confidence == pytest.approx(2 / 3, abs=1e-3)  # service làm tròn 3 chữ số


async def test_unmappable_conditions_block_publishing_downstream():
    """Còn điều kiện chưa ánh xạ = predicate chưa phản ánh đủ văn bản."""
    d = await extract(mappings=MAPPINGS[:2] + [{"mappable": False}])
    assert d.unmapped_conditions  # chốt chặn publish đọc đúng trường này


async def test_hallucinated_attribute_is_rejected_and_reported():
    """Model bịa thuộc tính ngoài từ vựng -> coi như không ánh xạ được, KHÔNG
    được len vào predicate."""
    bad = {"mappable": True, "attr": "person.thu_nhap", "op": "gte", "valueNumber": 10}
    d = await extract(mappings=MAPPINGS[:2] + [bad])
    assert len(d.predicate["all"]) == 2
    assert d.unmapped_conditions == ["trụ sở tại Hà Nội hoặc TP.HCM"]


async def test_operator_illegal_for_the_attribute_kind_is_rejected():
    """`gte` trên thuộc tính chữ — bắt tại chỗ thay vì để validator chặn sau."""
    bad = {"mappable": True, "attr": "residence.province", "op": "gte", "valueNumber": 5}
    d = await extract(mappings=MAPPINGS[:2] + [bad])
    assert len(d.predicate["all"]) == 2


async def test_all_conditions_unmappable_yields_empty_predicate_and_zero_confidence():
    d = await extract(mappings=[{"mappable": False}] * 3)
    assert d.predicate == {"all": []}
    assert d.confidence == pytest.approx(0.0)
    assert len(d.unmapped_conditions) == 3


# ── Thuộc tính nhạy cảm ──────────────────────────────────────────────────


async def test_sensitive_attribute_forces_elevated_sensitivity():
    """Điều kiện chạm dân tộc/tôn giáo -> đánh dấu ngay từ khâu trích, để hàng
    đợi duyệt hiện cờ đỏ chứ không đợi tới lúc bấm xuất bản mới báo."""
    reading = {**READING, "conditions": [{"text": "người dân tộc thiểu số", "citation": "Điều 3"}]}
    mapping = [
        {
            "mappable": True,
            "attr": "person.ethnicity",
            "op": "ne",
            "valueText": "Kinh",
            "because": "bạn là người dân tộc thiểu số",
        }
    ]
    d = await extract(reading=reading, mappings=mapping)
    assert d.sensitivity == "elevated"


async def test_normal_policy_stays_normal_sensitivity():
    assert (await extract()).sensitivity == "normal"


# ── Ràng buộc lên lời gọi LLM ────────────────────────────────────────────


async def test_attribute_names_are_an_enum_in_the_tool_schema():
    """Chốt chặn ở TẦNG API chứ không phải kiểm hậu kỳ: model không thể sinh ra
    tên thuộc tính ngoài từ vựng vì schema không cho phép."""
    schema = E.MAP_CONDITION_TOOL["parameters"]["properties"]["attr"]
    assert "business.count" in schema["enum"]
    assert "person.blood_type" not in schema["enum"]


async def test_model_is_forced_to_use_the_tool():
    client = FakeClient(READING, MAPPINGS)
    await E.extract_policy(DOC, client=client)
    for call in client.calls:
        assert call["tool_choice"]["type"] == "function"
        assert call["tool_choice"]["function"]["name"] == call["tools"][0]["function"]["name"]


async def test_document_text_is_passed_to_the_reading_stage():
    client = FakeClient(READING, MAPPINGS)
    await E.extract_policy(DOC, client=client)
    assert "Nghị định 99/2026" in str(client.calls[0]["messages"])


async def test_one_llm_call_per_condition_plus_one_reading():
    client = FakeClient(READING, MAPPINGS)
    await E.extract_policy(DOC, client=client)
    assert len(client.calls) == 1 + len(READING["conditions"])


# ── Phòng thủ ────────────────────────────────────────────────────────────


async def test_document_with_no_conditions_is_rejected():
    """Không có điều kiện nào = khớp mọi công dân. Không được phép trôi qua."""
    reading = {**READING, "conditions": []}
    with pytest.raises(E.PolicyExtractError):
        await extract(reading=reading, mappings=[])


async def test_empty_document_is_rejected_before_calling_the_model():
    with pytest.raises(E.PolicyExtractError):
        await E.extract_policy("   ", client=FakeClient(READING, MAPPINGS))
