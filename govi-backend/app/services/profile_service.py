"""Tra cứu hồ sơ công dân — MOCK mô phỏng gọi sang Cơ sở dữ liệu quốc gia về
dân cư (Trung tâm dữ liệu quốc gia / VNeID).

Thực tế: sau khi người dân đăng nhập VNeID, hệ thống gọi API định danh để lấy
hồ sơ đã xác thực. Ở đây ta trả về hồ sơ mẫu theo `citizen_id` để demo full flow;
đội tích hợp thay hàm `fetch_profile` bằng lời gọi thật, GIỮ NGUYÊN shape trả về
thì extension không phải sửa.

`search_profile` được suy ra từ hồ sơ đầy đủ (quốc tịch → người nước ngoài, ngày
sinh → nhóm tuổi...) để extension gửi thẳng sang smart-search.

VÌ SAO MOCK NÀY TỒN TẠI, thay vì bỏ trống chờ có dữ liệu thật: nó chứng minh bằng
mã một điều không chứng minh được bằng lời — giao diện ĐÃ sẵn sàng nhận. Ranh giới
cố tình dựng ở đúng `fetch_profile` để khi Govi được tích hợp với Trung tâm Dữ liệu
Quốc gia thì chỉ thay thân hàm, không đụng shape, không đụng nơi gọi. Thứ còn thiếu
là quyền truy cập dữ liệu — điều kiện thể chế — chứ không phải mã nguồn.

BA RÀNG BUỘC PHẢI GIỮ khi thay bằng lời gọi thật (xem `docs/AI-SAFETY.md` §6.2b):
  1. Mặc định TẮT; chỉ chạy khi người dân chủ động đồng ý, tắt được bất cứ lúc nào.
  2. Đọc theo phiên, dùng xong bỏ. KHÔNG sinh bảng "chân dung công dân" — cùng lý do
     `policy-radar-spec` cấm lưu kết quả khớp.
  3. Thuộc tính nhạy cảm (dân tộc, tôn giáo, nhóm máu, tình trạng sức khoẻ) vẫn khoá
     cứng. Có quyền đọc không có nghĩa là được đọc.

Chừng nào còn là mock, `smart_search` CỐ Ý trả `profile_applied=False` — báo True
trên dữ liệu mô phỏng là nói quá.
"""

from __future__ import annotations

import unicodedata
from datetime import date, datetime

from app.schemas.profile import (
    BusinessRecord,
    CitizenProfile,
    DriverLicenseInfo,
    ImmigrationInfo,
    LandRecord,
    LinkedRecords,
    PersonRef,
    ProfileResponse,
    SocialInsuranceInfo,
    TaxInfo,
)
from app.schemas.search import SmartSearchProfile

_SOURCE = "Cơ sở dữ liệu quốc gia về dân cư (mô phỏng)"


