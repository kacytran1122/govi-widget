"""API soạn/duyệt/xuất bản chính sách — phần portal gọi.

Trọng tâm là CÁC CHỐT CHẶN LÚC PUBLISH. Đây là ranh giới giữa "AI đề xuất" và
"Nhà nước tuyên bố": lọt qua đây là công dân nhận một khẳng định pháp lý sai.
Vì vậy chốt chặn nằm ở BACKEND (cùng chỗ với dữ liệu), không nằm ở portal.
"""

from datetime import date

_URL = "/api/v1/policies"
_VOCAB = "/api/v1/radar/vocabulary"

GOOD_PREDICATE = {
    "all": [
        {"gte": ["business.count", 1], "because": "bạn đang có hộ kinh doanh"},
        {"in": ["residence.province", ["Thành phố Hà Nội"]], "because": "ở Hà Nội"},
    ]
}


def payload(**kw) -> dict:
    base = {
        "slug": "pol_ho_kd",
        "title": "Hỗ trợ hộ kinh doanh chuyển đổi số",
        "issuer": "Chính phủ",
        "docNo": "Nghị định 99/2026/NĐ-CP",
        "benefitPlain": "Hỗ trợ 50% chi phí, tối đa 30 triệu đồng.",
        "summaryPlain": "Dành cho hộ kinh doanh.",
        "predicate": GOOD_PREDICATE,
        "citations": [{"text": "Điều 2 khoản 1", "url": "https://vanban.example.gov.vn"}],
        "linkedProcedures": [
            {"maThuTuc": "1.004194", "label": "Nộp hồ sơ", "url": "https://x.gov.vn"}
        ],
    }
    base.update(kw)
    return base


async def create(client, **kw):
    r = await client.post(_URL, json=payload(**kw))
    assert r.status_code == 201, r.text
    return r.json()


async def publish(client, slug: str, **kw):
    return await client.post(f"{_URL}/{slug}/publish", json=kw or {})


# ── Từ vựng cho PredicateBuilder ─────────────────────────────────────────


async def test_vocabulary_endpoint_feeds_the_predicate_builder(client):
    """Portal KHÔNG được chép tay từ vựng sang TS — hai bản sẽ lệch nhau. Nó đọc
    từ đây, nên thêm thuộc tính chỉ phải sửa một chỗ (vocabulary.py)."""
    r = await client.get(_VOCAB)
    assert r.status_code == 200
    body = r.json()

    attrs = {a["name"]: a for a in body["attributes"]}
    assert "business.count" in attrs
    assert attrs["business.count"]["label"]  # nhãn tiếng Việt cho cán bộ
    assert attrs["business.count"]["kind"] == "number"

    # Toán tử hợp lệ phải khác nhau theo kiểu — cán bộ không được chọn `gte` cho chữ.
    assert "gte" in attrs["business.count"]["operators"]
    assert "gte" not in attrs["residence.province"]["operators"]
    assert "contains" in attrs["business.types"]["operators"]


async def test_vocabulary_marks_locked_and_caveated_attributes(client):
    attrs = {a["name"]: a for a in (await client.get(_VOCAB)).json()["attributes"]}
    assert attrs["person.religion"]["sensitivity"] == "locked"
    assert attrs["occupation.raw"]["note"]
    assert "person.blood_type" not in attrs  # thuộc tính cấm không tồn tại


# ── Tạo & sửa ────────────────────────────────────────────────────────────


async def test_create_starts_as_draft(client):
    body = await create(client)
    assert body["status"] == "draft"
    assert body["version"] == 1


async def test_created_policy_is_not_visible_to_citizens(client):
    await create(client)
    r = await client.get(
        "/api/v1/radar/signals", params={"citizen_id": "001088012345", "as_of": "2026-07-18"}
    )
    assert r.json()["signals"] == []


async def test_create_rejects_predicate_with_unknown_attribute(client):
    r = await client.post(_URL, json=payload(predicate={"eq": ["person.thu_nhap", 1]}))
    assert r.status_code == 422
    assert "person.thu_nhap" in r.text


async def test_create_rejects_empty_all(client):
    """`all: []` khớp MỌI công dân — chặn ngay từ lúc tạo."""
    assert (await client.post(_URL, json=payload(predicate={"all": []}))).status_code == 422


async def test_duplicate_slug_is_rejected(client):
    await create(client)
    assert (await client.post(_URL, json=payload())).status_code == 409


async def test_update_draft(client):
    await create(client)
    r = await client.patch(f"{_URL}/pol_ho_kd", json={"title": "Tên mới"})
    assert r.status_code == 200
    assert r.json()["title"] == "Tên mới"


