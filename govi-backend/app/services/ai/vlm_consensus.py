"""Gộp kết quả OCR từ 2 VLM — tương đồng giữ một, thiếu thì bổ sung."""

from __future__ import annotations

import logging
from collections.abc import Callable
from typing import Any

from app.services.ai.cross_check import values_equal

logger = logging.getLogger("govi.consensus")
_META_PRESENT_KEYS = frozenset(
    {
        "chu_ky_nguoi_khai",
        "ngay_ky_nguoi_khai",
        "chu_ky_chu_ho",
        "ngay_ky_chu_ho",
        "ngay_ky_chu_so_huu",
        "ngay_ky_cha_me",
        "ngay_ky",
    },
)
# Meta: true = phát hiện lỗi — một model thấy là đủ.
_META_ISSUE_TRUE_KEYS = frozenset({"ngay_sinh_khong_nhat_quan"})
_CCCD_SLOTS = frozenset({"muc_4", "muc_9"})


def _resolve_slot_value(
    fields: dict[str, Any],
    slot: str,
    normalize: Callable[[str, Any], str],
) -> str:
    if slot in _CCCD_SLOTS:
        from app.services.ai.cccd_ocr import parse_cccd_from_fields

        return parse_cccd_from_fields(fields, slot)
    return normalize(slot, fields.get(slot))


def _fields_dict(raw: dict[str, Any]) -> dict[str, Any]:
    fields = raw.get("fields") if isinstance(raw.get("fields"), dict) else raw
    return fields if isinstance(fields, dict) else {}


def _meta_dict(raw: dict[str, Any]) -> dict[str, Any]:
    meta = raw.get("meta") if isinstance(raw.get("meta"), dict) else {}
    return meta if isinstance(meta, dict) else {}


def _slot_equivalent(
    slot: str,
    left: str,
    right: str,
    slot_to_field: dict[str, str],
) -> bool:
    field_id = slot_to_field.get(slot, slot)
    return values_equal(field_id, left, right)


def merge_vlm_fields(
    primary_fields: dict[str, Any],
    secondary_fields: dict[str, Any],
    slot_keys: list[str],
    normalize: Callable[[str, Any], str],
    slot_to_field: dict[str, str],
) -> tuple[dict[str, str], list[str]]:
    """Gộp fields: giống nhau → một; chỉ một bên có → bổ sung; lệch → ưu tiên primary."""
    merged: dict[str, str] = {}
    notes: list[str] = []

    for slot in slot_keys:
        v1 = _resolve_slot_value(primary_fields, slot, normalize)
        v2 = _resolve_slot_value(secondary_fields, slot, normalize)

        if v1 and v2:
            if _slot_equivalent(slot, v1, v2, slot_to_field):
                merged[slot] = v1
            else:
                merged[slot] = v1
                notes.append(f"{slot}: lệch {v1!r} vs {v2!r} → giữ primary")
        elif v1:
            merged[slot] = v1
        elif v2:
            merged[slot] = v2
            notes.append(f"{slot}: secondary bổ sung {v2!r}")

    return merged, notes


def merge_vlm_meta(primary: dict[str, Any], secondary: dict[str, Any]) -> dict[str, Any]:
    keys = set(primary or {}) | set(secondary or {})
    out: dict[str, Any] = {}

    for key in keys:
        a = (primary or {}).get(key)
        b = (secondary or {}).get(key)

        if key in _META_PRESENT_KEYS:
            if a is True and b is True:
                out[key] = True
            else:
                out[key] = False
        elif key in _META_ISSUE_TRUE_KEYS:
            out[key] = a is True or b is True
        elif key == "con_dau":
            if a is False or b is False:
                out[key] = False
            elif a is True and b is True:
                out[key] = True
            elif a is True or b is True:
                out[key] = True
            else:
                out[key] = None
        elif a == b:
            out[key] = a
        elif a is None:
            out[key] = b
        elif b is None:
            out[key] = a
        else:
            out[key] = a

    return out


def merge_structured_vlm_results(
    primary: dict[str, Any],
    secondary: dict[str, Any],
    *,
    slot_keys: list[str],
    normalize: Callable[[str, Any], str],
    slot_to_field: dict[str, str],
) -> dict[str, Any]:
    merged_fields, notes = merge_vlm_fields(
        _fields_dict(primary),
        _fields_dict(secondary),
        slot_keys,
        normalize,
        slot_to_field,
    )
    merged_meta = merge_vlm_meta(_meta_dict(primary), _meta_dict(secondary))
    if notes:
        logger.info("VLM consensus | %s", "; ".join(notes[:8]))
    return {"fields": merged_fields, "meta": merged_meta}
