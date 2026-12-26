"""Ingest telemetry tương tác form. Endpoint public (không auth), fire-and-forget.

Xem docs/telemetry-spec.md §3. Batch quá số lượng -> 422 (schema); body quá cỡ
-> 413 (middleware chặn TRƯỚC khi đọc thân, ở app/main.py).
"""

from fastapi import APIRouter, status

from app.api.deps import TelemetryServiceDep
from app.schemas.telemetry import TelemetryBatch, TelemetryIngestResponse

router = APIRouter(prefix="/telemetry", tags=["telemetry"])


@router.post(
    "/events",
    response_model=TelemetryIngestResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
async def ingest_events(
    payload: TelemetryBatch,
    service: TelemetryServiceDep,
) -> TelemetryIngestResponse:
    accepted = await service.ingest(payload.events)
    return TelemetryIngestResponse(accepted=accepted)
