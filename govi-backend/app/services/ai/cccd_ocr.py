"""Đọc/chuẩn hoá số định danh (CCCD) từ CT01 — 12 ô vuông."""

from __future__ import annotations

import re
from typing import Any

_CCCD_SLOTS = frozenset({"muc_4", "muc_9"})


def digits_only(value: str) -> str:
    return re.sub(r"\D", "", str(value or ""))


def cccd_ocr_plausible(digits: str) -> bool:
    """OCR hiển thị nếu đọc được chuỗi số hợp lý (kể cả mẫu demo 1…12 trong từng ô)."""
    n = len(digits)
    return 9 <= n <= 15


def join_cccd_boxes(boxes: list[Any]) -> str:
    """Ghép nội dung 12 ô vuông trái → phải (mỗi ô có thể 1–2 chữ số)."""
    parts: list[str] = []
    for item in boxes[:12]:
        if item is None:
            continue
        text = str(item).strip()
        if not text or text.lower() in ("null", "none", "n/a", "-"):
            continue
        parts.append(text)
    if not parts:
        return ""
    return digits_only("".join(parts))


def parse_cccd_from_fields(fields: dict[str, Any], slot: str) -> str:
    """Lấy CCCD từ muc_4/muc_9 hoặc muc_4_boxes/muc_9_boxes."""
    if slot not in _CCCD_SLOTS:
        return ""

    boxes_key = f"{slot}_boxes"
    boxes = fields.get(boxes_key)
    if isinstance(boxes, list) and boxes:
        joined = join_cccd_boxes(boxes)
        if joined:
            return joined

    val = fields.get(slot)
    if isinstance(val, list):
        joined = join_cccd_boxes(val)
        if joined:
            return joined

    text = str(val or "").strip()
    if not text or text.lower() in ("null", "none", "n/a", "-"):
        return ""

    tokens = re.split(r"[\s|,;/]+", text)
    if len(tokens) >= 9:
        joined = join_cccd_boxes(tokens[:12])
        if joined and cccd_ocr_plausible(joined):
            return joined

    digits = digits_only(text)
    if cccd_ocr_plausible(digits):
        return digits
    if len(digits) >= 6:
        return digits
    return ""


def format_cccd_display(digits: str) -> str:
    return digits_only(digits)
