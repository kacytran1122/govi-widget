"""Chuyển file giấy tờ (PDF, Word, ảnh) thành text/bảng có cấu trúc cho OCR AI.

Giữ nguyên bảng — hàng, cột, ô — không gộp phẳng thành một dòng.
"""

from __future__ import annotations

import base64
from dataclasses import dataclass
from io import BytesIO

from PIL import Image, UnidentifiedImageError

from app.services.ai.ocr_service import ReceivedFile

_PDF_TYPES = {"application/pdf"}
_PDF_EXT = {".pdf"}
_DOCX_TYPES = {
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}
_DOCX_EXT = {".docx"}
_DOC_TYPES = {"application/msword"}
_DOC_EXT = {".doc"}
_IMAGE_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"}
_IMAGE_EXT = {".jpg", ".jpeg", ".png", ".webp", ".gif"}


@dataclass(frozen=True)
class DocumentContent:
    """Một phần nội dung đọc được từ file."""

    label: str
    text: str | None = None
    image_b64: str | None = None
    image_fmt: str = "jpeg"


def _ext(name: str) -> str:
    dot = name.rfind(".")
    return name[dot:].lower() if dot >= 0 else ""


def _sniff_kind(data: bytes) -> str | None:
    """Nhận diện theo magic bytes khi browser gửi application/octet-stream."""
    if len(data) >= 4 and data[:4] == b"\x89PNG":
        return "image"
    if len(data) >= 3 and data[:3] == b"\xff\xd8\xff":
        return "image"
    if len(data) >= 6 and data[:6] in (b"GIF87a", b"GIF89a"):
        return "image"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image"
    if len(data) >= 4 and data[:4] == b"%PDF":
        return "pdf"
    if len(data) >= 2 and data[:2] == b"PK":
        return "docx"
    return None


def _kind(doc: ReceivedFile) -> str:
    ct = (doc.content_type or "").lower()
    ext = _ext(doc.name)
    if ct in _PDF_TYPES or ext in _PDF_EXT:
        return "pdf"
    if ct in _DOCX_TYPES or ext in _DOCX_EXT:
        return "docx"
    if ct in _DOC_TYPES or ext in _DOC_EXT:
        return "doc"
    if ct in _IMAGE_TYPES or ct.startswith("image/") or ext in _IMAGE_EXT:
        return "image"
    sniffed = _sniff_kind(doc.data[:16])
    if sniffed:
        return sniffed
    return "unknown"


def _pil_to_b64(img: Image.Image, max_size: tuple[int, int] = (2048, 2048)) -> tuple[str, str]:
    if img.mode not in ("RGB", "L"):
        img = img.convert("RGB")
    elif img.mode == "L":
        img = img.convert("RGB")
    img.thumbnail(max_size, Image.Resampling.LANCZOS)
    buf = BytesIO()
    img.save(buf, format="JPEG", quality=92, optimize=True)
    return base64.b64encode(buf.getvalue()).decode("utf-8"), "jpeg"


def _escape_cell(value: str) -> str:
    return value.replace("|", "\\|").replace("\n", " ").strip()


def format_table(rows: list[list[str]], title: str) -> str:
    """Markdown table giữ hàng/cột/ô — LLM đọc được cấu trúc."""
    if not rows:
        return ""

    width = max(len(r) for r in rows)
    normalized = [r + [""] * (width - len(r)) for r in rows]

    lines = [f"[{title} — {len(normalized)} hàng × {width} cột]"]
    for ri, row in enumerate(normalized):
        cells = [_escape_cell(c) for c in row]
        lines.append(f"Hàng {ri + 1}: " + " | ".join(cells))

    # Thêm dạng markdown cho dễ đối chiếu cột.
    header = normalized[0]
    lines.append("")
    lines.append("| " + " | ".join(_escape_cell(c) or f"C{i+1}" for i, c in enumerate(header)) + " |")
    lines.append("| " + " | ".join("---" for _ in header) + " |")
    for row in normalized[1:]:
        lines.append("| " + " | ".join(_escape_cell(c) for c in row) + " |")
    return "\n".join(lines)


def _dedupe_docx_row_cells(row) -> list[str]:
    """Word gộp ô — mỗi ô vật lý chỉ lấy một lần."""
    seen: set[int] = set()
    cells: list[str] = []
    for cell in row.cells:
        tc_id = id(cell._tc)
        if tc_id in seen:
            continue
        seen.add(tc_id)
        cells.append(cell.text.strip())
    return cells


def _extract_docx_table(table, index: int) -> str:
    rows: list[list[str]] = []
    for row in table.rows:
        cells = _dedupe_docx_row_cells(row)
        if any(cells):
            rows.append(cells)
    return format_table(rows, f"Bảng Word {index}")


