"""Nghiệp vụ ingest telemetry.

Luồng: validate từng event (bỏ cái hỏng) -> dedup trong batch -> dedup với DB
-> ghi phần mới. `accepted` = số event MỚI thật sự ghi vào.
"""

from typing import Any

from pydantic import ValidationError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.field_event import FieldEvent
from app.repositories.field_event import FieldEventRepository
from app.schemas.telemetry import FieldEventIn


class TelemetryService:
    def __init__(self, session: AsyncSession) -> None:
        self.repo = FieldEventRepository(session)

    async def ingest(self, raw_events: list[dict[str, Any]]) -> int:
        # 1. Validate + làm sạch từng event; event hỏng bị bỏ, không phá cả batch.
        #    Dedup trong batch bằng dict theo event_id (client có thể gửi lặp).
        parsed: dict[Any, FieldEventIn] = {}
        for raw in raw_events:
            try:
                event = FieldEventIn.model_validate(raw)
            except ValidationError:
                continue
            parsed[event.event_id] = event

        if not parsed:
            return 0

        # 2. Bỏ những event_id đã có trong DB (idempotent với sendBeacon retry).
        existing = await self.repo.existing_event_ids(list(parsed.keys()))
        new_events = [ev for eid, ev in parsed.items() if eid not in existing]
        if not new_events:
            return 0

        # 3. Ghi. UniqueConstraint(event_id) là chốt toàn vẹn cuối; một cuộc đua
        #    ghi trùng đồng thời (gần như không xảy ra ở quy mô này) sẽ vỡ commit
        #    và mất đúng batch đó — chấp nhận được với telemetry fire-and-forget.
        await self.repo.bulk_create(self._to_model(ev) for ev in new_events)
        return len(new_events)

    @staticmethod
    def _to_model(ev: FieldEventIn) -> FieldEvent:
        return FieldEvent(
            event_id=ev.event_id,
            session_id=ev.session_id,
            procedure_id=ev.procedure_id,
            type=ev.type.value,
            field_id=ev.field_id,
            error_code=ev.error_code,
            severity=ev.severity,
            duration_ms=ev.duration_ms,
            edit_count=ev.edit_count,
            meta=ev.meta,
            client_ts=ev.ts,
        )
