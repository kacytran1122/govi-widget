"""Bộ đánh giá predicate — logic BA GIÁ TRỊ (Kleene).

Đây là nơi bug pháp lý ẩn nấp: đánh giá sai một node = nói sai với công dân về
quyền lợi của họ. Test phủ cả ba giá trị cho mọi toán tử.

Quy ước: True = khớp, False = không khớp, None = KHÔNG ĐỦ DỮ LIỆU để xét.
`None` là falsy trong Python nên mọi so sánh phải dùng `is`, không dùng `==`.
"""

import pytest

from app.services.radar import predicate as P

# ── Thuộc tính mẫu dùng chung ────────────────────────────────────────────
ATTRS = {
    "person.age": 38,
    "person.is_foreigner": False,
    "residence.province": "Thành phố Hà Nội",
    "business.count": 1,
    "business.types": ["Hộ kinh doanh"],
    "business.max_years_active": 7,
    # "si.status" cố ý VẮNG -> mọi node chạm nó phải ra None (unknown)
}


# ── Lá: eq / ne ──────────────────────────────────────────────────────────


def test_eq_true_false_unknown():
    assert P.evaluate({"eq": ["person.age", 38]}, ATTRS) is True
    assert P.evaluate({"eq": ["person.age", 40]}, ATTRS) is False
    assert P.evaluate({"eq": ["si.status", "Đang tham gia"]}, ATTRS) is None


def test_eq_on_false_boolean_is_false_not_unknown():
    """Bẫy kinh điển: giá trị False phải khác hẳn 'thiếu dữ liệu'."""
    assert P.evaluate({"eq": ["person.is_foreigner", False]}, ATTRS) is True
    assert P.evaluate({"eq": ["person.is_foreigner", True]}, ATTRS) is False


def test_ne():
    assert P.evaluate({"ne": ["person.age", 40]}, ATTRS) is True
    assert P.evaluate({"ne": ["person.age", 38]}, ATTRS) is False
    assert P.evaluate({"ne": ["si.status", "x"]}, ATTRS) is None


# ── Lá: so sánh thứ tự ───────────────────────────────────────────────────


@pytest.mark.parametrize(
    "node,expected",
    [
        ({"gte": ["person.age", 38]}, True),
        ({"gte": ["person.age", 39]}, False),
        ({"gt": ["person.age", 37]}, True),
        ({"gt": ["person.age", 38]}, False),
        ({"lte": ["person.age", 38]}, True),
        ({"lt": ["person.age", 38]}, False),
        ({"between": ["person.age", 30, 40]}, True),
        ({"between": ["person.age", 39, 40]}, False),
    ],
)
def test_ordering_operators(node, expected):
    assert P.evaluate(node, ATTRS) is expected


def test_between_is_inclusive_at_both_ends():
    assert P.evaluate({"between": ["person.age", 38, 40]}, ATTRS) is True
    assert P.evaluate({"between": ["person.age", 30, 38]}, ATTRS) is True


def test_ordering_on_missing_attr_is_unknown():
    assert P.evaluate({"gte": ["si.health_days_to_expiry", 30]}, ATTRS) is None


def test_ordering_on_non_numeric_value_is_unknown_not_crash():
    """Sai kiểu phải ra 'không xét được', tuyệt đối không ném lỗi ra tầng trên."""
    assert P.evaluate({"gte": ["residence.province", 5]}, ATTRS) is None


# ── Lá: in / contains / count_gte / has ──────────────────────────────────


def test_in():
    node = {"in": ["residence.province", ["Thành phố Hà Nội", "Thành phố Hồ Chí Minh"]]}
    assert P.evaluate(node, ATTRS) is True
    assert P.evaluate({"in": ["residence.province", ["Tỉnh Bến Tre"]]}, ATTRS) is False
    assert P.evaluate({"in": ["si.status", ["x"]]}, ATTRS) is None


