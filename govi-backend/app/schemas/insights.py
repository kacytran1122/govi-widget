"""Schema cho Insights — gợi ý tại chỗ. Xem docs/insight-spec.md §1.1.

TÁCH HAI BẢN ĐỌC là điểm quan trọng nhất của file này:
  - `InsightPublicRead`  → extension đọc. KHÔNG có `evidence`, `model`, `reviewedBy`.
  - `InsightAdminRead`   → portal đọc. Có đủ để cán bộ phán đoán.
Không dùng chung một schema rồi "nhớ" lọc lúc trả — quên một lần là lộ luôn số
liệu nội bộ ra trình duyệt của người dân.
"""

import uuid
from datetime import datetime
from typing import Any

from pydantic import ConfigDict, field_validator

from app.schemas.common import CamelModel

# Giới hạn cứng — callout dài là callout không ai đọc.
MAX_BODY = 300
MAX_EXAMPLES = 5
MAX_EXAMPLE_LEN = 40
MAX_WARNING = 300
MAX_NOTE = 500
MAX_REVIEWER = 64

# Chặn hai đầu ngưỡng ngập ngừng: dưới 6s là giật mình, trên 25s là quá muộn.
MIN_TRIGGER_IDLE_MS = 6_000
MAX_TRIGGER_IDLE_MS = 25_000


class Citation(CamelModel):
    text: str
    url: str | None = None


class InsightPublicRead(CamelModel):
    """Bản extension nhận. Đủ để vẽ callout, không hơn một chữ."""

    field_id: str
    stat_prefix: str
    body: str
    examples: list[str] = []
    warning: str | None = None
    related_field_id: str | None = None
    citation: Citation | None = None
    trigger_idle_ms: int


class InsightsPublicResponse(CamelModel):
    insights: list[InsightPublicRead]


class InsightAdminRead(CamelModel):
    """Bản cán bộ nhận — kèm bằng chứng để phán đoán có duyệt hay không."""

    id: uuid.UUID
    procedure_id: str
    field_id: str
    status: str

    stat_prefix: str
    body: str
    examples: list[str] = []
    warning: str | None = None
    related_field_id: str | None = None
    citation: Citation | None = None
    trigger_idle_ms: int

    evidence: dict[str, Any] = {}
    model: str = ""
    generated_at: datetime | None = None
    reviewed_by: str | None = None
    reviewed_at: datetime | None = None
    review_note: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


class InsightPatch(CamelModel):
    """Sửa chữ lúc duyệt. Cán bộ hiếm khi duyệt nguyên văn AI viết lần đầu —
    bắt sửa ở màn khác rồi quay lại duyệt là thiết kế tồi."""

    model_config = ConfigDict(extra="ignore")

    body: str | None = None
    examples: list[str] | None = None
    warning: str | None = None
    citation: Citation | None = None

    @field_validator("body", "warning")
    @classmethod
    def _cap_text(cls, v: str | None) -> str | None:
        if v is None:
            return None
        v = v.strip()[:MAX_BODY]
        return v or None

    @field_validator("examples")
    @classmethod
    def _cap_examples(cls, v: list[str] | None) -> list[str] | None:
        if v is None:
            return None
        return [e.strip()[:MAX_EXAMPLE_LEN] for e in v if e and e.strip()][:MAX_EXAMPLES]


class ApproveRequest(CamelModel):
    model_config = ConfigDict(extra="ignore")

    # Người duyệt lấy từ PHIÊN ĐĂNG NHẬP, không phải từ body — router ghi đè bằng
    # `username` trong token đã kiểm chữ ký (xem app/api/v1/admin_insights.py).
    # Giữ lại trường này để client cũ gửi lên không bị 422; giá trị gửi lên bị bỏ.
    reviewed_by: str = ""
    review_note: str | None = None
    patch: InsightPatch | None = None

    @field_validator("review_note")
    @classmethod
    def _cap_note(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return v.strip()[:MAX_NOTE] or None


class RejectRequest(ApproveRequest):
    """Từ chối BẮT BUỘC có lý do — bản ghi bị nhớ vĩnh viễn (job không sinh lại),
    nên phải để lại dấu vết vì sao, cho người sau đọc được."""

    review_note: str

    @field_validator("review_note")
    @classmethod
    def _require_note(cls, v: str) -> str:
        v = (v or "").strip()[:MAX_NOTE]
        if not v:
            raise ValueError("Từ chối phải kèm lý do.")
        return v


class RetireRequest(CamelModel):
    model_config = ConfigDict(extra="ignore")

    reviewed_by: str = ""  # ghi đè từ phiên — xem ApproveRequest.reviewed_by
    review_note: str | None = None


class ApproveBatchRequest(CamelModel):
    """Duyệt hàng loạt PHẢI là một lời gọi: portal chạy server action tuần tự,
    lặp Promise.all ở client sẽ xếp hàng từng cái một và rất chậm."""

    model_config = ConfigDict(extra="ignore")

    ids: list[uuid.UUID]
    reviewed_by: str = ""  # ghi đè từ phiên — xem ApproveRequest.reviewed_by


class AnalyzeRequest(CamelModel):
    model_config = ConfigDict(extra="ignore")

    procedure_id: str | None = None


class AnalyzeResponse(CamelModel):
    """Kết quả một lượt phân tích.

    PHẢI trả đủ bốn con số, không chỉ `created`: "không sinh được gợi ý nào" có
    hai nguyên nhân hoàn toàn khác nhau — chưa ô nào đủ dữ liệu (bình thường),
    và có ô đủ nhưng tầng sinh hỏng (KHÔNG bình thường, thường là thiếu khoá AI).
    Gộp hai thứ đó vào một con số là bắt người dùng đoán mò.
    """

    analyzed: int  # số ô có dữ liệu trong cửa sổ
    eligible: int  # số ô đạt tiêu chí "cần cứu"
    created: int  # số gợi ý nháp sinh được
    failures: list[str] = []  # lý do đọc được của từng ô hỏng
    # Số gợi ý bị TỰ GỠ lượt này vì chạy đủ lâu mà không giảm lỗi (spec §5).
    auto_retired: int = 0


class EffectArm(CamelModel):
    """Một nhánh của phép so holdout."""

    sessions: int
    error_rate: float
    abandon_rate: float


class InsightEffectiveness(CamelModel):
    """Gợi ý này có tác dụng thật không (spec §5).

    `enough_sample=False` thì portal PHẢI ghi "chưa đủ dữ liệu" và KHÔNG hiện
    phần trăm — con số rút từ vài phiên trông y như bằng chứng nhưng không phải.

    `error_delta` âm = nhóm thấy callout ít lỗi hơn = gợi ý đang cứu người.
    `None` = nhóm đối chứng không ai lỗi, không có mẫu số để so.
    """

    shown: EffectArm
    held: EffectArm
    enough_sample: bool
    error_delta: float | None = None
    abandon_delta: float | None = None
    # `significant=False` thì portal PHẢI nói "chưa kết luận được" và không diễn
    # giải dấu của `error_delta`. Nhánh đối chứng nhỏ khiến chênh lệch vài chục
    # phần trăm xảy ra thường xuyên chỉ do ngẫu nhiên.
    p_value: float | None = None
    significant: bool = False
    # Còn thiếu bao nhiêu phiên đối chứng nữa mới đủ ngưỡng. None = đã đủ.
    held_sessions_needed: int | None = None


class InsightStats(CamelModel):
    draft: int
    approved: int
    rejected: int
    retired: int