async def test_update_validates_predicate_too(client):
    await create(client)
    r = await client.patch(f"{_URL}/pol_ho_kd", json={"predicate": {"eq": ["khong.co", 1]}})
    assert r.status_code == 422


async def test_list_filters_by_status(client):
    await create(client)
    await create(client, slug="pol_2")
    await publish(client, "pol_2", reviewedBy="can_bo_a")

    drafts = (await client.get(_URL, params={"status": "draft"})).json()
    assert [p["slug"] for p in drafts["items"]] == ["pol_ho_kd"]
    published = (await client.get(_URL, params={"status": "published"})).json()
    assert [p["slug"] for p in published["items"]] == ["pol_2"]


async def test_get_detail_includes_internal_fields_for_reviewer(client):
    await create(client, sourceText="Điều 2. Đối tượng áp dụng...", confidence=0.82)
    body = (await client.get(f"{_URL}/pol_ho_kd")).json()
    assert body["sourceText"].startswith("Điều 2")
    assert body["confidence"] == 0.82


async def test_get_unknown_slug_returns_404(client):
    assert (await client.get(f"{_URL}/khong-co")).status_code == 404


# ── CHỐT CHẶN LÚC PUBLISH ────────────────────────────────────────────────


async def test_publish_makes_policy_visible_to_matching_citizen(client):
    await create(client)
    r = await publish(client, "pol_ho_kd", reviewedBy="can_bo_a")
    assert r.status_code == 200
    assert r.json()["status"] == "published"

    signals = (
        await client.get(
            "/api/v1/radar/signals",
            params={"citizen_id": "001088012345", "as_of": "2026-07-18"},
        )
    ).json()["signals"]
    assert [s["slug"] for s in signals] == ["quyen_loi:pol_ho_kd:1"]


async def test_publish_without_citation_is_blocked(client):
    """Không trích dẫn thì không được nói với dân rằng luật quy định như vậy."""
    await create(client, citations=[])
    r = await publish(client, "pol_ho_kd", reviewedBy="can_bo_a")
    assert r.status_code == 422
    assert "trích dẫn" in r.text.lower()


async def test_publish_with_unmapped_conditions_is_blocked(client):
    """Điều kiện AI không ánh xạ được = predicate CHƯA phản ánh đủ văn bản."""
    await create(client, unmappedConditions=["thu nhập dưới 100 triệu/năm"])
    assert (await publish(client, "pol_ho_kd", reviewedBy="can_bo_a")).status_code == 422


async def test_publish_without_reviewer_is_blocked(client):
    """AI không được tự công bố diễn giải pháp luật — phải có người chịu trách nhiệm."""
    await create(client)
    assert (await publish(client, "pol_ho_kd")).status_code == 422


async def test_publish_with_sensitive_attribute_requires_elevated_and_two_reviewers(client):
    """Predicate chạm tôn giáo/dân tộc: một người duyệt là KHÔNG ĐỦ."""
    sensitive = {"eq": ["person.religion", "Không"], "because": "theo diện chính sách"}
    await create(client, predicate=sensitive)

    # 1) Chưa đánh dấu elevated -> chặn.
    r = await publish(client, "pol_ho_kd", reviewedBy="can_bo_a")
    assert r.status_code == 422
    assert "nhạy cảm" in r.text.lower()

    # 2) Đã elevated nhưng mới một người duyệt -> vẫn chặn.
    await client.patch(f"{_URL}/pol_ho_kd", json={"sensitivity": "elevated"})
    r = await publish(client, "pol_ho_kd", reviewedBy="can_bo_a")
    assert r.status_code == 422

    # 3) Đủ hai người duyệt -> qua.
    r = await publish(client, "pol_ho_kd", reviewedBy="can_bo_a", secondReviewedBy="can_bo_b")
    assert r.status_code == 200


async def test_second_reviewer_must_differ_from_first(client):
    await create(client, predicate={"eq": ["person.ethnicity", "Kinh"]}, sensitivity="elevated")
    r = await publish(client, "pol_ho_kd", reviewedBy="can_bo_a", secondReviewedBy="can_bo_a")
    assert r.status_code == 422


async def test_republishing_after_edit_bumps_version(client):
    await create(client)
    await publish(client, "pol_ho_kd", reviewedBy="can_bo_a")
    await client.patch(f"{_URL}/pol_ho_kd", json={"title": "Tên đã sửa"})
    r = await publish(client, "pol_ho_kd", reviewedBy="can_bo_a")
    assert r.json()["version"] == 2


