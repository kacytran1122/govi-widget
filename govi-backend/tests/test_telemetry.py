"""Test ingest telemetry — hợp đồng ở docs/telemetry-spec.md.

Bảo vệ các bất biến sống còn: dedup idempotent, drop event hỏng nhưng giữ phần
còn lại, làm sạch meta (chống PII lọt), clamp số, chặn batch/body quá cỡ.
"""

import uuid

from sqlalchemy import func, select

from app.models.field_event import FieldEvent

URL = "/api/v1/telemetry/events"


def make_event(**over) -> dict:
    ev = {
        "event_id": str(uuid.uuid4()),
        "session_id": str(uuid.uuid4()),
        "procedure_id": "1.004194",
        "type": "field_dwell",
        "field_id": "so_dinh_danh",
        "ts": 1_721_280_000_000,
        "duration_ms": 5000,
        "edit_count": 2,
        "meta": {},
    }
    ev.update(over)
    return ev


async def _row_count(db_session) -> int:
    result = await db_session.execute(select(func.count()).select_from(FieldEvent))
    return int(result.scalar_one())


async def test_ingest_accepts_valid_batch(client, db_session):
    events = [make_event(), make_event(), make_event()]
    r = await client.post(URL, json={"events": events})
    assert r.status_code == 202
    assert r.json()["accepted"] == 3
    assert await _row_count(db_session) == 3


async def test_empty_batch_ok(client, db_session):
    r = await client.post(URL, json={"events": []})
    assert r.status_code == 202
    assert r.json()["accepted"] == 0
    assert await _row_count(db_session) == 0


async def test_dedup_same_event_id_across_requests(client, db_session):
    """sendBeacon có thể gửi lại cùng batch — lần hai không được ghi thêm."""
    ev = make_event()
    first = await client.post(URL, json={"events": [ev]})
    assert first.json()["accepted"] == 1

    second = await client.post(URL, json={"events": [ev]})
    assert second.status_code == 202
    assert second.json()["accepted"] == 0
    assert await _row_count(db_session) == 1


async def test_dedup_within_single_batch(client, db_session):
    dup_id = str(uuid.uuid4())
    events = [
        make_event(event_id=dup_id),
        make_event(event_id=dup_id),  # trùng trong cùng batch
        make_event(),
    ]
    r = await client.post(URL, json={"events": events})
    assert r.json()["accepted"] == 2
    assert await _row_count(db_session) == 2


async def test_drops_unknown_type_keeps_rest(client, db_session):
    events = [make_event(), make_event(type="totally_bogus"), make_event()]
    r = await client.post(URL, json={"events": events})
    assert r.json()["accepted"] == 2  # event type lạ bị bỏ, hai cái kia vẫn nhận
    assert await _row_count(db_session) == 2


async def test_drops_event_missing_required_field(client, db_session):
    bad = make_event()
    del bad["session_id"]  # thiếu trường bắt buộc
    events = [make_event(), bad]
    r = await client.post(URL, json={"events": events})
    assert r.json()["accepted"] == 1
    assert await _row_count(db_session) == 1


async def test_meta_sanitized_no_pii_leak(client, db_session):
    """meta bị cắt: ≤10 khoá, string ≤120 ký tự, khoá lồng object bị loại."""
    noisy_meta = {f"k{i}": "v" for i in range(15)}  # 15 khoá > 10
    noisy_meta["long"] = "A" * 500  # string dài
    noisy_meta["nested"] = {"secret": "0123456789012"}  # object lồng -> phải bị loại
    ev = make_event(type="validate_run", field_id=None, meta=noisy_meta)

    r = await client.post(URL, json={"events": [ev]})
    assert r.json()["accepted"] == 1

    row = (await db_session.execute(select(FieldEvent))).scalars().one()
    assert len(row.meta) <= 10
    assert "nested" not in row.meta  # object lồng đã bị loại
    for value in row.meta.values():
        if isinstance(value, str):
            assert len(value) <= 120


async def test_clamps_out_of_range_numbers(client, db_session):
    ev = make_event(duration_ms=-99, edit_count=-1)
    r = await client.post(URL, json={"events": [ev]})
    assert r.json()["accepted"] == 1

    row = (await db_session.execute(select(FieldEvent))).scalars().one()
    assert row.duration_ms is None  # số âm -> coi như không có
    assert row.edit_count is None


async def test_field_error_event_stored_intact(client, db_session):
    ev = make_event(
        type="field_error",
        field_id="so_dinh_danh",
        error_code="cccd_length",
        severity="error",
    )
    r = await client.post(URL, json={"events": [ev]})
    assert r.json()["accepted"] == 1

    row = (await db_session.execute(select(FieldEvent))).scalars().one()
    assert row.type == "field_error"
    assert row.error_code == "cccd_length"
    assert row.severity == "error"
    assert row.field_id == "so_dinh_danh"


async def test_batch_over_limit_rejected(client, db_session):
    events = [make_event() for _ in range(51)]  # > 50
    r = await client.post(URL, json={"events": events})
    assert r.status_code == 422
    assert await _row_count(db_session) == 0  # cả batch bị từ chối, không ghi phần nào


async def test_body_too_large_rejected(client, db_session):
    ev = make_event(meta={"x": "A" * 40_000})  # body > 32KB
    r = await client.post(URL, json={"events": [ev]})
    assert r.status_code == 413
    assert await _row_count(db_session) == 0
