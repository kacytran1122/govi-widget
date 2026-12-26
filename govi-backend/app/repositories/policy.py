"""Truy vấn bảng `policies`."""

from datetime import date

from sqlalchemy import func, or_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from app.models.policy import STATUS_PUBLISHED, Policy
from app.repositories.base import BaseRepository


class PolicyRepository(BaseRepository[Policy]):
    def __init__(self, session: AsyncSession) -> None:
        super().__init__(Policy, session)

    async def get_by_slug(self, slug: str) -> Policy | None:
        result = await self.session.execute(select(Policy).where(Policy.slug == slug))
        return result.scalars().first()

    async def list_by_status(
        self, *, status: str | None = None, offset: int = 0, limit: int = 50
    ) -> tuple[list[Policy], int]:
        """Danh sách cho portal. Trả kèm tổng để phân trang."""
        stmt = select(Policy)
        count_stmt = select(func.count()).select_from(Policy)
        if status:
            stmt = stmt.where(Policy.status == status)
            count_stmt = count_stmt.where(Policy.status == status)

        rows = await self.session.execute(
            stmt.order_by(Policy.updated_at.desc(), Policy.slug).offset(offset).limit(limit)
        )
        total = await self.session.execute(count_stmt)
        return list(rows.scalars().all()), int(total.scalar_one())

    async def list_active(self, today: date) -> list[Policy]:
        """Chính sách ĐANG có hiệu lực và còn hạn nộp — đầu vào của đường kéo.

        Ba bộ lọc, mỗi cái chặn một kiểu sai khác nhau:
        - `status = published`: bản nháp/đã thu hồi KHÔNG BAO GIỜ tới tay dân.
        - `deadline`: hết hạn nộp thì nhắc chỉ làm người dân tiếc, không giúp gì.
        - `effective_from`: chưa có hiệu lực mà đã nhắc là nói sai luật hiện hành.
        """
        stmt = (
            select(Policy)
            .where(Policy.status == STATUS_PUBLISHED)
            .where(or_(Policy.deadline.is_(None), Policy.deadline >= today))
            .where(or_(Policy.effective_from.is_(None), Policy.effective_from <= today))
            .order_by(Policy.slug)  # thứ tự tất định; xếp hạng thật làm ở service
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all())