def test_contains_works_on_list_attribute():
    assert P.evaluate({"contains": ["business.types", "Hộ kinh doanh"]}, ATTRS) is True
    assert P.evaluate({"contains": ["business.types", "Doanh nghiệp"]}, ATTRS) is False


def test_contains_on_non_list_is_unknown():
    assert P.evaluate({"contains": ["person.age", 1]}, ATTRS) is None


def test_count_gte():
    assert P.evaluate({"count_gte": ["business.types", 1]}, ATTRS) is True
    assert P.evaluate({"count_gte": ["business.types", 2]}, ATTRS) is False
    assert P.evaluate({"count_gte": ["land.types", 1]}, ATTRS) is None


def test_has():
    assert P.evaluate({"has": "person.age"}, ATTRS) is True
    assert P.evaluate({"has": "si.status"}, ATTRS) is False
    # `has` trả lời "có dữ liệu không" -> KHÔNG BAO GIỜ unknown.
    assert P.evaluate({"has": "khong.ton.tai"}, ATTRS) is False


# ── Tổ hợp: all / any / not theo Kleene ──────────────────────────────────


def test_all_false_dominates_unknown():
    """AND: chỉ cần một False là False, kể cả khi còn unknown."""
    node = {"all": [{"eq": ["person.age", 99]}, {"eq": ["si.status", "x"]}]}
    assert P.evaluate(node, ATTRS) is False


def test_all_unknown_when_no_false_but_has_unknown():
    node = {"all": [{"eq": ["person.age", 38]}, {"eq": ["si.status", "x"]}]}
    assert P.evaluate(node, ATTRS) is None


def test_all_true_only_when_every_branch_true():
    node = {"all": [{"eq": ["person.age", 38]}, {"gte": ["business.count", 1]}]}
    assert P.evaluate(node, ATTRS) is True


def test_any_true_dominates_unknown():
    node = {"any": [{"eq": ["person.age", 38]}, {"eq": ["si.status", "x"]}]}
    assert P.evaluate(node, ATTRS) is True


def test_any_unknown_when_no_true_but_has_unknown():
    node = {"any": [{"eq": ["person.age", 99]}, {"eq": ["si.status", "x"]}]}
    assert P.evaluate(node, ATTRS) is None


def test_any_false_only_when_every_branch_false():
    node = {"any": [{"eq": ["person.age", 99]}, {"gte": ["business.count", 5]}]}
    assert P.evaluate(node, ATTRS) is False


def test_not_preserves_unknown():
    assert P.evaluate({"not": {"eq": ["person.age", 38]}}, ATTRS) is False
    assert P.evaluate({"not": {"eq": ["person.age", 99]}}, ATTRS) is True
    assert P.evaluate({"not": {"eq": ["si.status", "x"]}}, ATTRS) is None


def test_nested_tree():
    node = {
        "all": [
            {"gte": ["business.count", 1]},
            {
                "any": [
                    {"in": ["residence.province", ["Thành phố Hà Nội"]]},
                    {"eq": ["si.status", "x"]},  # unknown, nhưng any đã có True
                ]
            },
            {"not": {"eq": ["person.is_foreigner", True]}},
        ]
    }
    assert P.evaluate(node, ATTRS) is True


# ── Phòng thủ: đầu vào rác không được làm sập service ─────────────────────


@pytest.mark.parametrize(
    "node",
    [
        {},  # rỗng
        {"khong_ton_tai": ["a", 1]},  # toán tử lạ
        {"eq": ["person.age"]},  # thiếu toán hạng
        {"eq": "khong-phai-list"},  # sai kiểu toán hạng
        {"all": "khong-phai-list"},
        {"eq": ["person.age", 1], "gte": ["person.age", 1]},  # hai toán tử một node
        None,
        "chuoi",
        42,
    ],
)
def test_malformed_node_evaluates_to_unknown_never_raises(node):
    assert P.evaluate(node, ATTRS) is None


