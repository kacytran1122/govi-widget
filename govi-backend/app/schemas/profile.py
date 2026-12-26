"""Schema hồ sơ công dân — mô phỏng dữ liệu lấy từ Cơ sở dữ liệu quốc gia về
dân cư (VNeID / Trung tâm dữ liệu quốc gia).

`CitizenProfile` bám theo **Điều 9 Luật Căn cước 2023** (Luật số 26/2023/QH15,
hiệu lực 01/7/2024) — điều này liệt kê **26 nhóm thông tin** trong CSDL quốc gia
về dân cư. Các trường cư trú bổ sung lấy theo **Luật Cư trú 2020**.

Số khoản ghi ở từng nhóm dưới đây là số thứ tự trong Điều 9 (đã đối chiếu văn
bản, không phải ước lượng).

LƯU Ý PHÁP LÝ:
- **Nghề nghiệp, trình độ học vấn KHÔNG còn** trong Điều 9 Luật Căn cước 2023
  (Luật Căn cước công dân 2014 có, luật mới đã bỏ). Ta vẫn giữ 2 trường này
  nhưng đánh dấu rõ là nguồn khác, không phải CSDL dân cư.
- **Dữ liệu sinh trắc (ảnh khuôn mặt, vân tay, mống mắt, ADN, giọng nói) thuộc
  Điều 15 — Cơ sở dữ liệu CĂN CƯỚC**, là CSDL khác. Ta cố ý không lấy.

Giữ cấu trúc PHẲNG (không lồng nhiều tầng) cho gần với API định danh thật và để
extension đọc thẳng `profile.fullName`, `profile.province`... không phải map lại.

`ProfileResponse.search_profile` là bản rút gọn (khớp `SmartSearchProfile`) mà
extension gửi thẳng sang `/ai/smart-search` để cá nhân hoá kết quả.
"""

from app.schemas.common import CamelModel
from app.schemas.search import SmartSearchProfile


class PersonRef(CamelModel):
    """Tham chiếu nhân thân (cha/mẹ/vợ/chồng/con/chủ hộ) — Điều 9 khoản 15, 23."""

    full_name: str
    personal_id: str | None = None  # số định danh cá nhân
    nationality: str | None = None
    relationship: str | None = None  # quan hệ (dùng cho thành viên hộ gia đình)


class CitizenProfile(CamelModel):
    # ── Nhân thân cơ bản (Điều 9, khoản 1-12) ────────────────────────────
    full_name: str  # k.1  họ, chữ đệm và tên khai sinh
    other_name: str | None = None  # k.2  tên gọi khác
    personal_id: str  # k.3  số định danh cá nhân (12 chữ số)
    date_of_birth: str  # k.4  yyyy-mm-dd
    gender: str  # k.5  Nam | Nữ
    place_of_birth: str | None = None  # k.6  nơi sinh
    birth_registration_place: str | None = None  # k.7  nơi đăng ký khai sinh
    hometown: str | None = None  # k.8  quê quán
    ethnicity: str | None = None  # k.9  dân tộc
    religion: str | None = None  # k.10 tôn giáo
    nationality: str  # k.11 quốc tịch
    blood_type: str | None = None  # k.12 nhóm máu

    # ── Giấy tờ tuỳ thân (Điều 9, khoản 13-14) ───────────────────────────
    old_id_number: str | None = None  # k.13 số CMND 09 số
    id_issued_date: str | None = None  # k.14 ngày cấp thẻ căn cước
    id_issued_place: str | None = None  # k.14 nơi cấp
    id_expiry_date: str | None = None  # k.14 thời hạn sử dụng

    # ── Quan hệ nhân thân (Điều 9, khoản 15) ─────────────────────────────
    father: PersonRef | None = None  # k.15
    mother: PersonRef | None = None  # k.15
    spouse: PersonRef | None = None  # k.15
    children: list[PersonRef] = []  # k.15
    legal_representative: PersonRef | None = None  # k.15 người đại diện hợp pháp

    # ── Cư trú (Điều 9, khoản 16-20; chi tiết theo Luật Cư trú 2020) ──────
    permanent_address: str | None = None  # k.16 nơi thường trú
    temporary_address: str | None = None  # k.17 nơi tạm trú
    current_address: str | None = None  # k.18 nơi ở hiện tại
    temporary_absence: str | None = None  # k.19 tình trạng khai báo tạm vắng
    residence_file_number: str | None = None  # k.20 số hồ sơ cư trú
    # Dưới đây KHÔNG nằm trong Điều 9 — lấy theo Luật Cư trú 2020 / tiện dùng:
    residence_status: str | None = None  # Thường trú | Tạm trú | Lưu trú
    permanent_registration_date: str | None = None  # ngày đăng ký thường trú
    temporary_registration_date: str | None = None  # ngày đăng ký tạm trú
    province: str | None = None  # tỉnh/thành thường trú (tách sẵn để lọc)

    # ── Hôn nhân & hộ gia đình (Điều 9, khoản 21-23) ─────────────────────
    marital_status: str | None = None  # k.21 tình trạng hôn nhân
    relationship_to_head: str | None = None  # k.22 mối quan hệ với chủ hộ
    household_head: PersonRef | None = None  # k.23 chủ hộ
    household_members: list[PersonRef] = []  # ngoài Điều 9 — liên kết hộ, tiện dùng

    # ── Tình trạng sống (Điều 9, khoản 24) ───────────────────────────────
    date_of_death: str | None = None  # k.24 ngày chết/mất tích (None = còn sống)

    # ── Liên hệ (Điều 9, khoản 25-26) ────────────────────────────────────
    phone: str | None = None  # k.25 số thuê bao di động
    email: str | None = None  # k.26 địa chỉ thư điện tử

    # ── NGOÀI Điều 9 Luật Căn cước 2023 ──────────────────────────────────
    # Luật Căn cước công dân 2014 có 2 trường này, luật 2023 ĐÃ BỎ khỏi CSDL dân
    # cư. Giữ lại vì hữu ích cho gợi ý thủ tục, nhưng phải hiểu là nguồn khác
    # (khai báo/CSDL chuyên ngành), không phải tra từ CSDL quốc gia về dân cư.
    occupation: str | None = None  # nghề nghiệp
    education_level: str | None = None  # trình độ học vấn

    # ── Bổ trợ ngoài CSDL dân cư (tra chéo CSDL đăng ký kinh doanh) ───────
    has_business: bool = False  # đang là chủ hộ kinh doanh