async def test_editing_a_published_policy_sends_it_back_to_draft(client):
    """Không sửa đè bản đang chạy: sửa là quay về nháp, phải duyệt lại."""
    await create(client)
    await publish(client, "pol_ho_kd", reviewedBy="can_bo_a")
    r = await client.patch(f"{_URL}/pol_ho_kd", json={"benefitPlain": "Mức hỗ trợ mới"})
    assert r.json()["status"] == "draft"

    signals = (
        await client.get(
            "/api/v1/radar/signals",
            params={"citizen_id": "001088012345", "as_of": "2026-07-18"},
        )
    ).json()["signals"]
    assert signals == []  # rút khỏi lưu thông ngay khi quay về nháp


# ── Thu hồi ──────────────────────────────────────────────────────────────


async def test_retract_removes_policy_from_circulation(client):
    await create(client)
    await publish(client, "pol_ho_kd", reviewedBy="can_bo_a")
    r = await client.post(f"{_URL}/pol_ho_kd/retract", json={"reason": "Diễn giải sai Điều 2"})
    assert r.status_code == 200
    assert r.json()["status"] == "retracted"

    signals = (
        await client.get(
            "/api/v1/radar/signals",
            params={"citizen_id": "001088012345", "as_of": "2026-07-18"},
        )
    ).json()["signals"]
    assert signals == []


async def test_retract_requires_a_reason(client):
    await create(client)
    await publish(client, "pol_ho_kd", reviewedBy="can_bo_a")
    assert (await client.post(f"{_URL}/pol_ho_kd/retract", json={})).status_code == 422


# ── "Xem thử ai sẽ nhận" ─────────────────────────────────────────────────


async def test_dry_run_shows_reviewer_the_concrete_consequence(client):
    """Chốt chặn accuracy hiệu quả nhất: biến biểu thức trừu tượng thành hệ quả
    cụ thể ngay trước mắt người duyệt, TRƯỚC khi bấm xuất bản."""
    await create(client)
    r = await client.post(f"{_URL}/pol_ho_kd/dry-run", json={"asOf": "2026-07-18"})
    assert r.status_code == 200
    body = r.json()

    by_id = {s["citizenId"]: s for s in body["samples"]}
    assert by_id["001088012345"]["verdict"] == "match"  # chủ hộ kinh doanh ở Hà Nội
    assert by_id["079203045678"]["verdict"] == "no_match"  # sinh viên
    assert by_id["001088012345"]["why"] == ["bạn đang có hộ kinh doanh", "ở Hà Nội"]
    assert body["matchCount"] == 1


async def test_dry_run_reports_undecidable_separately(client):
    await create(client, predicate={"eq": ["immi.visa_type", "LD (lao động)"]})
    body = (await client.post(f"{_URL}/pol_ho_kd/dry-run", json={})).json()
    verdicts = {s["citizenId"]: s["verdict"] for s in body["samples"]}
    assert verdicts["001088012345"] == "insufficient_data"
    assert verdicts["048290001234"] == "match"


async def test_dry_run_works_on_a_draft(client):
    """Phải chạy thử được TRƯỚC khi xuất bản — nếu không thì vô nghĩa."""
    await create(client)
    assert (await client.post(f"{_URL}/pol_ho_kd/dry-run", json={})).status_code == 200


# ── Vòng đời ─────────────────────────────────────────────────────────────


async def test_cannot_publish_unknown_policy(client):
    assert (await publish(client, "khong-co", reviewedBy="a")).status_code == 404


async def test_publishing_twice_without_edit_is_idempotent_in_effect(client):
    await create(client)
    await publish(client, "pol_ho_kd", reviewedBy="can_bo_a")
    r = await publish(client, "pol_ho_kd", reviewedBy="can_bo_a")
    assert r.status_code == 200
    assert r.json()["status"] == "published"


async def test_expired_policy_stays_published_but_is_not_delivered(client):
    """Hết hạn nộp KHÁC bị thu hồi — trạng thái giữ nguyên để còn tra cứu lịch sử."""
    await create(client, deadline=date(2026, 7, 1).isoformat())
    await publish(client, "pol_ho_kd", reviewedBy="can_bo_a")
    assert (await client.get(f"{_URL}/pol_ho_kd")).json()["status"] == "published"
    signals = (
        await client.get(
            "/api/v1/radar/signals",
            params={"citizen_id": "001088012345", "as_of": "2026-07-18"},
        )
    ).json()["signals"]
    assert signals == []
