# BẮT BUỘC, không phải cho gọn: class này có method tên `list`, nó che builtin
# `list` với mọi annotation phía dưới. Python 3.12 (bản chạy trong container) đánh
# giá annotation NGAY lúc import nên `list[SubmissionDocument]` ném
# "'function' object is not subscriptable" và app chết lúc khởi động; 3.14 của máy
# dev đánh giá trễ nên chạy ngon — đúng khoảng lệch đã làm đổ production một lần.
from __future__ import annotations

import uuid

from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from app.models.submission import Submission, SubmissionDocument
from app.repositories.base import BaseRepository


class SubmissionRepository(BaseRepository[Submission]):
    def __init__(self, session: AsyncSession) -> None:
        super().__init__(Submission, session)

    async def list(self, *, offset: int = 0, limit: int = 50) -> list[Submission]:
        """Mới cập nhật lên trước — `BaseRepository.list` không sắp xếp gì cả.

        Không chỉ là chuyện hiển thị: `offset/limit` mà không `order_by` thì thứ tự
        do Postgres tuỳ ý trả, nên lật sang trang 2 có thể gặp lại hồ sơ của trang 1
        và bỏ sót hồ sơ khác. Kèm `id` làm khoá phụ để hai hồ sơ trùng `updated_at`
        (hay gặp với dữ liệu seed) vẫn ra thứ tự cố định giữa các lần gọi.
        """
        result = await self.session.execute(
            select(Submission)
            .order_by(Submission.updated_at.desc(), Submission.id)
            .offset(offset)
            .limit(limit)
        )
        return list(result.scalars().all())

    async def documents(self, submission_id: uuid.UUID) -> list[SubmissionDocument]:
        result = await self.session.execute(
            select(SubmissionDocument)
            .where(SubmissionDocument.submission_id == submission_id)
            .order_by(SubmissionDocument.field_id)
        )
        return list(result.scalars().all())

    async def list_by_procedure(self, procedure_id: str) -> list[Submission]:
        result = await self.session.execute(
            select(Submission).where(Submission.procedure_id == procedure_id)
        )
        return list(result.scalars().all())
