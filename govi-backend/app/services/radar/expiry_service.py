"""Tín hiệu `han_giay_to` — giấy tờ sắp/đã hết hạn.

Loại tín hiệu rẻ nhất mà giá trị cảm nhận cao nhất: KHÔNG cần soạn chính sách
nào, có dữ liệu là có thẻ.

Cũng là loại DUY NHẤT vô hiệu hoá cache tất định được: ngày hết hạn biết trước
nên tính được chính xác ngày thẻ đổi bậc khẩn cấp (`next_transition_on`), khỏi
phải đoán TTL hay quét định kỳ.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, timedelta

from app.schemas.common import Citation
from app.schemas.profile import ProfileResponse
from app.schemas.radar import LinkedProcedure, Signal
from app.services.radar.vocabulary import days_until, parse_date

# Bậc nhắc: 90 / 30 / 7 ngày. Ngoài 90 ngày thì im lặng — nhắc quá sớm cũng là
# làm phiền, và làm người dân quen bỏ qua thẻ Radar.
BAND_SOM = 90
BAND_KHAN = 30
BAND_GAP = 7

def urgency_for(days_left: int) -> str | None:
    """Ngày còn lại -> bậc khẩn cấp. None = chưa tới lúc nhắc."""
    if days_left < 0:
        return "qua_han"
    if days_left <= BAND_GAP:
        return "gap"
    if days_left <= BAND_KHAN:
        return "khan"
    if days_left <= BAND_SOM:
        return "som"
    return None


def next_transition_on(expiry: date, days_left: int) -> date | None:
    """Ngày thẻ đổi bậc tiếp theo — mốc để cache tới ĐÚNG ngày đó.

    Quá hạn rồi thì không còn mốc nào nữa (None): thẻ giữ nguyên bậc `qua_han`.
    """
    if days_left < 0:
        return None
    if days_left > BAND_SOM:
        return expiry - timedelta(days=BAND_SOM)
    if days_left > BAND_KHAN:
        return expiry - timedelta(days=BAND_KHAN)
    if days_left > BAND_GAP:
        return expiry - timedelta(days=BAND_GAP)
    return expiry + timedelta(days=1)  # ngày đầu tiên bị coi là quá hạn


@dataclass(frozen=True)
class _ExpiryRule:
    key: str  # đoạn giữa của slug — phải ỔN ĐỊNH, đừng đổi khi sửa câu chữ
    doc_label: str  # tên giấy tờ, dùng trong câu "vì sao"
    title: str
    action: str  # việc cần làm, ghép vào `detail`
    consequence: str  # hệ quả nếu để quá hạn — chỉ hiện khi đã quá hạn
    getter: Callable[[ProfileResponse], str | None]
    citation: Citation | None = None
    # Mã thủ tục để Govi mở thẳng form. CHỈ điền khi mã đã được đối chiếu và
    # CÓ form trong `forms.js` (test `test_radar_procedure_codes.py` chốt điều
    # này). Để trống thì thẻ không hiện nút "Làm ngay" — thà không có nút còn
    # hơn có nút mở nhầm form, và cũng thà không có nút còn hơn nút đá người
    # dân ra trang chủ cổng rồi bỏ mặc họ tự tìm.
    ma_thu_tuc: str | None = None


def _si(resp: ProfileResponse, attr: str) -> str | None:
    si = resp.linked_records.social_insurance
    return getattr(si, attr) if si else None


def _immi(resp: ProfileResponse, attr: str) -> str | None:
    im = resp.linked_records.immigration
    return getattr(im, attr) if im else None


def _license(resp: ProfileResponse, attr: str) -> str | None:
    dl = resp.linked_records.driver_license
    return getattr(dl, attr) if dl else None


# Thứ tự khai = thứ tự hiển thị khi hai thẻ cùng số ngày còn lại (sort ổn định).
RULES: tuple[_ExpiryRule, ...] = (
    _ExpiryRule(
        key="the_can_cuoc",
        doc_label="Thẻ căn cước",
        title="Thẻ căn cước của bạn sắp hết hạn",
        action="Làm thủ tục cấp đổi thẻ căn cước trước ngày hết hạn.",
        consequence=(
            "Thẻ căn cước hết hạn sẽ không dùng được cho giao dịch hành chính, "
            "ngân hàng và các thủ tục cần xuất trình giấy tờ tuỳ thân."
        ),
        getter=lambda r: r.profile.id_expiry_date,
    ),
    _ExpiryRule(
        key="thi_thuc",
        doc_label="Thị thực",
        title="Thị thực của bạn sắp hết hạn",
        action="Làm thủ tục gia hạn thị thực hoặc xin cấp thị thực mới.",
        consequence="Ở lại quá thời hạn thị thực là cư trú bất hợp pháp và có thể bị xử phạt.",
        getter=lambda r: _immi(r, "visa_expiry"),
    ),
    _ExpiryRule(
        key="the_tam_tru",
        doc_label="Thẻ tạm trú",
        title="Thẻ tạm trú của bạn sắp hết hạn",
        action="Làm thủ tục gia hạn thẻ tạm trú.",
        consequence="Thẻ tạm trú hết hạn khiến việc cư trú không còn hợp pháp.",
        getter=lambda r: _immi(r, "residence_card_expiry"),
        ma_thu_tuc="1.002755",  # Gia hạn tạm trú — đã đối chiếu, có form
    ),
    _ExpiryRule(
        key="ho_chieu",
        doc_label="Hộ chiếu",
        title="Hộ chiếu của bạn sắp hết hạn",
        action="Liên hệ cơ quan cấp hộ chiếu của quốc gia bạn mang quốc tịch.",
        consequence="Hộ chiếu hết hạn ảnh hưởng tới việc gia hạn thị thực và xuất nhập cảnh.",
        getter=lambda r: _immi(r, "passport_expiry"),
    ),
    _ExpiryRule(
        key="gplx",
        doc_label="Giấy phép lái xe",
        title="Giấy phép lái xe của bạn sắp hết hạn",
        action="Làm thủ tục đổi giấy phép lái xe.",
        consequence="Lái xe khi giấy phép đã hết hạn có thể bị xử phạt hành chính.",
        getter=lambda r: _license(r, "expiry_date"),
    ),
    _ExpiryRule(
        key="bhyt",
        doc_label="Thẻ bảo hiểm y tế",
        title="Thẻ bảo hiểm y tế của bạn sắp hết hạn",
        action="Gia hạn thẻ bảo hiểm y tế để không gián đoạn quyền lợi khám chữa bệnh.",
        consequence=(
            "Thẻ hết hạn thì chi phí khám chữa bệnh sẽ không được quỹ bảo hiểm y tế "
            "chi trả, và có thể phải chờ đủ thời gian tham gia lại."
        ),
        getter=lambda r: _si(r, "health_insurance_valid_until"),
    ),
)


def build_expiry_signals(resp: ProfileResponse, today: date | None = None) -> list[Signal]:
    """Quét mọi ngày hết hạn trong hồ sơ -> danh sách thẻ, gấp nhất lên đầu."""
    today = today or date.today()
    signals: list[Signal] = []

    for rule in RULES:
        expiry = parse_date(rule.getter(resp))
        if expiry is None:
            continue  # không có ngày, hoặc dữ liệu bẩn -> bỏ qua trong im lặng
        days_left = days_until(expiry, today)
        urgency = urgency_for(days_left)
        if urgency is None:
            continue  # còn xa, chưa nhắc

        shown = expiry.strftime("%d/%m/%Y")
        if urgency == "qua_han":
            why = [f"{rule.doc_label} đã hết hạn ngày {shown} ({-days_left} ngày trước)"]
            detail = f"{rule.action} {rule.consequence}"
        else:
            why = [f"{rule.doc_label} hết hạn ngày {shown} (còn {days_left} ngày)"]
            detail = rule.action

        signals.append(
            Signal(
                # Ngày hết hạn nằm trong slug: gia hạn xong là sinh thẻ MỚI, không
                # bị bộ chống-nhắc-trùng nuốt mất.
                slug=f"han:{rule.key}:{expiry.isoformat()}",
                kind="han_giay_to",
                urgency=urgency,
                title=rule.title,
                detail=detail,
                why=why,
                deadline=expiry,
                days_left=days_left,
                citations=[rule.citation] if rule.citation else [],
                procedure=(
                    LinkedProcedure(ma_thu_tuc=rule.ma_thu_tuc, label=rule.action)
                    if rule.ma_thu_tuc
                    else None
                ),
                next_transition_on=next_transition_on(expiry, days_left),
            )
        )

    # Ít ngày còn lại lên trước; quá hạn (số âm) tự nhiên lên đầu. `sorted` ổn
    # định nên thẻ cùng hạn giữ nguyên thứ tự khai trong RULES.
    return sorted(signals, key=lambda s: s.days_left)
