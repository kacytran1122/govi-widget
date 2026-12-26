"""Từ vựng thuộc tính — hợp đồng giữa VĂN BẢN LUẬT và HỒ SƠ CÔNG DÂN.

Predicate của chính sách chỉ được nói bằng những tên trong `ATTRIBUTES`. Từ vựng
ĐÓNG vì ba lý do (docs/policy-radar-spec.md §3.2):

1. Biên dịch được thành truy vấn cho đường đẩy về sau.
2. Cán bộ duyệt đọc hiểu được; thanh tra rà được chính sách nào chạm dữ liệu nào.
3. Chặn LLM bịa điều kiện — không ánh xạ được thì phải báo cáo, không được sáng tạo.

BẤT BIẾN NỀN — **vắng khoá = KHÔNG BIẾT**. Không bao giờ gán `None` cho một
thuộc tính: `None` sẽ bị predicate hiểu nhầm thành một giá trị. Thiếu dữ liệu thì
bỏ hẳn khoá đi, để logic ba giá trị trả `unknown`.

CHỐT CHẶN AN TOÀN:
- Thuộc tính CẤM (nhóm máu, sinh trắc) đơn giản là KHÔNG TỒN TẠI ở đây, nên
  không ai dùng được bằng bất kỳ cách nào.
- Thuộc tính NHẠY CẢM (dân tộc, tôn giáo) có mặt nhưng `LOCKED` -> chính sách
  chạm tới sẽ bị buộc duyệt nâng cao (§3.3).
"""

from __future__ import annotations

import unicodedata
from dataclasses import dataclass
from datetime import date, datetime
from enum import StrEnum
from typing import Any

from app.schemas.profile import ProfileResponse


class Kind(StrEnum):
    """Kiểu quyết định toán tử nào hợp lệ (validator dùng để chặn `gte` trên chữ)."""

    NUMBER = "number"
    TEXT = "text"
    BOOL = "bool"
    TEXT_LIST = "text_list"


class Sensitivity(StrEnum):
    NORMAL = "normal"
    LOCKED = "locked"  # dùng được nhưng buộc duyệt nâng cao + ghi sổ kiểm toán


@dataclass(frozen=True)
class AttributeSpec:
    name: str
    kind: Kind
    label: str  # nhãn tiếng Việt — PredicateBuilder ở portal render bằng cái này
    sensitivity: Sensitivity = Sensitivity.NORMAL
    note: str | None = None  # cảnh báo nguồn, hiện lên thẻ cho người dân


def _spec(name: str, kind: Kind, label: str, **kw: Any) -> AttributeSpec:
    return AttributeSpec(name=name, kind=kind, label=label, **kw)


# Toán tử hợp lệ theo kiểu — nguồn sự thật cho CẢ validator lẫn bộ chọn ở portal.
# Nhờ bảng này cán bộ pháp chế không bao giờ chọn được `lớn hơn` cho một ô chữ.
OPERATORS_BY_KIND: dict[Kind, tuple[str, ...]] = {
    Kind.NUMBER: ("eq", "ne", "gt", "gte", "lt", "lte", "between", "has"),
    Kind.TEXT: ("eq", "ne", "in", "has"),
    Kind.BOOL: ("eq", "ne", "has"),
    Kind.TEXT_LIST: ("contains", "count_gte", "has"),
}

# Nhãn tiếng Việt cho PredicateBuilder — cán bộ đọc "bằng", không đọc "eq".
OPERATOR_LABELS: dict[str, str] = {
    "eq": "bằng",
    "ne": "khác",
    "in": "thuộc một trong",
    "gt": "lớn hơn",
    "gte": "từ ... trở lên",
    "lt": "nhỏ hơn",
    "lte": "tối đa",
    "between": "trong khoảng",
    "contains": "có chứa",
    "count_gte": "có ít nhất (số lượng)",
    "has": "có dữ liệu",
}


