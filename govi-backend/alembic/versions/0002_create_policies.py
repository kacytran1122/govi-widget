"""create policies (Govi Radar — chính sách đã chưng cất)

Revision ID: 0002_create_policies
Revises: 0001_create_field_events
Create Date: 2026-07-18

Xem docs/policy-radar-spec.md §5.1. Chỉ dòng `status = 'published'` mới tới tay
công dân — bản nháp do AI trích phải qua người duyệt.
"""

import sqlalchemy as sa

from alembic import op

revision = "0002_create_policies"
down_revision = "0001_create_field_events"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "policies",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("slug", sa.String(), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("kind", sa.String(), nullable=False),
        sa.Column("title", sa.String(), nullable=False),
        sa.Column("issuer", sa.String(), nullable=False),
        sa.Column("doc_no", sa.String(), nullable=False),
        sa.Column("effective_from", sa.Date(), nullable=True),
        sa.Column("deadline", sa.Date(), nullable=True),
        sa.Column("benefit_plain", sa.String(), nullable=False),
        sa.Column("summary_plain", sa.String(), nullable=False),
        sa.Column("predicate", sa.JSON(), nullable=False),
        sa.Column("linked_procedures", sa.JSON(), nullable=False),
        sa.Column("citations", sa.JSON(), nullable=False),
        sa.Column("status", sa.String(), nullable=False),
        sa.Column("sensitivity", sa.String(), nullable=False),
        sa.Column("min_cohort_size", sa.Integer(), nullable=False),
        sa.Column("confidence", sa.Float(), nullable=True),
        sa.Column("source_text", sa.String(), nullable=True),
        sa.Column("source_url", sa.String(), nullable=True),
        sa.Column("unmapped_conditions", sa.JSON(), nullable=False),
        sa.Column("reviewed_by", sa.String(), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("second_reviewed_by", sa.String(), nullable=True),
        sa.Column("retract_reason", sa.String(), nullable=True),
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
        sa.UniqueConstraint("slug", name="uq_policies_slug"),
    )
    op.create_index("ix_policies_slug", "policies", ["slug"])
    op.create_index("ix_policies_status", "policies", ["status"])
    op.create_index("ix_policies_deadline", "policies", ["deadline"])
    op.create_index("ix_policies_status_deadline", "policies", ["status", "deadline"])


def downgrade() -> None:
    op.drop_index("ix_policies_status_deadline", table_name="policies")
    op.drop_index("ix_policies_deadline", table_name="policies")
    op.drop_index("ix_policies_status", table_name="policies")
    op.drop_index("ix_policies_slug", table_name="policies")
    op.drop_table("policies")
