"""create field_insights (Govi Insights — gợi ý tại chỗ cho người dân)

Revision ID: 0003_create_field_insights
Revises: 0002_create_policies
Create Date: 2026-07-18

Xem docs/insight-spec.md §2.1. Chỉ dòng `status = 'approved'` mới tới tay người
dân — bản nháp do AI sinh phải qua người duyệt.
"""

import sqlalchemy as sa

from alembic import op

revision = "0003_create_field_insights"
down_revision = "0002_create_policies"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "field_insights",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("procedure_id", sa.String(), nullable=False),
        sa.Column("field_id", sa.String(), nullable=False),
        sa.Column("status", sa.String(), nullable=False),
        sa.Column("stat_prefix", sa.String(), nullable=False),
        sa.Column("body", sa.String(), nullable=False),
        sa.Column("examples", sa.JSON(), nullable=False),
        sa.Column("warning", sa.String(), nullable=True),
        sa.Column("related_field_id", sa.String(), nullable=True),
        sa.Column("citation", sa.JSON(), nullable=True),
        sa.Column("trigger_idle_ms", sa.Integer(), nullable=False),
        sa.Column("evidence", sa.JSON(), nullable=False),
        sa.Column("model", sa.String(), nullable=False),
        sa.Column("generated_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("reviewed_by", sa.String(), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("review_note", sa.String(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_field_insights_procedure_id", "field_insights", ["procedure_id"]
    )
    op.create_index(
        "ix_field_insights_procedure_status",
        "field_insights",
        ["procedure_id", "status"],
    )
    op.create_index(
        "ix_field_insights_status_created", "field_insights", ["status", "created_at"]
    )
    # Mỗi ô tối đa MỘT gợi ý đang phát sóng. Partial index: chỉ ràng buộc trên
    # dòng 'approved', để lịch sử draft/rejected/retired vẫn giữ được đầy đủ.
    op.create_index(
        "uq_field_insights_live",
        "field_insights",
        ["procedure_id", "field_id"],
        unique=True,
        postgresql_where=sa.text("status = 'approved'"),
    )


def downgrade() -> None:
    op.drop_index("uq_field_insights_live", table_name="field_insights")
    op.drop_index("ix_field_insights_status_created", table_name="field_insights")
    op.drop_index("ix_field_insights_procedure_status", table_name="field_insights")
    op.drop_index("ix_field_insights_procedure_id", table_name="field_insights")
    op.drop_table("field_insights")
