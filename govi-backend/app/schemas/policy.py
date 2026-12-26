"""Schema soạn/duyệt chính sách — hợp đồng giữa portal và backend.

Tách `PolicyRead` (có cả vết nội bộ: nguồn văn bản, độ tự tin, ai duyệt) khỏi
`Signal` (thứ công dân thấy). Hai đối tượng khác nhau phục vụ hai người khác nhau.
"""

from datetime import date, datetime
from typing import Literal

from app.schemas.common import CamelModel, Citation
from app.schemas.radar import LinkedProcedure

PolicyStatus = Literal["draft", "approved", "published", "retracted"]
Sensitivity = Literal["normal", "elevated"]
DryRunVerdict = Literal["match", "no_match", "insufficient_data"]


class PolicyBase(CamelModel):
    title: str
    issuer: str
    doc_no: str
    benefit_plain: str
    summary_plain: str = ""
    predicate: dict
    citations: list[Citation] = []
    linked_procedures: list[LinkedProcedure] = []
    effective_from: date | None = None
    deadline: date | None = None
    kind: str = "quyen_loi"
    sensitivity: Sensitivity = "normal"
    min_cohort_size: int = 50
    # Vết của khâu trích tự động — người duyệt cần để đối chiếu.
    confidence: float | None = None
    source_text: str | None = None
    source_url: str | None = None
    # Điều kiện AI KHÔNG ánh xạ được sang từ vựng. Còn mục nào ở đây nghĩa là
    # predicate chưa phản ánh đủ văn bản -> cấm xuất bản.
    unmapped_conditions: list[str] = []


class PolicyCreate(PolicyBase):
    slug: str


class PolicyDraft(PolicyBase):
    """Bản nháp do AI trích ra — CHƯA lưu, CHƯA có mã. Portal đổ vào form cho cán
    bộ đối chiếu và sửa, rồi mới bấm tạo. AI không được tự lưu."""

    status: PolicyStatus = "draft"


class PolicyExtractRequest(CamelModel):
    text: str
    source_url: str | None = None


class PolicyUpdate(CamelModel):
    """Sửa từng phần. Chỉ trường được gửi lên mới bị ghi đè."""

    title: str | None = None
    issuer: str | None = None
    doc_no: str | None = None
    benefit_plain: str | None = None
    summary_plain: str | None = None
    predicate: dict | None = None
    citations: list[Citation] | None = None
    linked_procedures: list[LinkedProcedure] | None = None
    effective_from: date | None = None
    deadline: date | None = None
    sensitivity: Sensitivity | None = None
    min_cohort_size: int | None = None
    confidence: float | None = None
    source_text: str | None = None
    source_url: str | None = None
    unmapped_conditions: list[str] | None = None


class PolicyRead(PolicyBase):
    slug: str
    version: int
    status: PolicyStatus
    reviewed_by: str | None = None
    reviewed_at: datetime | None = None
    second_reviewed_by: str | None = None
    retract_reason: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


class PolicyListItem(CamelModel):
    """Một dòng trong màn hình danh sách chính sách — bản NHẸ của `PolicyRead`.

    Bỏ hẳn `predicate` (cây điều kiện, có thể lồng nhiều tầng) và `source_text`
    (nguyên văn cả một nghị định). Màn hình danh sách không vẽ hai thứ đó, mà
    chúng lại là phần nặng nhất của bản ghi: kéo cả trăm dòng về chỉ để hiện
    tiêu đề với trạng thái là trả giá vô ích. Mở một thẻ ra thì `GET /policies/{slug}`
    vẫn trả `PolicyRead` đầy đủ.
    """

    slug: str
    title: str
    issuer: str
    doc_no: str
    status: PolicyStatus
    version: int
    sensitivity: Sensitivity
    deadline: date | None = None
    reviewed_by: str | None = None
    updated_at: datetime | None = None


class PublishRequest(CamelModel):
    reviewed_by: str | None = None
    # Bắt buộc khi predicate chạm thuộc tính nhạy cảm (dân tộc, tôn giáo).
    second_reviewed_by: str | None = None


class RetractRequest(CamelModel):
    # BẮT BUỘC: thu hồi một khẳng định pháp lý phải nêu được lý do, để còn truy vết.
    reason: str


class DryRunRequest(CamelModel):
    as_of: date | None = None


class DryRunSample(CamelModel):
    citizen_id: str
    label: str  # mô tả hoàn cảnh, KHÔNG phải họ tên
    verdict: DryRunVerdict
    why: list[str] = []


class DryRunResponse(CamelModel):
    """ "Xem thử ai sẽ nhận" — biến biểu thức trừu tượng thành hệ quả cụ thể
    trước mắt người duyệt, TRƯỚC khi bấm xuất bản."""

    samples: list[DryRunSample]
    match_count: int
    insufficient_count: int


# ── Từ vựng cho PredicateBuilder ─────────────────────────────────────────


class AttributeInfo(CamelModel):
    name: str
    kind: str
    label: str
    sensitivity: str
    note: str | None = None
    operators: list[str]


class OperatorInfo(CamelModel):
    op: str
    label: str


class VocabularyResponse(CamelModel):
    attributes: list[AttributeInfo]
    operators: list[OperatorInfo]