# Vài persona mẫu để demo các nhánh cá nhân hoá khác nhau. Khoá = số định danh.
_PROFILES: dict[str, CitizenProfile] = {
    # 1) Người nước ngoài kết hôn với công dân Việt Nam — nhánh "yếu tố nước ngoài".
    "048290001234": CitizenProfile(
        personal_id="048290001234",
        full_name="Michael John Carter",
        other_name=None,
        date_of_birth="1990-05-14",
        gender="Nam",
        place_of_birth="Sacramento, California, Hoa Kỳ",
        birth_registration_place="Sacramento, California, Hoa Kỳ",
        hometown="California, Hoa Kỳ",
        ethnicity=None,  # người nước ngoài — CSDL không ghi dân tộc VN
        religion="Không",
        nationality="Hoa Kỳ",
        blood_type="O",
        old_id_number=None,
        id_issued_date="2023-08-01",
        id_issued_place="Cục Quản lý xuất nhập cảnh",
        id_expiry_date="2026-09-10",
        residence_status="Tạm trú",
        permanent_address=None,  # thường trú ở nước ngoài
        temporary_address="Số 12 Nguyễn Huệ, Phường Bến Nghé, Thành phố Hồ Chí Minh",
        current_address="Số 12 Nguyễn Huệ, Phường Bến Nghé, Thành phố Hồ Chí Minh",
        province="Thành phố Hồ Chí Minh",
        temporary_registration_date="2023-09-10",
        temporary_absence=None,
        residence_file_number="HCM-TT-2023-004512",
        household_head=PersonRef(
            full_name="Nguyễn Thị Lan", personal_id="079190005678", nationality="Việt Nam"
        ),
        relationship_to_head="Chồng",
        household_members=[
            PersonRef(full_name="Nguyễn Thị Lan", personal_id="079190005678", relationship="Vợ"),
        ],
        marital_status="Đã kết hôn",
        spouse=PersonRef(
            full_name="Nguyễn Thị Lan", personal_id="079190005678", nationality="Việt Nam"
        ),
        children=[],
        occupation="Chuyên viên công nghệ thông tin",
        education_level="Đại học",
        phone="0901234567",
        email="michael.carter@example.com",
        has_business=False,
    ),
    # 2) Công dân Việt Nam, chủ hộ kinh doanh, có con nhỏ — nhánh "kinh doanh".
    "001088012345": CitizenProfile(
        personal_id="001088012345",
        full_name="Trần Văn Nam",
        date_of_birth="1988-03-22",
        gender="Nam",
        place_of_birth="Thành phố Hà Nội",
        birth_registration_place="Phường Láng Hạ, Thành phố Hà Nội",
        hometown="Nam Định",
        ethnicity="Kinh",
        religion="Không",
        nationality="Việt Nam",
        blood_type="A",
        old_id_number="012345678",
        id_issued_date="2022-06-15",
        id_issued_place="Công an Thành phố Hà Nội",
        id_expiry_date="2038-03-22",
        residence_status="Thường trú",
        permanent_address="Số 45 ngõ 12 Láng Hạ, Phường Láng Hạ, Thành phố Hà Nội",
        temporary_address=None,
        current_address="Số 45 ngõ 12 Láng Hạ, Phường Láng Hạ, Thành phố Hà Nội",
        province="Thành phố Hà Nội",
        permanent_registration_date="2015-04-20",
        temporary_absence=None,
        residence_file_number="HN-TT-2015-118742",
        household_head=PersonRef(full_name="Trần Văn Nam", personal_id="001088012345"),
        relationship_to_head="Chủ hộ",
        household_members=[
            PersonRef(full_name="Lê Thị Mai", personal_id="001090033333", relationship="Vợ"),
            PersonRef(full_name="Trần Minh Khôi", personal_id="001218044444", relationship="Con"),
        ],
        marital_status="Đã kết hôn",
        father=PersonRef(full_name="Trần Văn Hùng", personal_id="001060011111"),
        mother=PersonRef(full_name="Phạm Thị Hoa", personal_id="001062022222"),
        spouse=PersonRef(full_name="Lê Thị Mai", personal_id="001090033333"),
        children=[PersonRef(full_name="Trần Minh Khôi", personal_id="001218044444")],
        occupation="Kinh doanh",
        education_level="Cao đẳng",
        phone="0987654321",
        email="nam.tran@example.com",
        has_business=True,
    ),
    # 3) Công dân Việt Nam trẻ, độc thân, đang thuê trọ — hồ sơ "phổ thông".
    "079203045678": CitizenProfile(
        personal_id="079203045678",
        full_name="Nguyễn Minh Anh",
        date_of_birth="2003-11-02",
        gender="Nữ",
        place_of_birth="Thành phố Hồ Chí Minh",
        birth_registration_place="Phường Tân Định, Thành phố Hồ Chí Minh",
        hometown="Bến Tre",
        ethnicity="Kinh",
        religion="Không",
        nationality="Việt Nam",
        blood_type="B",
        old_id_number=None,
        id_issued_date="2021-12-20",
        id_issued_place="Công an Thành phố Hồ Chí Minh",
        id_expiry_date="2028-11-02",
        residence_status="Tạm trú",
        permanent_address="Xã Giao Long, Tỉnh Bến Tre",
        temporary_address="Số 8 Trần Quang Khải, Phường Tân Định, Thành phố Hồ Chí Minh",
        current_address="Số 8 Trần Quang Khải, Phường Tân Định, Thành phố Hồ Chí Minh",
        province="Thành phố Hồ Chí Minh",
        permanent_registration_date="2003-12-01",
        temporary_registration_date="2022-09-05",
        temporary_absence="Đã khai báo tạm vắng tại nơi thường trú",
        residence_file_number="HCM-TT-2022-093311",
        household_head=PersonRef(full_name="Phạm Văn Tuấn", personal_id="079175066666"),
        relationship_to_head="Người thuê nhà",
        household_members=[],
        marital_status="Độc thân",
        father=PersonRef(full_name="Nguyễn Văn Bình", personal_id="083170077777"),
        mother=PersonRef(full_name="Võ Thị Thu", personal_id="083172088888"),
        children=[],
        occupation="Sinh viên",
        education_level="Đang học đại học",
        phone="0912000111",
        email="minhanh.nguyen@example.com",
        has_business=False,
    ),
    # 4) Sắp đến tuổi nghỉ hưu + vừa đăng ký hộ kinh doanh — nhánh "mốc đời người".
    #    Ba persona trên KHÔNG chạm mốc nào nên loại tín hiệu `su_kien_doi` của
    #    Govi Radar không có gì để diễn; persona này lấp đúng chỗ đó.
    #    Cố ý đặt ở Huế (không phải Hà Nội/TP.HCM) để không làm lệch các bài test
    #    đang đếm số hồ sơ khớp theo tỉnh.
    "046065007890": CitizenProfile(
        personal_id="046065007890",
        full_name="Lê Đình Phúc",
        date_of_birth="1965-01-10",
        gender="Nam",
        place_of_birth="Thành phố Huế",
        birth_registration_place="Phường Vĩnh Ninh, Thành phố Huế",
        hometown="Thừa Thiên Huế",
        ethnicity="Kinh",
        religion="Phật giáo",
        nationality="Việt Nam",
        blood_type="O",
        old_id_number="190876543",
        id_issued_date="2021-03-11",
        id_issued_place="Công an Thành phố Huế",
        id_expiry_date="2045-01-10",
        residence_status="Thường trú",
        permanent_address="Số 21 Lê Lợi, Phường Vĩnh Ninh, Thành phố Huế",
        current_address="Số 21 Lê Lợi, Phường Vĩnh Ninh, Thành phố Huế",
        province="Thành phố Huế",
        permanent_registration_date="1998-08-14",
        residence_file_number="HUE-TT-1998-002145",
        household_head=PersonRef(full_name="Lê Đình Phúc", personal_id="046065007890"),
        relationship_to_head="Chủ hộ",
        household_members=[
            PersonRef(full_name="Trần Thị Hạnh", personal_id="046168009012", relationship="Vợ"),
        ],
        marital_status="Đã kết hôn",
        spouse=PersonRef(full_name="Trần Thị Hạnh", personal_id="046168009012"),
        children=[],
        occupation="Kinh doanh",
        education_level="Trung cấp",
        phone="0905112233",
        email="phuc.le@example.com",
        has_business=True,
    ),
}

