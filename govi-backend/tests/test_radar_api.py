"""`GET /api/v1/radar/signals` — đường KÉO đầu-cuối.

Gồm cả bài kiểm chứng quan trọng nhất của cả tính năng:
`test_response_never_leaks_profile_data` — payload rời server xuống trình duyệt
KHÔNG được mang bất kỳ dữ liệu hồ sơ nào, chỉ mang câu chữ đã chưng cất.
"""

from datetime import date

from app.models.policy import Policy

_URL = "/api/v1/radar/signals"

FOREIGNER = "048290001234"
BUSINESS = "001088012345"
STUDENT = "079203045678"

AS_OF = "2026-07-18"


def a_policy(**kw) -> Policy:
    base = dict(
        slug="pol_ho_kd",
        version=1,
        title="Hỗ trợ hộ kinh doanh chuyển đổi số",
        issuer="Chính phủ",
        doc_no="Nghị định 99/2026/NĐ-CP",
        benefit_plain="Hỗ trợ 50% chi phí, tối đa 30 triệu đồng.",
        summary_plain="Dành cho hộ kinh doanh hoạt động từ 5 năm trở lên.",
        status="published",
        predicate={
            "all": [
                {"gte": ["business.count", 1], "because": "bạn đang có hộ kinh doanh"},
                {
                    "in": ["residence.province", ["Thành phố Hà Nội"]],
                    "because": "trụ sở tại Hà Nội",
                },
            ]
        },
        citations=[{"text": "Điều 2 khoản 1", "url": "https://vanban.example.gov.vn"}],
        linked_procedures=[
            {"ma_thu_tuc": "1.004194", "label": "Nộp hồ sơ", "url": "https://x.gov.vn"}
        ],
    )
    base.update(kw)
    return Policy(**base)


async def seed(db_session, *policies):
    for p in policies:
        db_session.add(p)
    await db_session.commit()


async def get_signals(client, citizen_id: str, as_of: str = AS_OF):
    r = await client.get(_URL, params={"citizen_id": citizen_id, "as_of": as_of})
    assert r.status_code == 200, r.text
    return r.json()


# ── Tín hiệu hạn giấy tờ (không cần chính sách nào) ──────────────────────


async def test_foreigner_gets_expiry_signals_without_any_policy(client):
    body = await get_signals(client, FOREIGNER)
    slugs = {s["slug"] for s in body["signals"]}
    assert slugs == {
        "han:the_can_cuoc:2026-09-10",
        "han:thi_thuc:2026-09-10",
        "han:the_tam_tru:2026-09-10",
    }
    assert body["total"] == 3
    assert body["asOf"] == AS_OF


async def test_business_owner_has_nothing_to_show_by_default(client):
    body = await get_signals(client, BUSINESS)
    assert body["signals"] == []
    assert body["total"] == 0


async def test_as_of_lets_us_move_the_clock_for_demo(client):
    """Tua tới sau ngày hết hạn -> thẻ đổi sang 'quá hạn'."""
    body = await get_signals(client, FOREIGNER, as_of="2026-10-01")
    assert {s["urgency"] for s in body["signals"]} == {"qua_han"}


# ── Tín hiệu quyền lợi (qua predicate) ───────────────────────────────────


async def test_published_matching_policy_appears(client, db_session):
    await seed(db_session, a_policy())
    body = await get_signals(client, BUSINESS)
    assert [s["slug"] for s in body["signals"]] == ["quyen_loi:pol_ho_kd:1"]
    sig = body["signals"][0]
    assert sig["why"] == ["bạn đang có hộ kinh doanh", "trụ sở tại Hà Nội"]
    assert sig["citations"][0]["text"] == "Điều 2 khoản 1"
    assert sig["procedure"]["maThuTuc"] == "1.004194"


async def test_policy_not_matching_this_citizen_is_absent(client, db_session):
    await seed(db_session, a_policy())
    body = await get_signals(client, STUDENT)  # sinh viên, không kinh doanh
    assert not any(s["kind"] == "quyen_loi" for s in body["signals"])