# ─────────────────────────────────────────────────────────────────────────
# Tra chéo CSDL chuyên ngành. KHÔNG thuộc CSDL quốc gia về dân cư — Trung tâm
# dữ liệu quốc gia liên thông sang từng CSDL riêng (thuế, BHXH, đất đai, đăng ký
# kinh doanh, xuất nhập cảnh) rồi gộp lại. Tách khối riêng để rõ nguồn gốc và
# để sau này bật/tắt từng nguồn theo quyền được cấp.
#
# CỐ Ý KHÔNG có dữ liệu sinh trắc (ảnh khuôn mặt, vân tay, mống mắt, ADN, giọng
# nói) — đó là **Điều 15 Luật Căn cước 2023, thuộc Cơ sở dữ liệu CĂN CƯỚC**, một
# CSDL khác. Không cần cho việc tra thủ tục và không nên đi kèm payload tìm kiếm.
# ─────────────────────────────────────────────────────────────────────────


class TaxInfo(CamelModel):
    """CSDL ngành Thuế."""

    tax_code: str | None = None  # mã số thuế cá nhân
    status: str | None = None  # Đang hoạt động | Ngừng hoạt động
    managing_authority: str | None = None  # cơ quan thuế quản lý


class SocialInsuranceInfo(CamelModel):
    """CSDL Bảo hiểm xã hội Việt Nam."""

    social_insurance_number: str | None = None  # số sổ BHXH
    health_insurance_number: str | None = None  # mã số thẻ BHYT
    status: str | None = None  # Đang tham gia | Bảo lưu | Chưa tham gia
    health_insurance_valid_until: str | None = None
    registered_clinic: str | None = None  # nơi khám chữa bệnh ban đầu


class BusinessRecord(CamelModel):
    """CSDL quốc gia về đăng ký doanh nghiệp / hộ kinh doanh."""

    business_id: str | None = None  # mã số hộ kinh doanh / doanh nghiệp
    name: str | None = None
    business_type: str | None = None  # Hộ kinh doanh | Doanh nghiệp
    address: str | None = None
    main_industry: str | None = None  # ngành nghề chính
    registered_date: str | None = None
    status: str | None = None  # Đang hoạt động | Tạm ngừng


class LandRecord(CamelModel):
    """CSDL quốc gia về đất đai."""

    certificate_number: str | None = None  # số giấy chứng nhận QSDĐ
    address: str | None = None
    land_type: str | None = None  # đất ở đô thị, đất nông nghiệp...
    area_m2: float | None = None
    ownership: str | None = None  # Sở hữu riêng | Đồng sở hữu


class DriverLicenseInfo(CamelModel):
    """CSDL Giấy phép lái xe (Cục Đường bộ)."""

    license_number: str | None = None
    classes: list[str] = []  # hạng: A1, B1, B2...
    issued_date: str | None = None
    expiry_date: str | None = None
    status: str | None = None  # Còn hiệu lực | Hết hạn


class ImmigrationInfo(CamelModel):
    """CSDL Xuất nhập cảnh — chỉ có với người nước ngoài."""

    passport_number: str | None = None
    passport_country: str | None = None
    passport_expiry: str | None = None
    visa_type: str | None = None  # DN, LD, TT...
    visa_expiry: str | None = None
    residence_card_number: str | None = None  # số thẻ tạm trú
    residence_card_expiry: str | None = None
    last_entry_date: str | None = None


class LinkedRecords(CamelModel):
    """Gộp kết quả tra chéo. Mỗi nhánh None/rỗng = không có dữ liệu hoặc không
    được cấp quyền tra."""

    tax: TaxInfo | None = None
    social_insurance: SocialInsuranceInfo | None = None
    businesses: list[BusinessRecord] = []
    land_records: list[LandRecord] = []
    driver_license: DriverLicenseInfo | None = None
    immigration: ImmigrationInfo | None = None


class ProfileResponse(CamelModel):
    source: str  # nguồn dữ liệu (để hiển thị: "Cơ sở dữ liệu quốc gia về dân cư")
    fetched_at: str  # thời điểm tra cứu (ISO)
    profile: CitizenProfile  # CSDL quốc gia về dân cư
    linked_records: LinkedRecords  # tra chéo CSDL chuyên ngành
    search_profile: SmartSearchProfile  # bản rút gọn để cá nhân hoá tìm kiếm
