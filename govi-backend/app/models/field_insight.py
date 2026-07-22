"""Bảng gợi ý tại chỗ: câu Govi hiện cho người dân ngay tại ô họ hay bối rối.

Nguồn: AI đọc telemetry đám đông trong `field_events` (ẩn danh, không PII) rồi
đề xuất; cán bộ duyệt xong mới tới tay người dân. Xem docs/insight-spec.md.

BẤT BIẾN 1: chỉ dòng `status = "approved"` mới được trả qua endpoint công khai.
Bản nháp do AI sinh PHẢI qua người duyệt — cùng nguyên tắc với `Policy`.

BẤT BIẾN 2: mọi con số hiện cho người dân (`stat_prefix`) do SQL tính, KHÔNG do
LLM sinh. LLM chỉ viết chữ (`body`, `examples`, `warning`). Xem insight-spec §1.3.

BẤT BIẾN 3: bảng này KHÔNG chứa giá trị người dân điền. `examples` là ví dụ do
LLM viết ra từ định nghĩa form + quy định, không phải trích từ dữ liệu ai cả.
"""

import uuid
from datetime import datetime

from sqlalchemy import JSON, Column, DateTime, Index, func
from sqlmodel import Field, SQLModel

# Vòng đời: draft → approved → retired, hoặc draft → rejected (nhớ vĩnh viễn để
# job phân tích không dí lại đúng gợi ý cán bộ vừa gạt đi).
INSIGHT_STATUSES = ("draft", "approved", "rejected", "retired")


class FieldInsight(SQLModel, table=True):
    __tablename__ = "field_insights"
    __table_args__ = (
        Index("ix_field_insights_procedure_status", "procedure_id", "status"),
        Index("ix_field_insights_status_created", "status", "created_at"),
    )
    # ⚠️ CỐ Ý KHÔNG khai `uq_field_insights_live` (partial unique index "mỗi ô tối
    # đa MỘT bản approved") ở đây — nó chỉ nằm trong Alembic 0003.
    #
    # Vì sao: SQLAlchemy tạo index trên MỌI dialect, còn `postgresql_where` thì
    # chỉ Postgres hiểu. Test chạy SQLite qua `create_all` sẽ nhận một unique
    # index TOÀN PHẦN trên (procedure_id, field_id) — chặn luôn việc giữ lịch sử
    # draft/rejected/retired của cùng một ô, thứ mà thiết kế này cần.
    # Hậu quả tệ hơn cả test đỏ: schema lúc test khác schema lúc chạy thật.
    #
    # Alembic chỉ chạy trên Postgres nên đặt ràng buộc ở đó là đúng chỗ. Bất biến
    # "một bản phát sóng" vẫn được `InsightService.approve` thực thi (retire bản
    # cũ trước, cùng transaction) — DB chỉ là lớp chắn cuối.

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    procedure_id: str = Field(index=True)
    field_id: str
    status: str = Field(default="draft")

    # ——— Phần hiện cho người dân ———
    stat_prefix: str  # SQL sinh từ evidence — KHÔNG để LLM chạm vào
    body: str
    examples: list = Field(default_factory=list, sa_column=Column(JSON, nullable=False))
    warning: str | None = Field(default=None)
    # Ô liên quan: câu trả lời ở ô này làm phát sinh giấy tờ / ràng buộc ô khác.
    related_field_id: str | None = Field(default=None)
    citation: dict | None = Field(default=None, sa_column=Column(JSON))

    # Ngập ngừng bao lâu (im lặng khi đang focus) thì hiện. Dẫn xuất từ p90 dwell.
    trigger_idle_ms: int

    # ——— Phần CHỈ cán bộ thấy, KHÔNG lọt ra endpoint công khai ———
    evidence: dict = Field(default_factory=dict, sa_column=Column(JSON, nullable=False))
    model: str = Field(default="")
    generated_at: datetime | None = Field(
        default=None, sa_column=Column(DateTime(timezone=True))
    )
    reviewed_by: str | None = Field(default=None)
    reviewed_at: datetime | None = Field(
        default=None, sa_column=Column(DateTime(timezone=True))
    )
    review_note: str | None = Field(default=None)

    created_at: datetime | None = Field(
        default=None,
        sa_column=Column(
            DateTime(timezone=True), server_default=func.now(), nullable=False
        ),
    )
    updated_at: datetime | None = Field(
        default=None,
        sa_column=Column(
            DateTime(timezone=True),
            server_default=func.now(),
            onupdate=func.now(),
            nullable=False,
        ),
    )
