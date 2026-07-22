"""Đối chiếu tất định form vs dữ liệu OCR — map fieldId, chuẩn hoá ngày/số."""

from __future__ import annotations

import re
from datetime import date

from app.services.ai.prompts import FIELD_LABELS

_DIGIT_FIELDS = frozenset(
    {
        "so_dinh_danh",
        "so_dinh_danh_chu_ho",
    },
)
_PHONE_FIELDS = frozenset({"so_dien_thoai"})
_DATE_FIELDS = frozenset({"ngay_sinh"})
_GENDER_OK = frozenset({"nam", "nữ", "nu", "male", "female"})
_RELATION_OK = frozenset(
    {
        "vợ",
        "chồng",
        "con",
        "cha",
        "mẹ",
        "em",
        "anh",
        "chị",
        "ông",
        "bà",
        "cháu",
        "bố",
        "má",
        "bạn",
        "khác",
    },
)


def _label_to_field_id_map() -> dict[str, str]:
    out: dict[str, str] = {}
    for field_id, label in FIELD_LABELS.items():
        out[label.lower()] = field_id
        out[field_id.lower()] = field_id
    return out


def resolve_field_id(key: str, values: dict[str, str]) -> str | None:
    """Map key từ model (fieldId hoặc nhãn tiếng Việt) → fieldId form."""
    raw = str(key).strip()
    if not raw:
        return None
    if raw in values:
        return raw
    lower = raw.lower()
    label_map = _label_to_field_id_map()
    if lower in label_map:
        return label_map[lower]
    for field_id, label in FIELD_LABELS.items():
        lab = label.lower()
        if lower == lab or lower in lab or lab in lower:
            return field_id
    return None


def normalize_extracted_keys(
    extracted: dict,
    values: dict[str, str],
) -> dict[str, str]:
    """Gom extracted về fieldId — bỏ key model trả sai (nhãn thay vì id)."""
    out: dict[str, str] = {}
    for key, val in (extracted or {}).items():
        if val is None:
            continue
        field_id = resolve_field_id(str(key), values)
        if not field_id or field_id.startswith("file_"):
            continue
        text = str(val).strip()
        if text:
            out[field_id] = text
    return out


def _normalize_gender(value: str) -> str:
    t = _normalize_text(value)
    if t in ("nam", "male", "m"):
        return "nam"
    if t in ("nữ", "nu", "female", "f"):
        return "nu"
    return t


def field_value_plausible(field_id: str, value: str) -> bool:
    """Giá trị OCR có hợp lý cho loại field không — lọc đọc nhầm mục/số."""
    v = str(value or "").strip()
    if not v or v.lower() in ("null", "none", "n/a"):
        return False

    if field_id in _DIGIT_FIELDS:
        digits = re.sub(r"\D", "", v)
        from app.services.ai.cccd_ocr import cccd_ocr_plausible

        return cccd_ocr_plausible(digits)

    if field_id in _PHONE_FIELDS:
        digits = re.sub(r"\D", "", v)
        if len(digits) < 9 or len(digits) > 11:
            return False
        if re.fullmatch(r"[a-zA-Zà-ỹÀ-Ỹ\s]+", v):
            return False
        return True

    if field_id == "email":
        if re.fullmatch(r"\d{10,12}", re.sub(r"\D", "", v)):
            return False
        return "@" in v and "." in v.split("@")[-1]

    if field_id == "gioi_tinh":
        t = _normalize_gender(v)
        if t in ("nam", "nu"):
            return True
        return bool(re.search(r"nam|nữ|nu", _normalize_text(v), re.I)) and not re.fullmatch(
            r"\d+", v
        )

    if field_id == "ngay_sinh":
        return _parse_date(v) is not None or bool(
            re.search(r"\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}", v)
        )

    if field_id == "quan_he_chu_ho":
        if re.fullmatch(r"\d+", v):
            return False
        t = _normalize_text(v)
        if t in _RELATION_OK:
            return True
        return len(v) >= 2 and not re.fullmatch(r"\d+", v)

    if field_id in ("ho_ten", "ho_ten_chu_ho"):
        if re.fullmatch(r"\d+", v):
            return False
        return len(v) >= 2

    if field_id == "thoi_han_tam_tru":
        return _duration_months(v) is not None

    return len(v) >= 1


def sanitize_extracted(extracted: dict[str, str]) -> dict[str, str]:
    return {
        fid: val
        for fid, val in (extracted or {}).items()
        if val and field_value_plausible(fid, str(val))
    }


_CT01_MUC_SOURCE: dict[str, tuple[str, ...]] = {
    "so_dien_thoai": ("mục 5", "muc_5"),
    "email": ("mục 6", "muc_6"),
}


