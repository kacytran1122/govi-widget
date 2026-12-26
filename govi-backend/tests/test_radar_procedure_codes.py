"""Mọi `maThuTuc` Radar phát ra đều phải CÓ FORM trong catalog.

Vì sao cần chốt bằng test chứ không bằng kỷ luật: thẻ Radar hứa "Govi mở sẵn
form đúng thủ tục". Mã không có form thì extension rơi xuống `ui.unsupported()`
— người dân bấm nút xong nhận về một khung trống. Hỏng trong im lặng: không
exception, không log, chỉ là một lời hứa không được giữ.

Nguồn sự thật là `app/data/forms.json` (bản đồng bộ của `forms.js` bên
extension). Ai thêm `_ExpiryRule` hay mốc đời người trỏ vào mã lạ là bài này đỏ
ngay, trước khi ra tới người dùng.
"""

import json
from datetime import date
from pathlib import Path

from app.services.profile_service import fetch_profile
from app.services.radar.expiry_service import RULES, build_expiry_signals
from app.services.radar.life_event_service import build_life_event_signals

FORMS_JSON = Path(__file__).resolve().parents[1] / "app" / "data" / "forms.json"

# Cùng bộ hồ sơ demo với tests/test_radar_api.py — phủ cả ba dạng người dùng.
CITIZENS = ("048290001234", "001088012345", "079203045678")
AS_OF = date(2026, 7, 18)


def catalog() -> dict:
    return json.loads(FORMS_JSON.read_text(encoding="utf-8"))


def test_catalog_is_readable_and_non_trivial():
    """Nếu catalog rỗng/hỏng thì mọi bài dưới sẽ 'đạt' một cách vô nghĩa."""
    forms = catalog()
    assert isinstance(forms, dict)
    assert len(forms) > 100, f"catalog chỉ có {len(forms)} form — nghi đọc nhầm file"


def test_every_expiry_rule_code_has_a_form():
    """Kiểm ngay trên bảng luật, không phụ thuộc hồ sơ nào kích hoạt được."""
    forms = catalog()
    for rule in RULES:
        if rule.ma_thu_tuc is None:
            continue  # cố ý để trống -> thẻ không có nút, hợp lệ
        assert rule.ma_thu_tuc in forms, (
            f"luật {rule.key!r} trỏ mã {rule.ma_thu_tuc!r} không có form. "
            "Hoặc thêm form vào forms.js, hoặc bỏ mã để thẻ không hiện nút."
        )


def test_emitted_signals_never_reference_a_missing_form():
    """Đường đầu-cuối: chạy thật trên cả ba hồ sơ, soi mã thực sự phát ra."""
    forms = catalog()
    for cid in CITIZENS:
        profile = fetch_profile(cid)
        signals = build_expiry_signals(profile, today=AS_OF)
        signals += build_life_event_signals(profile, today=AS_OF)
        for s in signals:
            ma = s.procedure.ma_thu_tuc if s.procedure else None
            if ma is None:
                continue
            assert ma in forms, f"{cid}: thẻ {s.slug!r} trỏ mã {ma!r} không có form"


def test_hardcoded_signals_never_carry_a_url():
    """Backend KHÔNG được tự quyết cổng — chỉ extension biết người dân đang ở
    giao diện nào. Một `url` lọt vào đây là quay lại đúng lỗi cũ: link cứng
    trỏ trang chủ, hoặc trỏ nhầm sang cổng khác với cổng đang mở."""
    for cid in CITIZENS:
        profile = fetch_profile(cid)
        signals = build_expiry_signals(profile, today=AS_OF)
        signals += build_life_event_signals(profile, today=AS_OF)
        for s in signals:
            if s.procedure is None:
                continue
            assert s.procedure.url is None, (
                f"{cid}: thẻ {s.slug!r} mang sẵn url {s.procedure.url!r}. "
                "Để extension ghép từ maThuTuc (radar.js:procedureUrl)."
            )


def test_signal_with_procedure_always_has_a_code():
    """Có nút thì phải có mã. `procedure` chỉ mang nhãn mà không mã là nút
    không bấm đi đâu được — trạng thái vô nghĩa, chặn từ đây."""
    for cid in CITIZENS:
        profile = fetch_profile(cid)
        signals = build_expiry_signals(profile, today=AS_OF)
        signals += build_life_event_signals(profile, today=AS_OF)
        for s in signals:
            if s.procedure is None:
                continue
            assert s.procedure.ma_thu_tuc, f"{cid}: thẻ {s.slug!r} có nút nhưng không có mã"


def test_temporary_residence_card_links_to_renewal_form():
    """Ca đã đối chiếu: thẻ tạm trú sắp hết hạn -> `1.002755 Gia hạn tạm trú`.

    Ghim lại để nếu ai đó gỡ mã đi thì phải cố ý, chứ không trôi mất trong một
    lần refactor."""
    forms = catalog()
    profile = fetch_profile("048290001234")  # người nước ngoài, có thẻ tạm trú
    signals = build_expiry_signals(profile, today=AS_OF)

    card = next((s for s in signals if s.slug.startswith("han:the_tam_tru:")), None)
    assert card is not None, "hồ sơ này phải sinh thẻ 'thẻ tạm trú sắp hết hạn'"
    assert card.procedure is not None
    assert card.procedure.ma_thu_tuc == "1.002755"
    # `forms.json` dùng khoá `title` (scripts/sync-forms-catalog.mjs đổi tên từ
    # `procedure` của forms.js) — đừng đọc nhầm sang `procedure`.
    assert forms["1.002755"]["title"] == "Gia hạn tạm trú"