def _iter_docx_blocks(document):
    """Duyệt paragraph và bảng đúng thứ tự trong file Word."""
    from docx.oxml.table import CT_Tbl
    from docx.oxml.text.paragraph import CT_P
    from docx.table import Table
    from docx.text.paragraph import Paragraph

    body = document.element.body
    for child in body.iterchildren():
        if isinstance(child, CT_P):
            yield Paragraph(child, document)
        elif isinstance(child, CT_Tbl):
            yield Table(child, document)


def _load_docx(doc: ReceivedFile) -> list[DocumentContent]:
    from docx import Document
    from docx.table import Table
    from docx.text.paragraph import Paragraph

    document = Document(BytesIO(doc.data))
    sections: list[str] = []
    table_no = 0

    for block in _iter_docx_blocks(document):
        if isinstance(block, Paragraph):
            text = block.text.strip()
            if text:
                sections.append(text)
        elif isinstance(block, Table):
            table_no += 1
            formatted = _extract_docx_table(block, table_no)
            if formatted:
                sections.append(formatted)

    if not sections:
        raise ValueError("File Word không có nội dung đọc được.")

    return [DocumentContent(label="nội dung Word (đoạn + bảng)", text="\n\n".join(sections))]


def _extract_pdf_page_tables(page, page_no: int) -> list[str]:
    """PyMuPDF find_tables — giữ cấu trúc hàng/cột/ô."""
    try:
        finder = page.find_tables()
    except Exception:
        return []

    out: list[str] = []
    for ti, tab in enumerate(finder.tables or []):
        try:
            raw = tab.extract()
        except Exception:
            continue
        rows = [[(cell or "").strip() for cell in row] for row in raw or []]
        rows = [r for r in rows if any(c for c in r)]
        if rows:
            out.append(format_table(rows, f"Bảng PDF trang {page_no}.{ti + 1}"))
    return out


def _load_pdf(doc: ReceivedFile, max_pages: int = 5) -> list[DocumentContent]:
    import fitz  # pymupdf

    pdf = fitz.open(stream=doc.data, filetype="pdf")
    if pdf.page_count == 0:
        raise ValueError("PDF rỗng.")

    parts: list[DocumentContent] = []
    limit = min(pdf.page_count, max_pages)

    for i in range(limit):
        page = pdf[i]
        page_no = i + 1
        blocks: list[str] = []

        plain = (page.get_text() or "").strip()
        if plain:
            blocks.append(f"[Đoạn văn trang {page_no}]\n{plain}")

        tables = _extract_pdf_page_tables(page, page_no)
        blocks.extend(tables)

        if blocks:
            parts.append(
                DocumentContent(
                    label=f"trang {page_no}",
                    text="\n\n".join(blocks),
                ),
            )
            continue

        # PDF scan thuần — không text layer, không detect bảng → render ảnh cho VLM.
        pix = page.get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False)
        img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
        b64, fmt = _pil_to_b64(img)
        parts.append(
            DocumentContent(
                label=f"trang {page_no} (scan)",
                image_b64=b64,
                image_fmt=fmt,
            ),
        )

    if pdf.page_count > max_pages:
        parts.append(
            DocumentContent(
                label="ghi chú",
                text=f"(File có {pdf.page_count} trang — đọc {max_pages} trang đầu.)",
            ),
        )
    return parts


def _load_image(doc: ReceivedFile) -> list[DocumentContent]:
    if len(doc.data) < 16:
        raise ValueError(
            "File upload rỗng hoặc bị hỏng khi gửi — chọn lại ảnh/PDF rồi bấm Kiểm tra bằng AI."
        )
    try:
        img = Image.open(BytesIO(doc.data))
        img.load()
    except UnidentifiedImageError as exc:
        magic = doc.data[:8].hex()
        raise ValueError(
            f"Không đọc được file ảnh “{doc.name}” (size={doc.size}, magic={magic}). "
            "File có thể bị hỏng khi upload — thử chọn lại."
        ) from exc
    except OSError as exc:
        raise ValueError(f"Không mở được ảnh “{doc.name}”: {exc}") from exc
    b64, fmt = _pil_to_b64(img)
    return [DocumentContent(label="ảnh giấy tờ (có thể chứa bảng biểu mẫu)", image_b64=b64, image_fmt=fmt)]


def load_document(doc: ReceivedFile, max_pdf_pages: int = 5) -> list[DocumentContent]:
    kind = _kind(doc)
    if kind == "image":
        return _load_image(doc)
    if kind == "pdf":
        return _load_pdf(doc, max_pages=max_pdf_pages)
    if kind == "docx":
        return _load_docx(doc)
    if kind == "doc":
        raise ValueError(
            "Định dạng .doc (Word 97–2003) chưa hỗ trợ — vui lòng lưu thành .docx hoặc .pdf."
        )
    raise ValueError(f"Định dạng file “{doc.name}” chưa được hỗ trợ.")


def is_supported_document(doc: ReceivedFile) -> bool:
    return _kind(doc) != "unknown"
