from collections.abc import Iterable

from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from app.models.field_event import FieldEvent
from app.repositories.base import BaseRepository


class FieldEventRepository(BaseRepository[FieldEvent]):
    def __init__(self, session: AsyncSession) -> None:
        super().__init__(FieldEvent, session)

    async def existing_event_ids(self, event_ids: list) -> set:
        """Trả về tập event_id đã có trong DB (để lọc trùng, đếm chính xác 'accepted')."""
        if not event_ids:
            return set()
        result = await self.session.execute(
            select(FieldEvent.event_id).where(FieldEvent.event_id.in_(event_ids))
        )
        return set(result.scalars().all())

    async def bulk_create(self, objs: Iterable[FieldEvent]) -> None:
        objs = list(objs)
        if not objs:
            return
        self.session.add_all(objs)
        await self.session.commit()