# Ghi chú nguồn cho hai trường đã bị BỎ khỏi Điều 9 Luật Căn cước 2023 (Luật Căn
# cước công dân 2014 có, luật mới không còn) — xem app/schemas/profile.py.
_NGOAI_DIEU_9 = "Không lấy từ CSDL quốc gia về dân cư — theo thông tin đã khai."

ATTRIBUTES: dict[str, AttributeSpec] = {
    a.name: a
    for a in [
        # ── Nhân thân ────────────────────────────────────────────────────
        _spec("person.age", Kind.NUMBER, "Tuổi"),
        _spec("person.gender", Kind.TEXT, "Giới tính"),
        _spec("person.nationality", Kind.TEXT, "Quốc tịch"),
        _spec("person.is_foreigner", Kind.BOOL, "Là người nước ngoài"),
        _spec("person.marital_status", Kind.TEXT, "Tình trạng hôn nhân"),
        _spec("person.is_alive", Kind.BOOL, "Còn sống"),
        _spec("person.hometown", Kind.TEXT, "Quê quán"),
        # Nhạy cảm: chỉ dùng cho chính sách nêu đích danh (vd chính sách dân tộc
        # thiểu số) và phải qua duyệt nâng cao.
        _spec("person.ethnicity", Kind.TEXT, "Dân tộc", sensitivity=Sensitivity.LOCKED),
        _spec("person.religion", Kind.TEXT, "Tôn giáo", sensitivity=Sensitivity.LOCKED),
        # ── Cư trú & hộ ──────────────────────────────────────────────────
        _spec("residence.province", Kind.TEXT, "Tỉnh/thành cư trú"),
        _spec("residence.status", Kind.TEXT, "Tình trạng cư trú"),
        _spec("residence.is_head_of_household", Kind.BOOL, "Là chủ hộ"),
        _spec("household.size", Kind.NUMBER, "Số người trong hộ"),
        _spec("household.child_count", Kind.NUMBER, "Số con"),
        # ── Giấy tờ tuỳ thân ─────────────────────────────────────────────
        _spec("id.days_to_expiry", Kind.NUMBER, "Số ngày tới hạn thẻ căn cước"),
        _spec("id.has_old_cmnd", Kind.BOOL, "Từng có CMND 9 số"),
        # ── Nghề nghiệp & học vấn (NGOÀI Điều 9) ─────────────────────────
        _spec("occupation.raw", Kind.TEXT, "Nghề nghiệp", note=_NGOAI_DIEU_9),
        _spec("education.level", Kind.TEXT, "Trình độ học vấn", note=_NGOAI_DIEU_9),
        # ── Thuế ─────────────────────────────────────────────────────────
        _spec("tax.has_code", Kind.BOOL, "Có mã số thuế"),
        _spec("tax.status", Kind.TEXT, "Tình trạng thuế"),
        # ── Bảo hiểm xã hội / y tế ───────────────────────────────────────
        _spec("si.status", Kind.TEXT, "Tình trạng BHXH"),
        _spec("si.health_days_to_expiry", Kind.NUMBER, "Số ngày tới hạn thẻ BHYT"),
        # ── Đăng ký kinh doanh ───────────────────────────────────────────
        _spec("business.count", Kind.NUMBER, "Số cơ sở kinh doanh"),
        _spec("business.types", Kind.TEXT_LIST, "Loại hình kinh doanh"),
        _spec("business.industries", Kind.TEXT_LIST, "Ngành nghề kinh doanh"),
        _spec("business.has_active", Kind.BOOL, "Có cơ sở đang hoạt động"),
        _spec("business.max_years_active", Kind.NUMBER, "Số năm hoạt động lâu nhất"),
        # ── Đất đai ──────────────────────────────────────────────────────
        _spec("land.parcel_count", Kind.NUMBER, "Số thửa đất"),
        _spec("land.total_area_m2", Kind.NUMBER, "Tổng diện tích đất (m2)"),
        _spec("land.types", Kind.TEXT_LIST, "Loại đất"),
        # ── Giấy phép lái xe ─────────────────────────────────────────────
        _spec("license.classes", Kind.TEXT_LIST, "Hạng giấy phép lái xe"),
        _spec("license.days_to_expiry", Kind.NUMBER, "Số ngày tới hạn GPLX"),
        # ── Xuất nhập cảnh ───────────────────────────────────────────────
        _spec("immi.visa_type", Kind.TEXT, "Loại thị thực"),
        _spec("immi.visa_days_to_expiry", Kind.NUMBER, "Số ngày tới hạn thị thực"),
        _spec(
            "immi.residence_card_days_to_expiry",
            Kind.NUMBER,
            "Số ngày tới hạn thẻ tạm trú",
        ),
        _spec("immi.passport_days_to_expiry", Kind.NUMBER, "Số ngày tới hạn hộ chiếu"),
    ]
}


