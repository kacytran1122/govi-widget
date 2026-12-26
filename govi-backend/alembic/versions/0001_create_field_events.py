"""create field_events (telemetry tương tác form)

Revision ID: 0001_create_field_events
Revises:
Create Date: 2026-07-18

Bảng metadata tương tác — KHÔNG chứa giá trị người dân điền. Xem
docs/telemetry-spec.md. (Các bảng khác hiện được tạo bằng init_db/create_all;
đây là bảng đầu tiên đưa vào Alembic.)
"""

import sqlalchemy as sa

from alembic import op

revision = "0001_create_field_events"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "field_events",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("event_id", sa.Uuid(), nullable=False),
        sa.Column("session_id", sa.Uuid(), nullable=False),
        sa.Column("procedure_id", sa.String(), nullable=False),
        sa.Column("field_id", sa.String(), nullable=True),
        sa.Column("type", sa.String(), nullable=False),
        sa.Column("error_code", sa.String(), nullable=True),
        sa.Column("severity", sa.String(), nullable=True),
        sa.Column("duration_ms", sa.Integer(), nullable=True),
        sa.Column("edit_count", sa.Integer(), nullable=True),
        sa.Column("meta", sa.JSON(), nullable=False),
        sa.Column("client_ts", sa.BigInteger(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("event_id", name="uq_field_events_event_id"),
    )
    op.create_index("ix_field_events_event_id", "field_events", ["event_id"])
    op.create_index("ix_field_events_session_id", "field_events", ["session_id"])
    op.create_index(
        "ix_field_events_procedure_field", "field_events", ["procedure_id", "field_id"]
    )
    op.create_index(
        "ix_field_events_procedure_type", "field_events", ["procedure_id", "type"]
    )
    op.create_index("ix_field_events_created_at", "field_events", ["created_at"])


def downgrade() -> None:
    op.drop_index("ix_field_events_created_at", table_name="field_events")
    op.drop_index("ix_field_events_procedure_type", table_name="field_events")
    op.drop_index("ix_field_events_procedure_field", table_name="field_events")
    op.drop_index("ix_field_events_session_id", table_name="field_events")
    op.drop_index("ix_field_events_event_id", table_name="field_events")
    op.drop_table("field_events")