async def test_draft_policy_is_never_shown(client, db_session):
    """Chưa duyệt mà đã tới tay dân là lỗi nghiêm trọng nhất của tính năng này."""
    await seed(db_session, a_policy(status="draft"))
    body = await get_signals(client, BUSINESS)
    assert body["signals"] == []


async def test_retracted_policy_disappears(client, db_session):
    await seed(db_session, a_policy(status="retracted"))
    assert (await get_signals(client, BUSINESS))["signals"] == []


async def test_policy_past_its_deadline_is_not_shown(client, db_session):
    await seed(db_session, a_policy(deadline=date(2026, 7, 1)))
    assert (await get_signals(client, BUSINESS))["signals"] == []


async def test_policy_not_yet_effective_is_not_shown(client, db_session):
    await seed(db_session, a_policy(effective_from=date(2026, 12, 1)))
    assert (await get_signals(client, BUSINESS))["signals"] == []


async def test_undecidable_policy_is_counted_not_shown(client, db_session):
    # Công dân Việt Nam không có hồ sơ xuất nhập cảnh -> `immi.*` VẮNG -> unknown.
    # (Không dùng `si.status`: persona này CÓ bảo hiểm nên predicate quyết được.)
    await seed(db_session, a_policy(predicate={"eq": ["immi.visa_type", "LD (lao động)"]}))
    body = await get_signals(client, BUSINESS)
    assert body["signals"] == []
    assert body["insufficientDataCount"] == 1


# ── Trộn nhiều nguồn + xếp hạng ──────────────────────────────────────────


async def test_signals_from_all_sources_are_merged_and_ranked(client, db_session):
    await seed(
        db_session,
        a_policy(
            slug="pol_gap",
            deadline=date(2026, 7, 20),  # còn 2 ngày -> gấp hơn thẻ hạn 54 ngày
            predicate={"gte": ["person.age", 1], "because": "áp dụng cho mọi công dân"},
        ),
    )
    body = await get_signals(client, FOREIGNER)
    assert body["signals"][0]["slug"] == "quyen_loi:pol_gap:1"
    assert [s["urgency"] for s in body["signals"]] == ["gap", "som", "som", "som"]


# ── Phòng thủ ────────────────────────────────────────────────────────────


async def test_malformed_predicate_does_not_break_the_response(client, db_session):
    """Một chính sách hỏng không được phép làm sập thẻ của người dân."""
    await seed(db_session, a_policy(slug="pol_hong", predicate={"rac": "rưởi"}), a_policy())
    body = await get_signals(client, BUSINESS)
    assert [s["slug"] for s in body["signals"]] == ["quyen_loi:pol_ho_kd:1"]


async def test_unknown_citizen_falls_back_to_default_persona(client):
    body = await get_signals(client, "000000000000")
    assert body["total"] == 3  # persona mặc định là người nước ngoài


async def test_invalid_as_of_is_rejected(client):
    r = await client.get(_URL, params={"citizen_id": FOREIGNER, "as_of": "khong-phai-ngay"})
    assert r.status_code == 422


# ── CHỐT CHẶN RIÊNG TƯ ───────────────────────────────────────────────────


async def test_response_never_leaks_profile_data(client, db_session):
    """Bài kiểm chứng quan trọng nhất của cả tính năng.

    Kiến trúc chỉ đứng vững nếu payload rời server KHÔNG mang hồ sơ. Xem
    docs/policy-radar-spec.md §9 — đây là thứ biến lời hứa riêng tư thành thứ
    kiểm chứng được, thay vì một cam kết suông."""
    from app.services.profile_service import fetch_profile

    await seed(db_session, a_policy())
    for cid in (FOREIGNER, BUSINESS, STUDENT):
        blob = str(await get_signals(client, cid))
        p = fetch_profile(cid).profile
        for secret in (p.full_name, p.personal_id, p.phone, p.email, p.permanent_address):
            if secret:
                assert secret not in blob, f"{cid}: rò rỉ {secret!r}"


async def test_response_carries_no_raw_attribute_map(client):
    """Thẻ chỉ mang câu chữ; tuyệt đối không đính kèm tập thuộc tính đã tính."""
    body = await get_signals(client, FOREIGNER)
    assert "attributes" not in body
    for s in body["signals"]:
        assert "attributes" not in s
        assert "predicate" not in s


