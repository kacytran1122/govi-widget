"""Đo hiệu quả gợi ý bằng holdout (spec §5) + luật tự gỡ.

Phần thuần (`compute`, `should_auto_retire`) test bằng số, không dựng DB. Phần
gom dữ liệu test qua API thật để chắc rằng cột `meta.holdout` đi được trọn đường
từ telemetry tới con số cán bộ đọc.
"""

import uuid
from datetime import datetime, timedelta, timezone

import pytest

from app.core.config import settings
from app.models.field_event import FieldEvent
from app.models.field_insight import FieldInsight
from app.services.insights import effectiveness

_ADMIN = "/api/v1/admin/insights"


def _sessions(n: int) -> list[uuid.UUID]:
    return [uuid.uuid4() for _ in range(n)]


# ─────────────────────────── Phần thuần ───────────────────────────


def test_nhom_thay_callout_it_loi_hon_thi_delta_am():
    shown, held = _sessions(100), _sessions(20)
    # 10/100 nhóm thấy callout gặp lỗi, 10/20 nhóm đối chứng gặp lỗi.
    errors = set(shown[:10]) | set(held[:10])

    effect = effectiveness.compute(
        set(shown), set(held), errors, set(), min_shown=100, min_held=20
    )

    assert effect.enough_sample
    assert effect.shown.error_rate == pytest.approx(0.10)
    assert effect.held.error_rate == pytest.approx(0.50)
    # (0.10 − 0.50) / 0.50 = −80% → gợi ý đang cứu người.
    assert effect.error_delta == pytest.approx(-0.8)


def test_chua_du_mau_thi_bao_chua_du_mau():
    """Ngưỡng tồn tại chính vì con số rút từ vài phiên trông y như bằng chứng."""
    shown, held = _sessions(100), _sessions(3)

    effect = effectiveness.compute(
        set(shown), set(held), set(), set(), min_shown=100, min_held=20
    )

    assert not effect.enough_sample, "3 phiên đối chứng mà dám kết luận là bịa"


def test_doi_chung_khong_ai_loi_thi_delta_la_none():
    """Không có mẫu số để chia. Trả None chứ không bịa ra 100% hay chia cho 0."""
    shown, held = _sessions(100), _sessions(20)

    effect = effectiveness.compute(
        set(shown), set(held), set(shown[:5]), set(), min_shown=100, min_held=20
    )

    assert effect.held.error_rate == 0.0
    assert effect.error_delta is None


def test_dem_theo_phien_khong_theo_su_kien():
    """Một người sửa sai 5 lần vẫn là MỘT phiên gặp lỗi — `compute` nhận set nên
    trùng lặp tự triệt tiêu. Đếm theo sự kiện thì vài phiên cá biệt lái cả kết
    luận."""
    shown, held = _sessions(100), _sessions(20)
    effect = effectiveness.compute(
        set(shown), set(held), {shown[0]}, set(), min_shown=100, min_held=20
    )
    assert effect.shown.error_rate == pytest.approx(0.01)


# ─────────────────────────── Luật tự gỡ ───────────────────────────


def _effect(shown_n: int, held_n: int, shown_err: float, held_err: float):
    shown, held = _sessions(shown_n), _sessions(held_n)
    errors = set(shown[: int(shown_n * shown_err)]) | set(held[: int(held_n * held_err)])
    return effectiveness.compute(
        set(shown), set(held), errors, set(), min_shown=100, min_held=20
    )


def test_chay_du_lau_ma_khong_giam_loi_thi_tu_go():
    effect = _effect(settings.insight_effect_retire_after, 60, 0.5, 0.5)
    assert effectiveness.should_auto_retire(effect)


def test_dang_co_tac_dung_thi_khong_go():
    effect = _effect(settings.insight_effect_retire_after, 60, 0.1, 0.5)
    assert not effectiveness.should_auto_retire(effect)


