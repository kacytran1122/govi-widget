"""Bảng `policies` — chính sách đã chưng cất thành thẻ máy đọc được.

Một dòng = một PolicyCard (docs/policy-radar-spec.md §4.1): nội dung cho người
dân đọc + `predicate` để máy xét ai thuộc nhóm thụ hưởng + trích dẫn điều khoản
để người dân tự kiểm chứng.

BẤT BIẾN: chỉ dòng `status = "published"` mới tới tay công dân. Bản nháp do AI
trích PHẢI qua người duyệt — AI không được tự công bố diễn giải pháp luật.
"""

import uuid
from datetime import date, datetime

from sqlalchemy import JSON, Column, DateTime, Index, UniqueConstraint, func
from sqlmodel import Field, SQLModel

# Vòng đời: draft --duyệt--> approved --publish--> published --retract--> retracted
STATUS_DRAFT = "draft"
STATUS_APPROVED = "approved"
STATUS_PUBLISHED = "published"
STATUS_RETRACTED = "retracted"

# `elevated` = predicate chạm thuộc tính nhạy cảm (dân tộc, tôn giáo) -> buộc hai
# người duyệt trước khi được publish. Xem spec §3.3.
SENSITIVITY_NORMAL = "normal"
SENSITIVITY_ELEVATED = "elevated"


class Policy(SQLModel, table=True):
    __tablename__ = "policies"
    __table_args__ = (
        # `slug` là id ổn định lộ ra ngoài; `version` tăng mỗi lần publish lại.
        UniqueConstraint("slug", name="uq_policies_slug"),
        # Truy vấn nóng của đường kéo: lọc theo trạng thái + hạn còn hiệu lực.
        Index("ix_policies_status_deadline", "status", "deadline"),
    )

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    slug: str = Field(index=True)
    version: int = Field(default=1)
    # quyen_loi | han_giay_to | su_kien_doi — hiện chỉ chính sách mới nằm ở bảng này.
    kind: str = Field(default="quyen_loi")

    # ── Nội dung cho người dân ───────────────────────────────────────────
    title: str
    issuer: str
    doc_no: str
    effective_from: date | None = Field(default=None)
    deadline: date | None = Field(default=None, index=True)
    benefit_plain: str
    summary_plain: str = Field(default="")

    # ── Máy đọc ──────────────────────────────────────────────────────────
    predicate: dict = Field(default_factory=dict, sa_column=Column(JSON, nullable=False))
    linked_procedures: list = Field(default_factory=list, sa_column=Column(JSON, nullable=False))
    # RỖNG = CẤM PUBLISH. Không trích dẫn thì không được nói với dân là luật nói vậy.
    citations: list = Field(default_factory=list, sa_column=Column(JSON, nullable=False))

    # ── Kiểm soát ────────────────────────────────────────────────────────
    status: str = Field(default=STATUS_DRAFT, index=True)
    sensitivity: str = Field(default=SENSITIVITY_NORMAL)
    min_cohort_size: int = Field(default=50)  # ngưỡng k-ẩn danh cho đường đẩy

    # ── Vết của khâu trích & duyệt (không bao giờ lộ ra ngoài) ───────────
    confidence: float | None = Field(default=None)
    source_text: str | None = Field(default=None)
    source_url: str | None = Field(default=None)
    unmapped_conditions: list = Field(default_factory=list, sa_column=Column(JSON, nullable=False))
    reviewed_by: str | None = Field(default=None)
    reviewed_at: datetime | None = Field(default=None, sa_column=Column(DateTime(timezone=True)))
    # Bắt buộc khi sensitivity = elevated.
    second_reviewed_by: str | None = Field(default=None)
    # Thu hồi một khẳng định pháp lý phải nêu được lý do, để còn truy vết về sau.
    retract_reason: str | None = Field(default=None)

    created_at: datetime | None = Field(
        default=None,
        sa_column=Column(DateTime(timezone=True), server_default=func.now(), nullable=False),
    )
    updated_at: datetime | None = Field(
        default=None,
        sa_column=Column(
            DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
        ),
    )