# ── LỌC THEO LOẠI TÍN HIỆU ───────────────────────────────────────────────
#
# Dùng để SOI TỪNG NHÁNH khi kiểm thử: ba nguồn trộn chung một danh sách nên
# nhìn kết quả đầy đủ rất khó biết thẻ nào do nhánh nào sinh ra.


async def get_kinds(client, citizen_id: str, *kinds: str, as_of: str = AS_OF):
    params = [("citizen_id", citizen_id), ("as_of", as_of)]
    params += [("kind", k) for k in kinds]
    r = await client.get(_URL, params=params)
    assert r.status_code == 200, r.text
    return r.json()


async def test_no_kind_param_returns_all_three_sources(client, db_session):
    """Bỏ trống `kind` = hành vi cũ. Extension không truyền tham số này nên
    mặc định KHÔNG được đổi, nếu không là lọc mất thẻ của người dân thật."""
    await seed(db_session, a_policy())
    body = await get_signals(client, BUSINESS)
    assert {s["kind"] for s in body["signals"]} - {"quyen_loi", "han_giay_to", "su_kien_doi"} == set()
    assert body["total"] == len(body["signals"])


async def test_kind_filter_isolates_policy_branch(client, db_session):
    """Ca dùng chính: chỉ còn thẻ chính sách, sạch bóng 9 luật hardcode."""
    await seed(db_session, a_policy())
    body = await get_kinds(client, BUSINESS, "quyen_loi")
    assert body["signals"], "hồ sơ hộ kinh doanh phải khớp chính sách đã seed"
    assert {s["kind"] for s in body["signals"]} == {"quyen_loi"}


async def test_kind_filter_excludes_hardcoded_sources(client, db_session):
    """Lọc `quyen_loi` thì hai nguồn hardcode phải biến mất HOÀN TOÀN —
    kể cả khi hồ sơ đó vốn sinh ra thẻ hạn giấy tờ."""
    await seed(db_session, a_policy())
    full = await get_signals(client, FOREIGNER)
    assert any(s["kind"] == "han_giay_to" for s in full["signals"]), (
        "hồ sơ người nước ngoài phải có thẻ hạn giấy tờ ở chế độ đầy đủ, "
        "nếu không thì bài này không chứng minh được gì"
    )
    only = await get_kinds(client, FOREIGNER, "quyen_loi")
    assert all(s["kind"] == "quyen_loi" for s in only["signals"])


async def test_kind_filter_accepts_multiple(client, db_session):
    await seed(db_session, a_policy())
    body = await get_kinds(client, FOREIGNER, "han_giay_to", "su_kien_doi")
    assert {s["kind"] for s in body["signals"]} <= {"han_giay_to", "su_kien_doi"}
    assert all(s["kind"] != "quyen_loi" for s in body["signals"])


async def test_total_reflects_filtered_set(client, db_session):
    """`total` là tổng của TẬP ĐÃ LỌC, không phải tổng chưa lọc — nếu không
    thì giao diện hiện 'và N việc khác' với N đếm cả thẻ đã bị lọc bỏ."""
    await seed(db_session, a_policy())
    full = await get_signals(client, FOREIGNER)
    only = await get_kinds(client, FOREIGNER, "quyen_loi")
    assert only["total"] == len(only["signals"])
    assert only["total"] < full["total"]


async def test_unknown_kind_rejected(client):
    """Gõ sai loại phải báo 422, không được im lặng trả về tất cả — im lặng
    thì người kiểm thử tưởng đang soi một nhánh mà thật ra đang xem cả ba."""
    r = await client.get(_URL, params={"citizen_id": FOREIGNER, "kind": "khong_ton_tai"})
    assert r.status_code == 422


async def test_insufficient_count_zero_when_policies_excluded(client, db_session):
    """`insufficientDataCount` chỉ nói về nhánh chính sách. Loại nhánh đó ra
    thì phải là 0, không được mang theo số của lần chạy trước."""
    await seed(db_session, a_policy())
    body = await get_kinds(client, FOREIGNER, "han_giay_to")
    assert body["insufficientDataCount"] == 0