def test_chua_chay_du_lau_thi_khong_go():
    """Ngưỡng cao là cố ý: gỡ nhầm một gợi ý đang tốt tệ hơn để nó chạy thêm."""
    effect = _effect(120, 30, 0.5, 0.5)
    assert not effectiveness.should_auto_retire(effect)


def test_chua_du_mau_thi_khong_go():
    """Thiếu bằng chứng KHÔNG phải bằng chứng ngược lại."""
    effect = _effect(settings.insight_effect_retire_after, 3, 0.5, 0.5)
    assert not effectiveness.should_auto_retire(effect)


# ─────────────── Kiểm định ý nghĩa thống kê (p-value) ───────────────


def test_chenh_lech_lon_tren_doi_chung_nho_khong_duoc_coi_la_tin_hieu():
    """Ca ĐÃ GẶP THẬT trên dữ liệu: delta +64.8% mà p=0.26.

    Nếu chỉ nhìn delta, cán bộ sẽ gỡ một gợi ý không hề có vấn đề. Đây là lý do
    `significant` tồn tại.
    """
    shown, held = _sessions(220), _sessions(25)
    errors = set(shown[:58]) | set(held[:4])  # 26.4% vs 16.0%

    effect = effectiveness.compute(
        set(shown), set(held), errors, set(), min_shown=100, min_held=20
    )

    assert effect.enough_sample, "đủ mẫu theo ngưỡng phiên"
    assert effect.error_delta > 0.5, "delta trông rất kêu"
    assert effect.p_value > 0.05
    assert not effect.significant, "nhưng không phân biệt được với nhiễu"


def test_chenh_lech_that_thi_qua_kiem_dinh():
    shown, held = _sessions(221), _sessions(25)
    errors = set(shown[:47]) | set(held[:10])  # 21.3% vs 40.0%

    effect = effectiveness.compute(
        set(shown), set(held), errors, set(), min_shown=100, min_held=20
    )

    assert effect.error_delta < 0
    assert effect.p_value < 0.05
    assert effect.significant


def test_chua_du_mau_thi_khong_bao_gio_significant():
    """Hai điều kiện tách bạch: qua kiểm định vẫn phải đủ mẫu mới dám kết luận."""
    shown, held = _sessions(100), _sessions(3)
    errors = set(shown[:5]) | set(held)  # 5% vs 100%, p rất nhỏ

    effect = effectiveness.compute(
        set(shown), set(held), errors, set(), min_shown=100, min_held=20
    )

    assert not effect.enough_sample
    assert not effect.significant


def test_nhanh_rong_thi_p_value_la_none_chu_khong_no():
    effect = effectiveness.compute(
        set(_sessions(100)), set(), set(), set(), min_shown=100, min_held=20
    )

    assert effect.p_value is None
    assert not effect.significant


def test_hai_nhanh_khong_ai_loi_thi_khong_co_tin_hieu():
    """se = 0 — chia cho 0 là bug, không phải 'khác biệt vô hạn'."""
    shown, held = _sessions(100), _sessions(20)

    effect = effectiveness.compute(
        set(shown), set(held), set(), set(), min_shown=100, min_held=20
    )

    assert effect.p_value is None
    assert not effect.significant


def test_con_thieu_bao_nhieu_phien_doi_chung():
    effect = effectiveness.compute(
        set(_sessions(100)), set(_sessions(8)), set(), set(), min_shown=100, min_held=20
    )
    assert effectiveness.sessions_needed(effect) == settings.insight_effect_min_held - 8

    du = effectiveness.compute(
        set(_sessions(100)), set(_sessions(30)), set(), set(), min_shown=100, min_held=20
    )
    assert effectiveness.sessions_needed(du) is None


# ─────────────────────────── Đường đầy đủ ───────────────────────────


