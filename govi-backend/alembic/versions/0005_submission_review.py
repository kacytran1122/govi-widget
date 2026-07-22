"""submissions: kết quả AI soát + dấu vết duyệt + bảng giấy tờ đính kèm

Revision ID: 0005_submission_review
Revises: 0004_adopt_submissions
Create Date: 2026-07-18

Phục vụ màn /ho-so của portal: cán bộ mở hồ sơ, thấy sẵn cảnh báo AI đã soát lúc
người dân nộp, xem lại giấy tờ đính kèm, rồi duyệt hoặc từ chối.

BA QUYẾT ĐỊNH THIẾT KẾ ĐÃ CHỐT, đừng đảo lại khi sửa sau:

1. `ai_issues` LƯU SẴN, không soát lại lúc cán bộ mở. Một lượt OCR + LLM cho mỗi
   lần mở danh sách thì vừa chậm vừa tốn, và mở hai lần ra hai kết quả khác nhau
   thì không ai dám dựa vào đó để duyệt. Cùng lý do với docs/insight-spec.md §21.

2. AI CHỈ LÀ GỢI Ý. Không có ràng buộc nào chặn cán bộ duyệt hồ sơ còn cảnh báo
   `error` — nhưng khi đó `overrode_ai_issues` bật lên, để về sau đối chiếu được
   "AI cảnh báo đúng bao nhiêu phần trăm".

3. Giấy tờ nằm ở GCS, DB chỉ giữ ĐƯỜNG DẪN + `sha256`. Không nhét bytes vào
   Postgres: Neon tính tiền theo dung lượng, và ảnh CCCD trong DB thì mọi bản
   backup/replica đều thành một bản sao giấy tờ công dân nữa.
"""

import sqlalchemy as sa

from alembic import op

revision = "0005_submission_review"
down_revision = "0004_adopt_submissions"
branch_labels = None
depends_on = None

# draft/validated/submitted là của luồng người dân; approved/rejected là của cán bộ.
STATUSES = ("draft", "validated", "submitted", "approved", "rejected")
CK_STATUS = "ck_submissions_status"


def upgrade() -> None:
    op.add_column("submissions", sa.Column("ai_issues", sa.JSON(), nullable=True))
    op.add_column(
        "submissions",
        sa.Column("ai_scanned_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column("submissions", sa.Column("reviewed_by", sa.String(), nullable=True))
    op.add_column(
        "submissions",
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column("submissions", sa.Column("review_note", sa.String(), nullable=True))
    op.add_column(
        "submissions",
        sa.Column(
            "overrode_ai_issues",
            sa.Boolean(),
            server_default=sa.false(),
            nullable=False,
        ),
    )

    # `status` tới giờ là String trần: không enum, không CHECK, và
    # SubmissionUpdate.status cũng chỉ là `str | None` — nghĩa là PATCH gán được
    # chuỗi bất kỳ. Dọn rác trước rồi mới siết, vì DB production có thể đã dính.
    op.execute(
        sa.text(
            "UPDATE submissions SET status = 'draft' WHERE status IS NULL OR status NOT IN :ok"
        ).bindparams(sa.bindparam("ok", value=STATUSES, expanding=True))
    )
    op.create_check_constraint(
        CK_STATUS,
        "submissions",
        sa.column("status").in_(STATUSES),
    )

    op.create_table(
        "submission_documents",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("submission_id", sa.Uuid(), nullable=False),
        # Khớp `data-govi-field` của extension và id khai trong apps/extension/forms.js.
        sa.Column("field_id", sa.String(), nullable=False),
        sa.Column("object_name", sa.String(), nullable=False),
        sa.Column("file_name", sa.String(), nullable=False),
        sa.Column("mime", sa.String(), nullable=False),
        sa.Column("size", sa.Integer(), nullable=False),
        # Để phát hiện file bị thay sau khi nộp, và để nhận ra hai lần nộp cùng
        # một tờ giấy mà không phải mở file ra so.
        sa.Column("sha256", sa.String(length=64), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
        # Xoá hồ sơ là xoá luôn dòng giấy tờ. Việc xoá file thật trên GCS do
        # lifecycle của bucket lo (govi-infra/terraform/storage.tf).
        sa.ForeignKeyConstraint(["submission_id"], ["submissions.id"], ondelete="CASCADE"),
    )
    op.create_index(
        "ix_submission_documents_submission_id",
        "submission_documents",
        ["submission_id"],
    )
    # Mỗi ô giấy tờ trên form giữ đúng một file của lần nộp đó.
    op.create_index(
        "uq_submission_documents_field",
        "submission_documents",
        ["submission_id", "field_id"],
        unique=True,
    )


def downgrade() -> None:
    op.drop_index("uq_submission_documents_field", table_name="submission_documents")
    op.drop_index("ix_submission_documents_submission_id", table_name="submission_documents")
    op.drop_table("submission_documents")

    op.drop_constraint(CK_STATUS, "submissions", type_="check")
    for col in (
        "overrode_ai_issues",
        "review_note",
        "reviewed_at",
        "reviewed_by",
        "ai_scanned_at",
        "ai_issues",
    ):
        op.drop_column("submissions", col)
