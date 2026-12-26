"""Tín hiệu `su_kien_doi` — mốc đời người suy từ hồ sơ.

NGUYÊN TẮC CHỌN MỐC: chỉ cài mốc suy được CHẮC CHẮN từ dữ liệu đang có.

Mốc "con đủ 6 tuổi vào lớp 1" hấp dẫn nhưng `PersonRef` (quan hệ nhân thân)
KHÔNG có ngày sinh. Suy tuổi con từ số định danh là phỏng đoán, và phỏng đoán về
pháp luật là thứ dự án này cấm — nên mốc đó chưa cài, chờ nguồn dữ liệu thật.
Xem docs/policy-radar-spec.md §11.
"""

from __future__ import annotations

from datetime import date

from app.schemas.profile import ProfileResponse
from app.schemas.radar import Signal
from app.services.radar.vocabulary import parse_date, years_between

# ─────────────────────────────────────────────────────────────────────────
# ⚠️ CẦN ĐỐI CHIẾU VĂN BẢN TRƯỚC KHI LÊN THẬT
#
# Bộ luật Lao động 2019 Điều 169 quy định tuổi nghỉ hưu TĂNG DẦN THEO LỘ TRÌNH
# (mỗi năm thêm vài tháng), không phải một con số cố định. Bảng dưới đây là mốc
# ĐÍCH của lộ trình, dùng tạm để logic chạy được và test được.
#
# Trước khi đưa vào sản xuất phải thay bằng bảng tra theo năm + giới tính, có
# trích dẫn điều khoản. Cờ dưới đây tồn tại để test bắt buộc phải nhìn thấy nó.
# ─────────────────────────────────────────────────────────────────────────
RETIREMENT_AGE: dict[str, int] = {"Nam": 62, "Nữ": 60}
RETIREMENT_AGE_NEEDS_VERIFICATION = True

# Nhắc trước bao lâu (năm) so với tuổi nghỉ hưu.
RETIREMENT_LEAD_YEARS = 1

# Tuổi bắt buộc phải có thẻ căn cước.
# ⚠️ CẦN ĐỐI CHIẾU: Luật Căn cước 2023 quy định độ tuổi cấp thẻ.
ID_CARD_MIN_AGE = 14

# Cửa sổ coi là "hộ kinh doanh vừa đăng ký".
NEW_BUSINESS_WINDOW_DAYS = 90

# ─────────────────────────────────────────────────────────────────────────
# VÌ SAO CẢ BA TÍN HIỆU Ở ĐÂY ĐỀU `procedure=None`
#
# Trước đây cả ba trỏ về `https://dichvucong.gov.vn` trần — đúng tên miền nhưng
# là TRANG CHỦ, không dẫn tới thủ tục nào. Người dân bấm "Làm ngay" rồi đáp
# xuống trang chủ cổng và phải tự đi tìm: tệ hơn không có nút, vì nút hứa một
# việc nó không làm được.
#
# Muốn có nút thì phải có `ma_thu_tuc` CÓ FORM trong `forms.js`. Đối chiếu với
# 135 form hiện có thì cả ba đều chưa có:
#   • cấp thẻ căn cước    -> không có form căn cước nào
#   • thủ tục thuế ban đầu -> chỉ có khai thuế TTĐB/GTGT, không phải nghĩa vụ
#                             ban đầu của hộ mới đăng ký
#   • hồ sơ hưởng lương hưu -> 2.000605 chỉ dành cho CÁN BỘ XÃ, sai đối tượng
#
# Có mã đã đối chiếu thì điền vào `LinkedProcedure(ma_thu_tuc=...)`, extension
# tự ghép đường dẫn. `tests/test_radar_procedure_codes.py` chốt mọi mã phát ra
# đều phải có form.
# ─────────────────────────────────────────────────────────────────────────


