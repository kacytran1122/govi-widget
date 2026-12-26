"""Gộp ba nguồn tín hiệu + xếp hạng. Hàm thuần, không chạm DB.

Chính sách (`quyen_loi`) là loại tín hiệu DUY NHẤT đi qua predicate, nên đây là
chỗ kiểm rằng logic ba giá trị được nối đúng vào sản phẩm:
- khớp    -> hiện thẻ
- không   -> im lặng
- unknown -> KHÔNG hiện thẻ, nhưng ĐƯỢC ĐẾM (bằng chứng nguồn dữ liệu chưa liên thông)
"""

from datetime import date

from app.models.policy import Policy
from app.schemas.radar import Signal
from app.services.radar import match_service as M

TODAY = date(2026, 7, 18)

ATTRS = {
    "person.age": 38,
    "residence.province": "Thành phố Hà Nội",
    "business.count": 1,
    "business.max_years_active": 7,
    "occupation.raw": "Kinh doanh",
}


def make_policy(**kw) -> Policy:
    base = dict(
        slug="pol_test",
        version=1,
        title="Hỗ trợ hộ kinh doanh chuyển đổi số",
        issuer="Chính phủ",
        doc_no="Nghị định 99/2026/NĐ-CP",
        benefit_plain="Hỗ trợ 50% chi phí, tối đa 30 triệu đồng.",
        summary_plain="Dành cho hộ kinh doanh hoạt động lâu năm.",
        status="published",
        predicate={
            "all": [
                {"gte": ["business.count", 1], "because": "bạn đang có hộ kinh doanh"},
                {"gte": ["business.max_years_active", 5], "because": "đã hoạt động 7 năm"},
            ]
        },
        citations=[{"text": "Điều 2 khoản 1", "url": "https://example.gov.vn"}],
        linked_procedures=[
            {"ma_thu_tuc": "1.004194", "label": "Nộp hồ sơ hỗ trợ", "url": "https://x.gov.vn"}
        ],
    )
    base.update(kw)
    return Policy(**base)


def build(policies, attrs=None, today=TODAY):
    return M.build_policy_signals(policies, attrs if attrs is not None else ATTRS, today)


# ── Ba nhánh của logic ba giá trị ────────────────────────────────────────


def test_matching_policy_becomes_a_signal():
    signals, unknown = build([make_policy()])
    assert unknown == 0
    assert len(signals) == 1
    sig = signals[0]
    assert sig.kind == "quyen_loi"
    assert sig.title == "Hỗ trợ hộ kinh doanh chuyển đổi số"
    assert sig.detail == "Hỗ trợ 50% chi phí, tối đa 30 triệu đồng."


def test_non_matching_policy_is_silently_dropped():
    p = make_policy(predicate={"gte": ["business.max_years_active", 20]})
    signals, unknown = build([p])
    assert signals == []
    assert unknown == 0


def test_undecidable_policy_is_not_shown_but_is_counted():
    """Thiếu dữ liệu KHÁC không đủ điều kiện. Không được hiện thẻ (nói sai), nhưng
    phải đếm — con số này là bằng chứng nguồn dữ liệu nào chưa liên thông."""
    p = make_policy(predicate={"eq": ["si.status", "Đang tham gia"]})
    signals, unknown = build([p])
    assert signals == []
    assert unknown == 1


def test_undecidable_does_not_hide_a_real_match():
    signals, unknown = build(
        [make_policy(), make_policy(slug="p2", predicate={"has": "si.status"})]
    )
    assert len(signals) == 1
    assert unknown == 0  # `has` luôn quyết được -> False, không phải unknown


# ── Nội dung thẻ ─────────────────────────────────────────────────────────


def test_why_comes_from_because_of_true_branches():
    sig = build([make_policy()])[0][0]
    assert sig.why == ["bạn đang có hộ kinh doanh", "đã hoạt động 7 năm"]


def test_citations_and_procedure_are_carried_over():
    sig = build([make_policy()])[0][0]
    assert sig.citations[0].text == "Điều 2 khoản 1"
    assert sig.procedure.ma_thu_tuc == "1.004194"


def test_policy_without_linked_procedure_has_no_procedure():
    sig = build([make_policy(linked_procedures=[])])[0][0]
    assert sig.procedure is None


def test_slug_includes_version_so_republished_policy_is_a_new_card():
    """Sửa nội dung -> version mới -> thẻ mới, không bị bộ chống-nhắc-trùng nuốt."""
    a = build([make_policy(version=1)])[0][0]
    b = build([make_policy(version=2)])[0][0]
    assert a.slug != b.slug


def test_source_caveat_appears_when_predicate_uses_data_outside_luat_can_cuoc():
    """Nghề nghiệp không lấy từ CSDL dân cư -> thẻ phải nói rõ (§3.1)."""
    p = make_policy(predicate={"eq": ["occupation.raw", "Kinh doanh"]})
    sig = build([p])[0][0]
    assert sig.source_caveat


def test_no_caveat_when_all_attributes_come_from_the_population_database():
    assert build([make_policy()])[0][0].source_caveat is None


# ── Khẩn cấp suy từ hạn nộp ──────────────────────────────────────────────


def test_urgency_derives_from_deadline():
    cases = [
        (date(2026, 7, 20), "gap"),  # còn 2 ngày
        (date(2026, 8, 10), "khan"),  # còn 23 ngày
        (date(2026, 9, 10), "som"),  # còn 54 ngày
        (date(2027, 6, 1), "thong_tin"),  # còn xa -> không gắn nhãn gấp
        (None, "thong_tin"),
    ]
    for deadline, expected in cases:
        sig = build([make_policy(deadline=deadline)])[0][0]
        assert sig.urgency == expected, f"deadline={deadline}"


def test_days_left_is_none_without_deadline():
    sig = build([make_policy(deadline=None)])[0][0]
    assert sig.days_left is None
    assert sig.next_transition_on is None


# ── Xếp hạng ─────────────────────────────────────────────────────────────


def sig(slug, urgency, days_left=None):
    return Signal(slug=slug, kind="han_giay_to", urgency=urgency, title=slug, days_left=days_left)


def test_rank_orders_by_urgency_then_days_left():
    ranked = M.rank(
        [
            sig("d", "thong_tin"),
            sig("c", "som", 60),
            sig("a", "qua_han", -5),
            sig("b", "gap", 3),
        ]
    )
    assert [s.slug for s in ranked] == ["a", "b", "c", "d"]


def test_rank_puts_soonest_first_within_the_same_urgency():
    ranked = M.rank([sig("later", "som", 80), sig("sooner", "som", 40)])
    assert [s.slug for s in ranked] == ["sooner", "later"]


def test_rank_is_deterministic_for_identical_urgency_and_days():
    a = M.rank([sig("b", "som", 40), sig("a", "som", 40)])
    b = M.rank([sig("a", "som", 40), sig("b", "som", 40)])
    assert [s.slug for s in a] == [s.slug for s in b] == ["a", "b"]