async def _seed_approved_insight(db_session) -> FieldInsight:
    row = FieldInsight(
        procedure_id="1.004194",
        field_id="quan_he_chu_ho",
        status="approved",
        stat_prefix="100% người dân sửa lại ô này ít nhất 2 lần",
        body="Ghi đúng quan hệ thực tế.",
        examples=[],
        trigger_idle_ms=11_040,
        evidence={},
        model="test",
        reviewed_by="admin",
        reviewed_at=datetime.now(timezone.utc) - timedelta(days=7),
    )
    db_session.add(row)
    await db_session.commit()
    await db_session.refresh(row)
    return row


async def _seed_nudges(db_session, *, n: int, holdout: bool, errors: int):
    """n phiên đã đủ điều kiện hiện callout; `errors` phiên đầu gặp lỗi sau đó."""
    at = datetime.now(timezone.utc) - timedelta(days=1)
    for i in range(n):
        session_id = uuid.uuid4()
        db_session.add(
            FieldEvent(
                event_id=uuid.uuid4(),
                session_id=session_id,
                procedure_id="1.004194",
                field_id="quan_he_chu_ho",
                type="nudge_shown",
                meta={"holdout": holdout},
                created_at=at,
            )
        )
        if i < errors:
            db_session.add(
                FieldEvent(
                    event_id=uuid.uuid4(),
                    session_id=session_id,
                    procedure_id="1.004194",
                    field_id="quan_he_chu_ho",
                    type="field_error",
                    error_code="required",
                    meta={},
                    created_at=at,
                )
            )
    await db_session.commit()


async def test_api_tra_ve_hieu_qua_theo_id(client, db_session):
    row = await _seed_approved_insight(db_session)
    await _seed_nudges(db_session, n=100, holdout=False, errors=10)
    await _seed_nudges(db_session, n=20, holdout=True, errors=10)

    r = await client.get(f"{_ADMIN}/effectiveness")
    assert r.status_code == 200

    effect = r.json()[str(row.id)]
    assert effect["enoughSample"] is True
    assert effect["shown"]["sessions"] == 100
    assert effect["held"]["sessions"] == 20
    assert effect["errorDelta"] == pytest.approx(-0.8)


async def test_su_kien_truoc_luc_duyet_khong_duoc_tinh(client, db_session):
    """Trước lúc duyệt thì chưa ai thấy callout — gộp vào là tự pha loãng kết quả."""
    row = await _seed_approved_insight(db_session)
    old = datetime.now(timezone.utc) - timedelta(days=30)  # trước reviewed_at 7 ngày
    db_session.add(
        FieldEvent(
            event_id=uuid.uuid4(),
            session_id=uuid.uuid4(),
            procedure_id="1.004194",
            field_id="quan_he_chu_ho",
            type="nudge_shown",
            meta={"holdout": False},
            created_at=old,
        )
    )
    await db_session.commit()

    effect = (await client.get(f"{_ADMIN}/effectiveness")).json()[str(row.id)]
    assert effect["shown"]["sessions"] == 0


async def test_route_effectiveness_khong_bi_nuot_boi_insight_id(client, db_session):
    """`/effectiveness` phải khai TRƯỚC `/{insight_id}`, không thì thành 422."""
    r = await client.get(f"{_ADMIN}/effectiveness")
    assert r.status_code == 200, "route bị `/{insight_id}` nuốt mất"


async def test_thieu_khoa_holdout_thi_tinh_la_da_hien(client, db_session):
    """Dữ liệu cũ từ trước khi có holdout không được trôi vào nhóm đối chứng và
    làm nhóm đó trông tốt lên."""
    row = await _seed_approved_insight(db_session)
    at = datetime.now(timezone.utc) - timedelta(days=1)
    db_session.add(
        FieldEvent(
            event_id=uuid.uuid4(),
            session_id=uuid.uuid4(),
            procedure_id="1.004194",
            field_id="quan_he_chu_ho",
            type="nudge_shown",
            meta={},  # không có khoá holdout
            created_at=at,
        )
    )
    await db_session.commit()

    effect = (await client.get(f"{_ADMIN}/effectiveness")).json()[str(row.id)]
    assert effect["shown"]["sessions"] == 1
    assert effect["held"]["sessions"] == 0