def _from_ct01_muc(field_id: str, source: str) -> bool:
    if not source:
        return False
    needles = _CT01_MUC_SOURCE.get(field_id)
    if not needles:
        return True
    src = source.lower()
    return any(n in src for n in needles)


def compare_verdict(field_id: str, form_val: str, doc_val: str, source: str = "") -> str:
    """match | mismatch | uncertain | doc_only"""
    doc_s = str(doc_val or "").strip()
    form_s = str(form_val or "").strip()
    if not doc_s or not field_value_plausible(field_id, doc_s):
        return "uncertain"
    if not form_s:
        return "doc_only"
    if field_id in _CT01_MUC_SOURCE and not _from_ct01_muc(field_id, source):
        return "uncertain"
    if values_equal(field_id, form_s, doc_s):
        return "match"
    return "mismatch"


def build_extracted_verdict(
    values: dict[str, str],
    extracted: dict[str, str],
    sources: dict[str, str] | None = None,
) -> dict[str, str]:
    clean = sanitize_extracted(extracted)
    src = sources or {}
    return {
        fid: compare_verdict(fid, values.get(fid, ""), doc_val, src.get(fid, ""))
        for fid, doc_val in clean.items()
    }


def _parse_date(raw: str) -> date | None:
    v = raw.strip()
    iso = re.match(r"^(\d{4})-(\d{1,2})-(\d{1,2})$", v)
    if iso:
        y, m, d = int(iso.group(1)), int(iso.group(2)), int(iso.group(3))
        try:
            return date(y, m, d)
        except ValueError:
            return None
    dmy = re.match(r"^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$", v)
    if dmy:
        d, m, y = int(dmy.group(1)), int(dmy.group(2)), int(dmy.group(3))
        try:
            return date(y, m, d)
        except ValueError:
            return None
    return None


def _normalize_text(value: str) -> str:
    return re.sub(r"\s+", " ", value.strip().lower())


def _duration_months(value: str) -> int | None:
    """Rút số tháng từ «06 tháng», «8», «08 tháng»…"""
    v = _normalize_text(value)
    m = re.search(r"(\d+)\s*th(?:á|a)ng", v)
    if m:
        return int(m.group(1))
    if re.fullmatch(r"\d+", v.strip()):
        return int(v.strip())
    m = re.search(r"\b(\d{1,2})\b", v)
    return int(m.group(1)) if m else None


def _normalize_duration(value: str) -> str:
    months = _duration_months(value)
    if months is not None:
        return f"{months:02d} tháng"
    v = _normalize_text(value)
    v = re.sub(r"(\d+)\s*th(?:á|a)ng", r"\1 tháng", v)
    v = re.sub(r"^0+(\d)\s", r"\1 ", v)
    return v.replace("tháng", " tháng").replace("  ", " ").strip()


def values_equal(field_id: str, form_val: str, doc_val: str) -> bool:
    form_s = str(form_val).strip()
    doc_s = str(doc_val).strip()
    if not form_s or not doc_s:
        return not form_s and not doc_s

    if field_id in _DATE_FIELDS:
        fd = _parse_date(form_s)
        dd = _parse_date(doc_s)
        if fd and dd:
            return fd == dd
        return _normalize_text(form_s) == _normalize_text(doc_s)

    if field_id in _DIGIT_FIELDS:
        return re.sub(r"\D", "", form_s) == re.sub(r"\D", "", doc_s)

    if field_id in _PHONE_FIELDS:
        def phone(v: str) -> str:
            x = re.sub(r"[\s.-]", "", v).replace("+84", "0")
            return x

        return phone(form_s) == phone(doc_s)

    if field_id == "thoi_han_tam_tru":
        fm = _duration_months(form_s)
        dm = _duration_months(doc_s)
        if fm is not None and dm is not None:
            return fm == dm
        return _normalize_duration(form_s) == _normalize_duration(doc_s)

    if field_id == "gioi_tinh":
        return _normalize_gender(form_s) == _normalize_gender(doc_s)

    return _normalize_text(form_s) == _normalize_text(doc_s)


def cross_check_extracted(
    values: dict[str, str],
    extracted_raw: dict,
    file_field_id: str,
) -> tuple[list, dict[str, str]]:
    """Map extracted về fieldId — lệch form/OCR hiển thị ở UI extracted, không tạo issue."""
    extracted = sanitize_extracted(normalize_extracted_keys(extracted_raw, values))
    return [], extracted


def merge_extracted_by_file(extracted_by_file: dict[str, dict]) -> dict[str, str]:
    """Gộp extracted nhiều file → một map fieldId (file sau ghi đè nếu trùng)."""
    merged: dict[str, str] = {}
    for fields in extracted_by_file.values():
        if isinstance(fields, dict):
            merged.update({k: str(v).strip() for k, v in fields.items() if v is not None and str(v).strip()})
    return merged
