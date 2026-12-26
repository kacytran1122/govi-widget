"""adopt submissions (đưa bảng đã tồn tại vào vòng quản lý của Alembic)

Revision ID: 0004_adopt_submissions
Revises: 0003_create_field_insights
Create Date: 2026-07-18

Bảng `submissions` ra đời trước khi dự án có Alembic, nên tới giờ nó chỉ tồn tại
nhờ `SQLModel.metadata.create_all` (app/models/__init__.py). Ba bảng còn lại đều
có migration; riêng bảng này thì không — nghĩa là không ai thêm nổi một cột vào
nó qua đường migration.

Migration này KHÔNG đổi gì về mặt dữ liệu. Nó chỉ nhận bảng về: DB nào đã có sẵn
bảng (production, máy dev đã chạy app) thì bỏ qua; DB trắng (CI, máy mới) thì tạo
đúng hình dạng `create_all` vẫn tạo. Sau bước này 0005 mới thêm cột được.

Bắt buộc phải dò trước khi tạo: chạy thẳng `create_table` trên production sẽ đổ
với "relation already exists" và cả chuỗi migration đứng lại tại đây.
"""

import sqlalchemy as sa

from alembic import op

revision = "0004_adopt_submissions"
down_revision = "0003_create_field_insights"
branch_labels = None
depends_on = None


def _has_table(name: str) -> bool:
    return sa.inspect(op.get_bind()).has_table(name)


def upgrade() -> None:
    if _has_table("submissions"):
        return

    op.create_table(
        "submissions",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("procedure_id", sa.String(), nullable=False),
        sa.Column("citizen_name", sa.String(), nullable=True),
        sa.Column("values", sa.JSON(), nullable=False),
        sa.Column("status", sa.String(), nullable=False),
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
    op.create_index("ix_submissions_procedure_id", "submissions", ["procedure_id"])
    op.create_index("ix_submissions_status", "submissions", ["status"])


def downgrade() -> None:
    # CỐ Ý không xoá bảng. Migration này chỉ "nhận" một bảng có sẵn; hạ cấp mà
    # drop thì bản thân nó xoá mất dữ liệu hồ sơ mà nó chưa từng tạo ra.
    pass
