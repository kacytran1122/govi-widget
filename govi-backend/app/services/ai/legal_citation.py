"""Nhận dạng trích dẫn văn bản pháp luật VN — dùng chung backend + test."""

from __future__ import annotations

import re

# Thứ tự dài → ngắn để regex khớp đúng (vd "Thông tư liên tịch" trước "Thông tư").
LEGAL_DOC_TYPES = (
    "Thông tư liên tịch|Văn bản hợp nhất|Nghị định|Nghị quyết|Quyết định|"
    "Pháp lệnh|Công văn|Thông tư|Chỉ thị|Kết luận|Hiến pháp|Luật"
)

# 66/2023/TT-BCA | 08/2020/NĐ-CP | 04/2021/TTLT-BCA-BTP | 123/QĐ-BCA | 59/2014/QH13
LEGAL_DOC_ID = (
    r"\d+/\d{4}/[\w\-]+|"
    r"\d+/QĐ[\-\w]+|"
    r"\d+/QH\d+"
)

CITATION_BODY_RE = re.compile(
    rf"(?P<type>{LEGAL_DOC_TYPES})(?:\s+số)?\s*(?P<id>{LEGAL_DOC_ID})",
    re.IGNORECASE | re.UNICODE,
)

TYPE_CANONICAL: dict[str, str] = {
    "thông tư liên tịch": "Thông tư liên tịch",
    "văn bản hợp nhất": "Văn bản hợp nhất",
    "nghị định": "Nghị định",
    "nghị quyết": "Nghị quyết",
    "quyết định": "Quyết định",
    "pháp lệnh": "Pháp lệnh",
    "công văn": "Công văn",
    "thông tư": "Thông tư",
    "chỉ thị": "Chỉ thị",
    "kết luận": "Kết luận",
    "hiến pháp": "Hiến pháp",
    "luật": "Luật",
}


def extract_citation(raw: str) -> str | None:
    """Tìm trích dẫn đầu tiên trong chuỗi (selection hoặc đoạn văn)."""
    text = " ".join((raw or "").split())
    if not text:
        return None
    m = CITATION_BODY_RE.search(text)
    if not m:
        return None
    doc_type = TYPE_CANONICAL.get(m.group("type").strip().lower(), m.group("type").strip())
    doc_id = m.group("id").strip()
    return f"{doc_type} số {doc_id}"


def normalize_citation(raw: str) -> str | None:
    return extract_citation(raw)