# ─────────────────────────────────────────────────────────────────────────
# Tiện ích ngày tháng — tách riêng vì đây là ổ bug kinh điển
# ─────────────────────────────────────────────────────────────────────────


def parse_date(raw: str | None) -> date | None:
    """Chuỗi ISO `yyyy-mm-dd` -> `date`. Rác/None -> None (KHÔNG ném lỗi):
    dữ liệu bẩn ở một trường không được làm hỏng cả hồ sơ."""
    if not raw or not isinstance(raw, str):
        return None
    try:
        return datetime.strptime(raw.strip(), "%Y-%m-%d").date()
    except (ValueError, TypeError):
        return None


def years_between(start: date, today: date) -> int:
    """Số năm TRÒN đã trôi qua. Chưa tới ngày kỷ niệm thì chưa tính năm đó —
    đúng cách tính tuổi, và xử lý được cả 29/02."""
    return today.year - start.year - ((today.month, today.day) < (start.month, start.day))


def days_until(target: date, today: date) -> int:
    """Số ngày còn lại. Âm = đã qua."""
    return (target - today).days


def _strip_accents(text: str) -> str:
    text = (text or "").replace("đ", "d").replace("Đ", "D")
    nfkd = unicodedata.normalize("NFKD", text)
    return "".join(c for c in nfkd if not unicodedata.combining(c)).lower().strip()


def _is_foreigner(nationality: str | None) -> bool:
    return _strip_accents(nationality or "") not in ("viet nam", "vietnam", "vn")


def _unique(values: list[str | None]) -> list[str]:
    """Giữ nguyên thứ tự xuất hiện, bỏ trùng và bỏ giá trị rỗng/None."""
    return list(dict.fromkeys(v for v in values if v))


# ─────────────────────────────────────────────────────────────────────────
# Dựng tập thuộc tính
# ─────────────────────────────────────────────────────────────────────────


class _Builder:
    """Gom thuộc tính có kiểm soát: chặn khoá lạ NGAY LÚC GHI và bỏ giá trị None."""

    def __init__(self) -> None:
        self._out: dict[str, Any] = {}

    def put(self, name: str, value: Any) -> None:
        if name not in ATTRIBUTES:
            # Ném lỗi thay vì im lặng bỏ qua: dev thêm nhầm phải biết ngay, chứ
            # không để một thuộc tính ma trôi vào predicate rồi sai trong im lặng.
            raise KeyError(f"Thuộc tính '{name}' không có trong từ vựng Radar")
        if value is None:
            return  # vắng khoá = unknown
        self._out[name] = value

    def put_days(self, name: str, raw: str | None, today: date) -> None:
        d = parse_date(raw)
        self.put(name, days_until(d, today) if d else None)

    @property
    def result(self) -> dict[str, Any]:
        return self._out


