"""Gợi ý tại chỗ — đường QUẢN TRỊ, portal gọi. Duyệt / từ chối / gỡ / phân tích.

ĐÃ CÓ AUTH: cả nhóm nằm sau `require_admin` (khai ở dòng `APIRouter(...)`), và
`reviewedBy` lấy từ PHIÊN ĐĂNG NHẬP chứ không từ body. Điều đó quan trọng hơn cái
chốt cửa: trước đây cán bộ tự khai tên mình, nghĩa là dấu vết "ai duyệt câu gợi ý
pháp lý này" hoàn toàn bịa được. Giờ nó là `username` trong token đã kiểm chữ ký.
"""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

from app.api.deps import (
    AdminUserDep,
    InsightAnalyzeServiceDep,
    InsightServiceDep,
    require_admin,
)
from app.schemas.common import Page
from app.services.insights import effectiveness
from app.schemas.insights import (
    MAX_REVIEWER,
    AnalyzeRequest,
    AnalyzeResponse,
    ApproveBatchRequest,
    ApproveRequest,
    EffectArm,
    InsightAdminRead,
    InsightEffectiveness,
    InsightStats,
    RejectRequest,
    RetireRequest,
)

router = APIRouter(
    prefix="/admin/insights",
    tags=["insights-admin"],
    dependencies=[Depends(require_admin)],
)


def _reviewer(user: AdminUserDep) -> str:
    """Tên người duyệt để ghi vào bản ghi — LUÔN từ token, không bao giờ từ body."""
    return user.username[:MAX_REVIEWER]


ReviewerDep = Annotated[str, Depends(_reviewer)]


@router.get("", response_model=Page)
async def list_insights(
    service: InsightServiceDep,
    status_filter: str | None = Query(None, alias="status"),
    offset: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
) -> Page:
    rows, total = await service.list(status_filter, offset=offset, limit=limit)
    return Page(
        items=[InsightAdminRead.model_validate(r) for r in rows],
        total=total,
        offset=offset,
        limit=limit,
    )


@router.get("/stats", response_model=InsightStats)
async def insight_stats(service: InsightServiceDep) -> InsightStats:
    return InsightStats(**await service.stats())


@router.post("/analyze", response_model=AnalyzeResponse, status_code=status.HTTP_202_ACCEPTED)
async def analyze(
    payload: AnalyzeRequest,
    service: InsightAnalyzeServiceDep,
) -> AnalyzeResponse:
    """Chạy một lượt phân tích ngay.

    Chạy ĐỒNG BỘ dù trả 202: lượt chạy bị chặn trần `insight_max_per_run` nên
    thời gian có biên trên, và chạy nền bằng `create_task` sẽ mất job khi
    container restart mà không ai biết. Đổi lại portal phải chờ — chấp nhận
    được cho một nút bấm tay.

    Trả đủ số liệu chứ không chỉ `created` — xem docstring `AnalyzeResponse`.
    """
    result = await service.run(procedure_id=payload.procedure_id)
    return AnalyzeResponse(
        analyzed=result["analyzed"],
        eligible=result["eligible"],
        created=result["created"],
        failures=result["failures"],
        auto_retired=result["auto_retired"],
    )


# ⚠️ PHẢI đứng TRƯỚC `/{insight_id}`: FastAPI khớp route theo thứ tự khai báo,
# đặt sau thì "effectiveness" bị nuốt làm giá trị `insight_id` và trả 422.
@router.get("/effectiveness", response_model=dict[str, InsightEffectiveness])
async def insight_effectiveness(
    service: InsightServiceDep,
) -> dict[str, InsightEffectiveness]:
    """Hiệu quả thật của mọi gợi ý đang phát sóng, khoá là id gợi ý (spec §5).

    Một lời gọi cho cả bảng thay vì mỗi dòng một lời gọi — xem
    `InsightService.effectiveness`.
    """
    return {
        insight_id: InsightEffectiveness(
            shown=EffectArm(
                sessions=e.shown.sessions,
                error_rate=e.shown.error_rate,
                abandon_rate=e.shown.abandon_rate,
            ),
            held=EffectArm(
                sessions=e.held.sessions,
                error_rate=e.held.error_rate,
                abandon_rate=e.held.abandon_rate,
            ),
            enough_sample=e.enough_sample,
            error_delta=e.error_delta,
            abandon_delta=e.abandon_delta,
            p_value=e.p_value,
            significant=e.significant,
            held_sessions_needed=effectiveness.sessions_needed(e),
        )
        for insight_id, e in (await service.effectiveness()).items()
    }


@router.get("/{insight_id}", response_model=InsightAdminRead)
async def get_insight(insight_id: uuid.UUID, service: InsightServiceDep) -> InsightAdminRead:
    return InsightAdminRead.model_validate(await service.get(insight_id))


@router.post("/{insight_id}/approve", response_model=InsightAdminRead)
async def approve_insight(
    insight_id: uuid.UUID,
    payload: ApproveRequest,
    service: InsightServiceDep,
    reviewer: ReviewerDep,
) -> InsightAdminRead:
    # model_copy(update=...) chứ không sửa payload tại chỗ: giá trị client gửi lên
    # bị thay hẳn, không có đường nào lọt xuống service.
    payload = payload.model_copy(update={"reviewed_by": reviewer})
    return InsightAdminRead.model_validate(await service.approve(insight_id, payload))


@router.post("/{insight_id}/reject", response_model=InsightAdminRead)
async def reject_insight(
    insight_id: uuid.UUID,
    payload: RejectRequest,
    service: InsightServiceDep,
    reviewer: ReviewerDep,
) -> InsightAdminRead:
    payload = payload.model_copy(update={"reviewed_by": reviewer})
    return InsightAdminRead.model_validate(await service.reject(insight_id, payload))


@router.post("/{insight_id}/retire", response_model=InsightAdminRead)
async def retire_insight(
    insight_id: uuid.UUID,
    payload: RetireRequest,
    service: InsightServiceDep,
    reviewer: ReviewerDep,
) -> InsightAdminRead:
    return InsightAdminRead.model_validate(
        await service.retire(insight_id, reviewer, payload.review_note)
    )


@router.post("/approve-batch")
async def approve_batch(
    payload: ApproveBatchRequest,
    service: InsightServiceDep,
    reviewer: ReviewerDep,
) -> dict[str, int]:
    return await service.approve_many(payload.ids, reviewer)
