"""Schema dùng chung. `CamelModel` xuất JSON dạng camelCase để khớp thẳng hợp
đồng của extension (fieldId, procedureId, createdAt...).

`Issue` là hình dạng kết quả soát lỗi — GIỐNG tầng thuần trong
`apps/extension/validate.js`: extension vẽ callout được ngay mà không cần map lại
tên khoá, và gộp thẳng issue hai tầng vào một danh sách.
"""

from typing import Literal

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel


class CamelModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,  # nhận cả snake_case lẫn camelCase khi parse
        from_attributes=True,  # cho phép trả thẳng ORM object qua response_model
    )


Severity = Literal["error", "warning", "info"]


class Citation(CamelModel):
    text: str
    url: str | None = None


class Issue(CamelModel):
    field_id: str | None = None  # -> fieldId; None = lỗi cấp hồ sơ, không thuộc ô nào
    severity: Severity
    # Mã lỗi ỔN ĐỊNH để đếm & so sánh theo thời gian (telemetry Form Health) — KHÔNG
    # phụ thuộc câu chữ `message`, vì câu chữ sửa lúc nào cũng được còn thống kê lịch
    # sử thì không được đứt. Luật tất định gán mã cụ thể; issue do LLM nêu mà không
    # map được về luật nào thì để trống → phía đọc quy về "llm_flag".
    # Taxonomy: docs/telemetry-spec.md §1.3.
    code: str | None = None
    message: str
    fix: str
    citation: Citation | None = None


class ValidateResponse(CamelModel):
    issues: list[Issue]
    ready: bool  # True khi không còn issue "error"
    recommend: str | None = None  # Khuyến nghị tổng hợp từ OCR AI (nếu có sai lệch)
    ocr_files: int = 0  # Số file đã gửi qua OCR (0 = chưa đọc giấy tờ)
    extracted: dict[str, str] = {}  # fieldId → giá trị AI đọc từ giấy tờ (đã map)
    extracted_sources: dict[str, str] = {}  # fieldId → nguồn trên giấy tờ (vd "Phạm Quỳnh Anh (chủ hộ)")
    extracted_verdict: dict[str, str] = {}  # fieldId → match | mismatch | uncertain | doc_only
    document_ok: dict[str, bool] = {}  # file fieldId → giấy tờ ổn trên nội dung


class Page(CamelModel):
    """Bao kết quả list có phân trang."""

    items: list
    total: int
    offset: int
    limit: int
