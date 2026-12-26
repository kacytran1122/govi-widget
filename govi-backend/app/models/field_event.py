"""Bảng telemetry: một sự kiện tương tác của người dân với form Govi.

QUAN TRỌNG: bảng này KHÔNG bao giờ chứa giá trị người dân điền — chỉ metadata
(field nào, sự kiện gì, bao lâu, MÃ lỗi). Xem docs/telemetry-spec.md §0.
"""

import uuid
from datetime import datetime

from sqlalchemy import (
    JSON,
    BigInteger,
    Column,
    DateTime,
    Index,
    UniqueConstraint,
    func,
)
from sqlmodel import Field, SQLModel


class FieldEvent(SQLModel, table=True):
    __tablename__ = "field_events"
    __table_args__ = (
        # event_id do client sinh — khoá dedup, chặn double-count khi sendBeacon retry.
        UniqueConstraint("event_id", name="uq_field_events_event_id"),
        # Truy vấn dashboard hay cắt theo (thủ tục, field) và (thủ tục, loại sự kiện).
        Index("ix_field_events_procedure_field", "procedure_id", "field_id"),
        Index("ix_field_events_procedure_type", "procedure_id", "type"),
        Index("ix_field_events_created_at", "created_at"),
    )

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    event_id: uuid.UUID = Field(index=True)
    session_id: uuid.UUID = Field(index=True)
    procedure_id: str
    field_id: str | None = Field(default=None)
    type: str
    error_code: str | None = Field(default=None)
    severity: str | None = Field(default=None)
    duration_ms: int | None = Field(default=None)
    edit_count: int | None = Field(default=None)
    # metadata nhỏ, không PII (đã làm sạch ở tầng schema trước khi tới đây).
    meta: dict = Field(default_factory=dict, sa_column=Column(JSON, nullable=False))
    # Giờ máy client (epoch ms) — chỉ tham khảo. epoch ms > 2^31 nên phải BigInteger.
    client_ts: int | None = Field(default=None, sa_column=Column(BigInteger))
    # Mốc thời gian ĐÁNG TIN cho phân tích: giờ server lúc ghi.
    created_at: datetime | None = Field(
        default=None,
        sa_column=Column(
            DateTime(timezone=True), server_default=func.now(), nullable=False
        ),
    )