# Hồ sơ mặc định khi không truyền citizen_id — để demo nhánh nước ngoài nổi bật.
_DEFAULT_ID = "048290001234"


# Tra chéo CSDL chuyên ngành, khoá theo cùng số định danh. Mỗi persona chỉ có
# những nhánh hợp lý với hoàn cảnh của họ (người nước ngoài có XNC nhưng không có
# đất đai; sinh viên chỉ có BHYT...) — để dữ liệu trông như tra thật.
_LINKED: dict[str, LinkedRecords] = {
    # Người nước ngoài: có XNC + thuế/BHXH do đi làm; không sở hữu đất.
    "048290001234": LinkedRecords(
        tax=TaxInfo(
            tax_code="8412345678",
            status="Đang hoạt động",
            managing_authority="Chi cục Thuế khu vực Quận 1",
        ),
        social_insurance=SocialInsuranceInfo(
            social_insurance_number="7912345678",
            health_insurance_number="DN4790112345678",
            status="Đang tham gia",
            health_insurance_valid_until="2026-12-31",
            registered_clinic="Bệnh viện Đa khoa Sài Gòn",
        ),
        businesses=[],
        land_records=[],
        driver_license=None,
        immigration=ImmigrationInfo(
            passport_number="X12345678",
            passport_country="Hoa Kỳ",
            passport_expiry="2029-04-30",
            visa_type="LD (lao động)",
            visa_expiry="2026-09-10",
            residence_card_number="TT2023004512",
            residence_card_expiry="2026-09-10",
            last_entry_date="2025-11-18",
        ),
    ),
    # Chủ hộ kinh doanh: có hộ kinh doanh + sổ đỏ + GPLX.
    "001088012345": LinkedRecords(
        tax=TaxInfo(
            tax_code="0109876543",
            status="Đang hoạt động",
            managing_authority="Chi cục Thuế khu vực Đống Đa",
        ),
        social_insurance=SocialInsuranceInfo(
            social_insurance_number="0112233445",
            health_insurance_number="GD4010112233445",
            status="Đang tham gia",
            health_insurance_valid_until="2026-12-31",
            registered_clinic="Bệnh viện Đống Đa",
        ),
        businesses=[
            BusinessRecord(
                business_id="01A8012345",
                name="Hộ kinh doanh Trần Văn Nam",
                business_type="Hộ kinh doanh",
                address="Số 45 ngõ 12 Láng Hạ, Phường Láng Hạ, Thành phố Hà Nội",
                main_industry="Bán lẻ đồ gia dụng",
                registered_date="2019-05-08",
                status="Đang hoạt động",
            )
        ],
        land_records=[
            LandRecord(
                certificate_number="CS 04512789",
                address="Số 45 ngõ 12 Láng Hạ, Phường Láng Hạ, Thành phố Hà Nội",
                land_type="Đất ở đô thị",
                area_m2=62.5,
                ownership="Đồng sở hữu vợ chồng",
            )
        ],
        driver_license=DriverLicenseInfo(
            license_number="010088012345",
            classes=["B2"],
            issued_date="2018-07-12",
            expiry_date="2028-07-12",
            status="Còn hiệu lực",
        ),
        immigration=None,
    ),
    # Sinh viên thuê trọ: chỉ có BHYT theo diện học sinh - sinh viên.
    "079203045678": LinkedRecords(
        tax=None,
        social_insurance=SocialInsuranceInfo(
            social_insurance_number=None,
            health_insurance_number="HS4079203045678",
            status="Đang tham gia (diện học sinh - sinh viên)",
            health_insurance_valid_until="2026-09-30",
            registered_clinic="Trung tâm Y tế Quận 1",
        ),
        businesses=[],
        land_records=[],
        driver_license=DriverLicenseInfo(
            license_number="790203045678",
            classes=["A1"],
            issued_date="2022-04-05",
            expiry_date=None,  # hạng A1 không thời hạn
            status="Còn hiệu lực",
        ),
        immigration=None,
    ),
    # Sắp nghỉ hưu + hộ kinh doanh VỪA đăng ký (trong 90 ngày) -> chạm hai mốc
    # đời người của Govi Radar: nhắc chuẩn bị hồ sơ hưu và nhắc nghĩa vụ thuế
    # ban đầu sau khi đăng ký kinh doanh.
    "046065007890": LinkedRecords(
        tax=TaxInfo(
            tax_code="3301234567",
            status="Đang hoạt động",
            managing_authority="Chi cục Thuế Thành phố Huế",
        ),
        social_insurance=SocialInsuranceInfo(
            social_insurance_number="3312345678",
            health_insurance_number="HT4330123456789",
            status="Đang tham gia",
            health_insurance_valid_until="2027-06-30",
            registered_clinic="Bệnh viện Trung ương Huế",
        ),
        businesses=[
            BusinessRecord(
                business_id="33A9007890",
                name="Hộ kinh doanh Lê Đình Phúc",
                business_type="Hộ kinh doanh",
                address="Số 21 Lê Lợi, Phường Vĩnh Ninh, Thành phố Huế",
                main_industry="Dịch vụ ăn uống",
                registered_date="2026-06-20",  # mới ~1 tháng -> trong cửa sổ nhắc 90 ngày
                status="Đang hoạt động",
            )
        ],
        land_records=[
            LandRecord(
                certificate_number="CS 03398120",
                address="Số 21 Lê Lợi, Phường Vĩnh Ninh, Thành phố Huế",
                land_type="Đất ở đô thị",
                area_m2=98.0,
                ownership="Đồng sở hữu vợ chồng",
            )
        ],
        driver_license=DriverLicenseInfo(
            license_number="330065007890",
            classes=["A1", "B2"],
            issued_date="2016-05-04",
            expiry_date="2026-08-30",  # sắp hết hạn -> có thêm tín hiệu hạn giấy tờ
            status="Còn hiệu lực",
        ),
        immigration=None,
    ),
}


