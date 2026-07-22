"""Truy vấn bảng `field_insights`.

BẤT BIẾN: bộ lọc `status = 'approved'` cho đường công khai nằm Ở ĐÂY, không phải
ở tầng gọi. Đặt chốt cạnh dữ liệu thì không route nào quên lọc được — cùng cách
`PolicyRepository` chặn bản nháp.
"""

import uuid
from datetime import datetime, timezone

from sqlalchemy import func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from app.models.field_insight import FieldInsight
from app.repositories.base import BaseRepository


class FieldInsightRepository(BaseRepository[FieldInsight]):
    def __init__(self, session: AsyncSession) -> None:
        super().__init__(FieldInsight, session)

    async def list_published(self, procedure_id: str) -> list[FieldInsight]:
        """Đường CÔNG KHAI — extension gọi. Chỉ trả bản đã duyệt."""
        result = await self.session.execute(
            select(FieldInsight)
            .where(FieldInsight.procedure_id == procedure_id)
            .where(FieldInsight.status == "approved")
        )
        return list(result.scalars().all())

    async def list_by_status(
        self, status: str | None, *, offset: int = 0, limit: int = 50
    ) -> list[FieldInsight]:
        stmt = select(FieldInsight)
        if status:
            stmt = stmt.where(FieldInsight.status == status)
        stmt = stmt.order_by(FieldInsight.created_at.desc()).offset(offset).limit(limit)
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def count_by_status(self, status: str | None = None) -> int:
        stmt = select(func.count()).select_from(FieldInsight)
        if status:
            stmt = stmt.where(FieldInsight.status == status)
        result = await self.session.execute(stmt)
        return int(result.scalar_one())

    async def stats(self) -> dict[str, int]:
        """Đếm theo trạng thái trong MỘT lượt quét — badge sidebar gọi mỗi lần
        render, bắn 4 truy vấn cho việc này là lãng phí."""
        result = await self.session.execute(
            select(FieldInsight.status, func.count()).group_by(FieldInsight.status)
        )
        counts = {status: int(n) for status, n in result.all()}
        return {
            "draft": counts.get("draft", 0),
            "approved": counts.get("approved", 0),
            "rejected": counts.get("rejected", 0),
            "retired": counts.get("retired", 0),
        }

    async def find_live(self, procedure_id: str, field_id: str) -> FieldInsight | None:
        """Bản đang phát sóng của một ô — để retire trước khi duyệt bản mới."""
        result = await self.session.execute(
            select(FieldInsight)
            .where(FieldInsight.procedure_id == procedure_id)
            .where(FieldInsight.field_id == field_id)
            .where(FieldInsight.status == "approved")
        )
        return result.scalars().first()

    async def existing_pairs(self) -> dict[tuple[str, str], set[str]]:
        """Map (procedure_id, field_id) → tập trạng thái đã từng có.

        Job phân tích dùng để loại ứng viên: đã bị `rejected` thì không sinh lại
        (không dí cán bộ đúng gợi ý họ vừa gạt), đã `draft` thì đừng sinh trùng.
        """
        result = await self.session.execute(
            select(
                FieldInsight.procedure_id, FieldInsight.field_id, FieldInsight.status
            )
        )
        out: dict[tuple[str, str], set[str]] = {}
        for procedure_id, field_id, status in result.all():
            out.setdefault((procedure_id, field_id), set()).add(status)
        return out

    async def set_status(
        self,
        obj: FieldInsight,
        status: str,
        *,
        reviewed_by: str | None = None,
        review_note: str | None = None,
        commit: bool = True,
    ) -> FieldInsight:
        obj.status = status
        if reviewed_by is not None:
            obj.reviewed_by = reviewed_by
            obj.reviewed_at = datetime.now(timezone.utc)
        if review_note is not None:
            obj.review_note = review_note
        self.session.add(obj)
        if commit:
            await self.session.commit()
            await self.session.refresh(obj)
        return obj

    async def bulk_create(self, objs: list[FieldInsight]) -> int:
        if not objs:
            return 0
        self.session.add_all(objs)
        await self.session.commit()
        return len(objs)

    async def get_many(self, ids: list[uuid.UUID]) -> list[FieldInsight]:
        if not ids:
            return []
        result = await self.session.execute(
            select(FieldInsight).where(FieldInsight.id.in_(ids))
        )
        return list(result.scalars().all())