def test_deeply_nested_node_is_rejected_not_stack_overflow():
    node = {"eq": ["person.age", 38]}
    for _ in range(P.MAX_DEPTH + 5):
        node = {"not": node}
    assert P.evaluate(node, ATTRS) is None


# ── explain(): câu "vì sao bạn thấy thẻ này" ─────────────────────────────


def test_explain_collects_because_of_true_leaves_only():
    node = {
        "all": [
            {"gte": ["business.count", 1], "because": "bạn đang có hộ kinh doanh"},
            {"gte": ["business.max_years_active", 5], "because": "đã hoạt động 7 năm"},
        ]
    }
    assert P.explain(node, ATTRS) == [
        "bạn đang có hộ kinh doanh",
        "đã hoạt động 7 năm",
    ]


def test_explain_skips_false_and_unknown_leaves():
    node = {
        "any": [
            {"gte": ["business.count", 1], "because": "có hộ kinh doanh"},
            {"gte": ["business.count", 99], "because": "KHÔNG ĐÚNG"},
            {"eq": ["si.status", "x"], "because": "KHÔNG BIẾT"},
        ]
    }
    assert P.explain(node, ATTRS) == ["có hộ kinh doanh"]


def test_explain_deduplicates_preserving_order():
    node = {
        "all": [
            {"gte": ["business.count", 1], "because": "có hộ kinh doanh"},
            {"gte": ["business.count", 1], "because": "có hộ kinh doanh"},
        ]
    }
    assert P.explain(node, ATTRS) == ["có hộ kinh doanh"]


# ── validate(): chốt chặn TRƯỚC khi lưu chính sách ───────────────────────


def test_validate_accepts_well_formed_predicate():
    res = P.validate({"all": [{"eq": ["person.age", 38]}]})
    assert res.errors == []
    assert res.used_attrs == {"person.age"}
    assert res.locked_attrs == set()


def test_validate_rejects_unknown_attribute():
    """Chốt chặn LLM bịa thuộc tính — xem docs/policy-radar-spec.md §3.2."""
    res = P.validate({"eq": ["person.thu_nhap_hang_thang", 10]})
    assert res.errors
    assert any("person.thu_nhap_hang_thang" in e for e in res.errors)


def test_validate_flags_locked_sensitive_attributes():
    """Dân tộc/tôn giáo dùng được nhưng phải bị gắn cờ -> buộc duyệt nâng cao."""
    res = P.validate({"eq": ["person.religion", "Không"]})
    assert res.errors == []
    assert res.locked_attrs == {"person.religion"}


def test_validate_rejects_forbidden_attribute_entirely():
    """Nhóm máu KHÔNG có trong từ vựng -> không thể dùng bằng bất kỳ cách nào."""
    res = P.validate({"eq": ["person.blood_type", "O"]})
    assert res.errors


def test_validate_rejects_empty_all_or_any():
    """`all: []` khớp mọi công dân — cấm tuyệt đối, đây là lỗi thảm hoạ."""
    assert P.validate({"all": []}).errors
    assert P.validate({"any": []}).errors


def test_validate_rejects_ordering_operator_on_text_attribute():
    res = P.validate({"gte": ["residence.province", 5]})
    assert res.errors


def test_validate_rejects_array_operator_on_scalar_attribute():
    assert P.validate({"contains": ["person.age", 1]}).errors
    assert P.validate({"count_gte": ["person.age", 1]}).errors


def test_validate_rejects_malformed_and_too_deep():
    assert P.validate({"khong_ton_tai": []}).errors
    node = {"eq": ["person.age", 38]}
    for _ in range(P.MAX_DEPTH + 5):
        node = {"not": node}
    assert P.validate(node).errors


def test_validate_collects_all_used_attrs_across_tree():
    node = {
        "all": [
            {"eq": ["person.age", 38]},
            {"any": [{"has": "business.count"}, {"eq": ["residence.province", "x"]}]},
        ]
    }
    res = P.validate(node)
    assert res.used_attrs == {"person.age", "business.count", "residence.province"}