def _strip(text: str) -> str:
    text = (text or "").replace("đ", "d").replace("Đ", "D")
    nfkd = unicodedata.normalize("NFKD", text)
    return "".join(c for c in nfkd if not unicodedata.combining(c)).lower().strip()


def _age_group(date_of_birth: str, today: date | None = None) -> str:
    """<14: trẻ em (chưa làm căn cước); >=60: người cao tuổi; còn lại: người lớn."""
    today = today or date.today()
    try:
        dob = datetime.strptime(date_of_birth, "%Y-%m-%d").date()
    except (ValueError, TypeError):
        return "adult"
    years = today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))
    if years < 14:
        return "child"
    if years >= 60:
        return "elderly"
    return "adult"


def _derive_search_profile(p: CitizenProfile) -> SmartSearchProfile:
    """Rút gọn hồ sơ đầy đủ thành các cờ mà smart-search dùng để cá nhân hoá."""
    is_foreigner = _strip(p.nationality) not in ("viet nam", "vietnam", "vn")
    return SmartSearchProfile(
        is_foreigner=is_foreigner,
        nationality=p.nationality,
        age_group=_age_group(p.date_of_birth),
        has_business=p.has_business,
        province=p.province,
    )


def sample_citizen_ids() -> list[str]:
    """Số định danh của các persona mẫu — dùng cho "Xem thử ai sẽ nhận" ở portal.
    Khi nối CSDL thật, đây sẽ là một tập hồ sơ mẫu ẩn danh do cơ quan cung cấp."""
    return list(_PROFILES)


def fetch_profile(citizen_id: str | None = None, now: datetime | None = None) -> ProfileResponse:
    """Tra cứu hồ sơ theo số định danh. Không có/không khớp → trả hồ sơ mặc định
    (demo luôn có dữ liệu). Đội tích hợp thay thân hàm này bằng lời gọi thật."""
    key = (citizen_id or "").strip()
    if key not in _PROFILES:
        key = _DEFAULT_ID
    profile = _PROFILES[key]
    fetched_at = (now or datetime.now()).isoformat(timespec="seconds")
    return ProfileResponse(
        source=_SOURCE,
        fetched_at=fetched_at,
        # BẢN SAO SÂU, không phải object gốc: `_PROFILES`/`_LINKED` là trạng thái
        # dùng chung ở mức module. Trả thẳng object gốc thì bất kỳ ai sửa một
        # trường (service, test, hay code tương lai) cũng làm hỏng dữ liệu của
        # mọi lời gọi sau — hỏng trong im lặng và rất khó truy.
        profile=profile.model_copy(deep=True),
        linked_records=_LINKED.get(key, LinkedRecords()).model_copy(deep=True),
        search_profile=_derive_search_profile(profile),
    )
