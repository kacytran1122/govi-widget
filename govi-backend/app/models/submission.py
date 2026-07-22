"""Hồ sơ kê khai (submission) + giấy tờ đính kèm.

Người dân soạn hồ sơ qua extension trên Cổng Dịch vụ công; AI soát ngay lúc nộp
và kết quả được lưu lại; cán bộ mở ở portal (/ho-so) để duyệt.

Sơ đồ trạng thái:

    draft ──→ validated ──→ submitted ──┬──→ approved
                                        └──→ rejected

Ba trạng thái đầu là của luồng người dân, hai trạng thái cuối là của cán bộ.
Ràng buộc CHECK nằm ở DB (alembic 0005) chứ không chỉ ở đây — service tầng trên
sai một chỗ thì DB vẫn chặn.
"""

import uuid
from datetime import datetime
from typing import Literal

from sqlalchemy import JSON, Boolean, Column, DateTime, false, func
from sqlmodel import Field, SQLModel

Status = Literal["draft", "validated", "submitted", "approved", "rejected"]
STATUSES: tuple[str, ...] = ("draft", "validated", "submitted", "approved", "rejected")


class Submission(SQLModel, table=True):
    __tablename__ = "submissions"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    procedure_id: str = Field(index=True, description="Mã thủ tục, vd 1.004194")
    citizen_name: str | None = Field(default=None)
    # Toàn bộ giá trị người dân điền, khoá = fieldId khớp forms.js của extension.
    values: dict = Field(default_factory=dict, sa_column=Column(JSON, nullable=False))
    # Cột là `str` chứ không phải `Status`: SQLModel không ánh xạ được Literal
    # thành kiểu cột (issubclass() trên Literal ném TypeError ngay lúc import).
    # Ràng buộc thật nằm ở CHECK `ck_submissions_status` dưới DB, còn `Status`
    # dùng cho tầng schema/API — xem app/schemas/submission.py.
    status: str = Field(default="draft", index=True)

    # ── AI soát sẵn lúc nộp ───────────────────────────────────────────────
    # Danh sách Issue (app/schemas/common.py) do /ai/validate trả về, LƯU LẠI chứ
    # không soát lại lúc cán bộ mở: mở hai lần ra hai kết quả thì không duyệt được.
    ai_issues: list | None = Field(default=None, sa_column=Column(JSON, nullable=True))
    ai_scanned_at: datetime | None = Field(
        default=None, sa_column=Column(DateTime(timezone=True), nullable=True)
    )

    # ── Dấu vết duyệt ─────────────────────────────────────────────────────
    # `reviewed_by` LẤY TỪ PHIÊN đăng nhập, không nhận từ body client — nếu không
    # thì cán bộ tự khai tên mình và dấu vết kiểm duyệt bịa được.
    reviewed_by: str | None = Field(default=None)
    reviewed_at: datetime | None = Field(
        default=None, sa_column=Column(DateTime(timezone=True), nullable=True)
    )
    review_note: str | None = Field(default=None)
    # Cán bộ duyệt trong khi AI còn cảnh báo mức `error`. AI chỉ là gợi ý nên việc
    # này ĐƯỢC PHÉP; ghi lại để đo về sau AI cảnh báo đúng bao nhiêu phần trăm.
    overrode_ai_issues: bool = Field(
        default=False,
        sa_column=Column(Boolean(), server_default=false(), nullable=False),
    )

    created_at: datetime | None = Field(
        default=None,
        sa_column=Column(DateTime(timezone=True), server_default=func.now(), nullable=False),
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


class SubmissionDocument(SQLModel, table=True):
    """Một giấy tờ người dân đính kèm — CHỈ con trỏ, file thật nằm ở GCS.

    Không nhét bytes vào Postgres: Neon tính tiền theo dung lượng, và ảnh CCCD
    nằm trong DB thì mọi bản backup/replica lại thành thêm một bản sao giấy tờ
    công dân. Vòng đời file do lifecycle của bucket lo — xem
    govi-infra/terraform/storage.tf (tự xoá sau `submissions_retention_days`).
    """

    __tablename__ = "submission_documents"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    submission_id: uuid.UUID = Field(foreign_key="submissions.id", index=True)
    # Khớp `data-govi-field` của extension và id khai trong apps/extension/forms.js.
    field_id: str
    object_name: str = Field(description="Đường dẫn object trong bucket, không phải URL")
    file_name: str
    mime: str
    size: int
    sha256: str = Field(max_length=64)

    created_at: datetime | None = Field(
        default=None,
        sa_column=Column(DateTime(timezone=True), server_default=func.now(), nullable=False),
    )