def build_life_event_signals(resp: ProfileResponse, today: date | None = None) -> list[Signal]:
    """Suy các mốc đời người từ hồ sơ -> danh sách thẻ."""
    today = today or date.today()
    p = resp.profile

    # Người đã mất thì không bao giờ nhắc thủ tục cho họ. Chốt chặn đặt ĐẦU TIÊN
    # để không nhánh nào bên dưới lọt qua được.
    if parse_date(p.date_of_death) is not None:
        return []

    dob = parse_date(p.date_of_birth)
    age = years_between(dob, today) if dob else None

    signals: list[Signal] = []
    signals += _missing_id_card(p, age)
    signals += _newly_registered_business(resp, today)
    signals += _approaching_retirement(p, age)
    return signals


def _missing_id_card(p, age: int | None) -> list[Signal]:
    """Đủ tuổi mà hồ sơ chưa ghi nhận thẻ căn cước nào."""
    if age is None or age < ID_CARD_MIN_AGE or p.id_issued_date:
        return []
    return [
        Signal(
            slug="su_kien:chua_co_the_can_cuoc",
            kind="su_kien_doi",
            urgency="thong_tin",
            title="Bạn đã đủ tuổi làm thẻ căn cước",
            detail=(
                "Hồ sơ của bạn chưa ghi nhận thẻ căn cước nào. "
                "Làm thủ tục cấp thẻ căn cước để thuận tiện cho mọi giao dịch hành chính."
            ),
            why=[f"bạn {age} tuổi và hồ sơ chưa ghi nhận thẻ căn cước"],
            procedure=None,  # chưa có form khớp trong forms.js — xem ghi chú đầu file
        )
    ]


def _newly_registered_business(resp: ProfileResponse, today: date) -> list[Signal]:
    """Hộ kinh doanh/doanh nghiệp vừa đăng ký -> nhắc nghĩa vụ thuế ban đầu."""
    out: list[Signal] = []
    for biz in resp.linked_records.businesses:
        registered = parse_date(biz.registered_date)
        if registered is None:
            continue
        age_days = (today - registered).days
        if not 0 <= age_days <= NEW_BUSINESS_WINDOW_DAYS:
            continue
        name = biz.business_type or "Cơ sở kinh doanh"
        out.append(
            Signal(
                slug=f"su_kien:ho_kinh_doanh_moi:{biz.business_id or registered.isoformat()}",
                kind="su_kien_doi",
                urgency="thong_tin",
                title="Bạn vừa đăng ký kinh doanh — còn vài việc cần làm",
                detail=(
                    "Sau khi đăng ký, cơ sở kinh doanh cần thực hiện nghĩa vụ thuế "
                    "ban đầu và kiểm tra xem ngành nghề có cần giấy phép con hay không."
                ),
                why=[
                    f"{name} đăng ký ngày {registered.strftime('%d/%m/%Y')} ({age_days} ngày trước)"
                ],
                procedure=None,  # chưa có form khớp trong forms.js — xem ghi chú đầu file
            )
        )
    return out


def _approaching_retirement(p, age: int | None) -> list[Signal]:
    """Sắp tới tuổi nghỉ hưu -> nhắc chuẩn bị hồ sơ hưởng lương hưu."""
    if age is None:
        return []
    target = RETIREMENT_AGE.get(p.gender or "")
    if target is None:
        return []
    years_to_go = target - age
    if not 0 <= years_to_go <= RETIREMENT_LEAD_YEARS:
        return []
    return [
        Signal(
            slug="su_kien:sap_den_tuoi_huu",
            kind="su_kien_doi",
            urgency="thong_tin",
            title="Bạn sắp đến tuổi nghỉ hưu",
            detail=(
                "Chuẩn bị hồ sơ hưởng lương hưu trước để không gián đoạn thu nhập. "
                "Nên kiểm tra sớm quá trình đóng bảo hiểm xã hội của mình."
            ),
            why=[f"bạn {age} tuổi, tuổi nghỉ hưu áp dụng là {target}"],
            source_caveat=(
                "Tuổi nghỉ hưu tăng dần theo lộ trình của Bộ luật Lao động — "
                "vui lòng đối chiếu với cơ quan bảo hiểm xã hội."
            ),
            procedure=None,  # chưa có form khớp trong forms.js — xem ghi chú đầu file
        )
    ]
