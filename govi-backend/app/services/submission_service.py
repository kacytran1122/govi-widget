"""Nghiệp vụ cho hồ sơ. Router chỉ gọi service; service dùng repository.

Chỗ đặt luật nghiệp vụ (đổi trạng thái, kiểm tra quyền, gọi AI...). Hiện là
CRUD thuần — thêm logic vào đây khi cần.
"""

import uuid
from datetime import UTC, datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictError, NotFoundError
from app.models.submission import Submission
from app.repositories.submission import SubmissionRepository
from app.schemas.submission import SubmissionCreate, SubmissionReview, SubmissionUpdate


class SubmissionService:
    def __init__(self, session: AsyncSession) -> None:
        self.repo = SubmissionRepository(session)

    async def get(self, submission_id: uuid.UUID) -> Submission:
        obj = await self.repo.get(submission_id)
        if obj is None:
            raise NotFoundError("Không tìm thấy hồ sơ.")
        return obj

    async def get_detail(self, submission_id: uuid.UUID) -> tuple[Submission, list]:
        """Hồ sơ kèm danh sách giấy tờ — cho màn duyệt của cán bộ.

        Tách khỏi `get()` vì danh sách giấy tờ là một câu query nữa; các đường
        khác (PATCH trạng thái, xoá) không cần tới nó.
        """
        obj = await self.get(submission_id)
        return obj, await self.repo.documents(submission_id)

    async def list(self, *, offset: int = 0, limit: int = 50) -> tuple[list[Submission], int]:
        items = await self.repo.list(offset=offset, limit=limit)
        total = await self.repo.count()
        return items, total

    async def create(self, data: SubmissionCreate) -> Submission:
        return await self.repo.create(Submission(**data.model_dump()))

    async def update(self, submission_id: uuid.UUID, data: SubmissionUpdate) -> Submission:
        obj = await self.get(submission_id)
        return await self.repo.update(obj, data.model_dump(exclude_unset=True))

    async def review(
        self, submission_id: uuid.UUID, data: SubmissionReview, *, reviewer: str
    ) -> Submission:
        """Cán bộ duyệt hoặc từ chối hồ sơ.

        AI CHỈ LÀ GỢI Ý: hồ sơ còn cảnh báo mức `error` vẫn duyệt được. Nhưng khi
        đó `overrode_ai_issues` bật lên — không phải để trách cán bộ, mà để về sau
        đối chiếu được AI cảnh báo đúng bao nhiêu phần trăm. Không đo được thì
        không biết nên tin nó tới đâu.

        `reviewer` LẤY TỪ PHIÊN, router truyền vào; service không nhận tên từ body.
        """
        obj = await self.get(submission_id)
        if obj.status in ("approved", "rejected"):
            raise ConflictError(
                f"Hồ sơ đã được {'duyệt' if obj.status == 'approved' else 'từ chối'} rồi."
            )

        has_error = any((i.get("severity") == "error") for i in (obj.ai_issues or []))
        return await self.repo.update(
            obj,
            {
                "status": data.decision,
                "reviewed_by": reviewer,
                "reviewed_at": datetime.now(UTC),
                "review_note": data.note,
                "overrode_ai_issues": data.decision == "approved" and has_error,
            },
        )

    async def delete(self, submission_id: uuid.UUID) -> None:
        obj = await self.get(submission_id)
        await self.repo.delete(obj)
