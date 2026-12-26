"""Phần QUYẾT ĐỊNH của Insights — toàn hàm thuần, test bằng số, không cần DB/LLM.

Đây là chỗ đáng test nhất của cả tính năng: nếu ngưỡng sai hoặc luật loại trừ
sai thì cán bộ ngập rác hoặc người dân không bao giờ thấy gợi ý nào — và cả hai
kiểu hỏng đó đều im lặng.
"""

import pytest

from app.services.insights.errors import InsightGenerationError
from app.services.insights.evidence import (
    Evidence,
    materially_changed,
    needs_help,
    percentile,
    stat_prefix,
    trigger_idle_ms,
)
from app.services.insights.generator import _validate_output
from app.services.insights.analyze_service import select_candidates


def ev(**kw) -> Evidence:
    base = dict(
        procedure_id="1.004194",
        field_id="quan_he_chu_ho",
        sessions_touched=200,
        p90_dwell_ms=8_000,
        avg_edit_count=1.0,
        repeat_edit_rate=0.05,
        error_rate=0.02,
        abandon_rate=0.01,
        top_error_code=None,
        window_days=90,
    )
    base.update(kw)
    return Evidence(**base)


# ───────────────────────────── percentile ─────────────────────────────


def test_percentile_khop_noi_suy_tuyen_tinh():
    # Khớp cách `percentile_cont` của Postgres tính, để đổi sang SQL sau này
    # không làm ngưỡng nhảy.
    assert percentile([10, 20, 30, 40], 0.9) == 37
    assert percentile([5], 0.9) == 5
    assert percentile([], 0.9) == 0


# ───────────────────────────── needs_help ─────────────────────────────


@pytest.mark.parametrize(
    "kw",
    [
        {"repeat_edit_rate": 0.30},
        {"error_rate": 0.25},
        {"abandon_rate": 0.10},
        {"p90_dwell_ms": 15_000},
    ],
)
def test_needs_help_bat_tung_tin_hieu_rieng_le(kw):
    """Bốn tín hiệu bắt bốn kiểu bí khác nhau — thoả BẤT KỲ cái nào là đủ."""
    assert needs_help(ev(**kw)) is True


def test_o_binh_thuong_khong_bi_lam_phien():
    assert needs_help(ev()) is False


# ──────────────────────── stat_prefix & ngưỡng ────────────────────────


def test_stat_prefix_khong_bao_gio_rong():
    assert stat_prefix(ev(p90_dwell_ms=20_000))


def test_stat_prefix_uu_tien_tin_hieu_manh_nhat():
    text = stat_prefix(ev(repeat_edit_rate=0.41, error_rate=0.30))
    assert "41%" in text and "sửa lại" in text


def test_trigger_idle_chan_hai_dau():
    # Dưới 6s là giật mình, trên 25s là quá muộn.
    assert trigger_idle_ms(ev(p90_dwell_ms=1_000)) == 6_000
    assert trigger_idle_ms(ev(p90_dwell_ms=999_999)) == 25_000
    assert trigger_idle_ms(ev(p90_dwell_ms=18_400)) == 11_040


# ───────────────────────── materially_changed ─────────────────────────


def test_chua_tung_duyet_thi_luon_sinh():
    assert materially_changed(ev(), None) is True


def test_evidence_gan_nhu_cu_thi_de_yen():
    old = ev(repeat_edit_rate=0.40).to_dict()
    assert materially_changed(ev(repeat_edit_rate=0.42), old) is False


def test_evidence_doi_nhieu_thi_sinh_lai():
    old = ev(repeat_edit_rate=0.40).to_dict()
    assert materially_changed(ev(repeat_edit_rate=0.60), old) is True


# ────────────────────────── select_candidates ─────────────────────────


def test_bo_qua_o_da_bi_tu_choi():
    """Không dí cán bộ đúng gợi ý họ vừa gạt đi — luật quan trọng nhất."""
    e = ev(repeat_edit_rate=0.5)
    picked = select_candidates(
        [e], {("1.004194", "quan_he_chu_ho"): {"rejected"}}, {}, max_per_run=10
    )
    assert picked == []


def test_bo_qua_o_dang_cho_duyet():
    e = ev(repeat_edit_rate=0.5)
    picked = select_candidates(
        [e], {("1.004194", "quan_he_chu_ho"): {"draft"}}, {}, max_per_run=10
    )
    assert picked == []


def test_da_duyet_ma_so_lieu_chua_doi_thi_de_yen():
    e = ev(repeat_edit_rate=0.50)
    picked = select_candidates(
        [e],
        {("1.004194", "quan_he_chu_ho"): {"approved"}},
        {("1.004194", "quan_he_chu_ho"): ev(repeat_edit_rate=0.49).to_dict()},
        max_per_run=10,
    )
    assert picked == []


def test_tran_max_per_run_giu_lai_o_dau_nhat():
    nhe = ev(field_id="a", repeat_edit_rate=0.31)
    nang = ev(field_id="b", repeat_edit_rate=0.9, error_rate=0.8, abandon_rate=0.5)
    picked = select_candidates([nhe, nang], {}, {}, max_per_run=1)
    assert [p.field_id for p in picked] == ["b"]


# ────────────────────────── _validate_output ──────────────────────────


def test_loai_body_chua_thong_ke():
    """BẤT BIẾN §1.3 — LLM không được sinh số. Đây là chốt thực thi."""
    with pytest.raises(InsightGenerationError, match="thống kê"):
        _validate_output({"body": "41% người dân điền sai ô này."}, ev())


def test_loai_body_chua_don_vi_thoi_gian():
    with pytest.raises(InsightGenerationError, match="thống kê"):
        _validate_output({"body": "Người dân mất 18 giây ở ô này."}, ev())


def test_van_cho_qua_du_kien_phap_ly_co_so():
    """CỐ Ý HẸP: '12 chữ số' là dữ kiện pháp lý hợp lệ, chặn luôn thì giết mất
    phần lớn gợi ý đúng."""
    out = _validate_output({"body": "Số định danh gồm đúng 12 chữ số."}, ev())
    assert "12 chữ số" in out["body"]


def test_loai_body_rong():
    with pytest.raises(InsightGenerationError, match="body"):
        _validate_output({"body": "   "}, ev())


def test_loai_body_qua_dai():
    with pytest.raises(InsightGenerationError, match="dài"):
        _validate_output({"body": "a" * 301}, ev())


def test_bo_ca_cap_khi_related_field_khong_ton_tai():
    """Trỏ vào ô không có thật thì extension không neo được — bỏ cả warning
    chứ không giữ một nửa."""
    out = _validate_output(
        {
            "body": "Ghi đúng quan hệ với chủ hộ.",
            "warning": "Cần thêm giấy tờ.",
            "relatedFieldId": "khong_ton_tai",
        },
        ev(),
    )
    assert out["related_field_id"] is None
    assert out["warning"] is None


def test_giu_related_field_hop_le():
    out = _validate_output(
        {
            "body": "Ghi đúng quan hệ với chủ hộ.",
            "warning": "Cần thêm giấy tờ chứng minh chỗ ở.",
            "relatedFieldId": "file_cho_o",
        },
        ev(),
    )
    assert out["related_field_id"] == "file_cho_o"
    assert out["warning"]


def test_citation_thieu_text_thi_bo():
    out = _validate_output({"body": "Nội dung.", "citation": {"url": "http://x"}}, ev())
    assert out["citation"] is None