def build_attributes(resp: ProfileResponse, today: date | None = None) -> dict[str, Any]:
    """Hồ sơ công dân -> tập thuộc tính để chạy predicate.

    Chỉ chứa thứ dùng để SÀNG LỌC điều kiện. Không họ tên, không số định danh,
    không số điện thoại, không địa chỉ — xem test_radar_vocabulary.py.
    """
    today = today or date.today()
    p = resp.profile
    lr = resp.linked_records
    b = _Builder()

    # ── Nhân thân ────────────────────────────────────────────────────────
    dob = parse_date(p.date_of_birth)
    b.put("person.age", years_between(dob, today) if dob else None)
    b.put("person.gender", p.gender or None)
    b.put("person.nationality", p.nationality or None)
    b.put("person.is_foreigner", _is_foreigner(p.nationality) if p.nationality else None)
    b.put("person.marital_status", p.marital_status)
    b.put("person.is_alive", parse_date(p.date_of_death) is None)
    b.put("person.hometown", p.hometown)
    b.put("person.ethnicity", p.ethnicity)
    b.put("person.religion", p.religion)

    # ── Cư trú & hộ ──────────────────────────────────────────────────────
    b.put("residence.province", p.province)
    b.put("residence.status", p.residence_status)
    if p.relationship_to_head is not None:
        b.put(
            "residence.is_head_of_household",
            _strip_accents(p.relationship_to_head) == "chu ho",
        )
    b.put("household.size", 1 + len(p.household_members))
    b.put("household.child_count", len(p.children))

    # ── Giấy tờ tuỳ thân ─────────────────────────────────────────────────
    b.put_days("id.days_to_expiry", p.id_expiry_date, today)
    b.put("id.has_old_cmnd", bool(p.old_id_number))

    # ── Ngoài Điều 9 ─────────────────────────────────────────────────────
    b.put("occupation.raw", p.occupation)
    b.put("education.level", p.education_level)

    # ── Tra chéo CSDL chuyên ngành ───────────────────────────────────────
    # Nhánh `None` = không có dữ liệu HOẶC không được cấp quyền tra (xem docstring
    # của LinkedRecords). Cả hai đều là "không biết" -> bỏ khoá.
    if lr.tax is not None:
        b.put("tax.has_code", bool(lr.tax.tax_code))
        b.put("tax.status", lr.tax.status)

    if lr.social_insurance is not None:
        b.put("si.status", lr.social_insurance.status)
        b.put_days(
            "si.health_days_to_expiry",
            lr.social_insurance.health_insurance_valid_until,
            today,
        )

    # HẠN CHẾ ĐÃ BIẾT: `businesses`/`landRecords` mặc định `[]` nên không phân biệt
    # được "không có" với "không được cấp quyền tra". Ta coi `[]` là biết-và-rỗng.
    # Muốn phân biệt thì API hồ sơ phải trả `None` cho nhánh không được cấp quyền.
    b.put("business.count", len(lr.businesses))
    b.put("business.types", _unique([x.business_type for x in lr.businesses]))
    b.put("business.industries", _unique([x.main_industry for x in lr.businesses]))
    b.put("business.has_active", any(x.status == "Đang hoạt động" for x in lr.businesses))
    years = [
        years_between(d, today) for d in (parse_date(x.registered_date) for x in lr.businesses) if d
    ]
    b.put("business.max_years_active", max(years) if years else None)

    b.put("land.parcel_count", len(lr.land_records))
    b.put("land.total_area_m2", float(sum(x.area_m2 or 0 for x in lr.land_records)))
    b.put("land.types", _unique([x.land_type for x in lr.land_records if x.land_type]))

    if lr.driver_license is not None:
        b.put("license.classes", list(lr.driver_license.classes))
        b.put_days("license.days_to_expiry", lr.driver_license.expiry_date, today)

    if lr.immigration is not None:
        b.put("immi.visa_type", lr.immigration.visa_type)
        b.put_days("immi.visa_days_to_expiry", lr.immigration.visa_expiry, today)
        b.put_days(
            "immi.residence_card_days_to_expiry",
            lr.immigration.residence_card_expiry,
            today,
        )
        b.put_days("immi.passport_days_to_expiry", lr.immigration.passport_expiry, today)

    return b.result
