"""Dashboard Form Health — đường QUẢN TRỊ, portal gọi.

Trước đây portal tự nối thẳng vào Postgres bằng Drizzle để tính mấy con số này.
Chuyển về backend là để chỉ còn MỘT chỗ biết cách đọc bảng `field_events`: hình
dạng trả về là hợp đồng, còn SQL bên dưới muốn đổi thế nào (thêm index, đổi sang
materialized view) cũng không ai bên ngoài phải biết.

ĐÃ CÓ AUTH: cả nhóm nằm sau `require_admin` khai ngay ở dòng `APIRouter(...)` —
đặt ở router chứ không ở từng hàm là cố ý, thêm route mới sau này tự động được
bảo vệ. Đây là số liệu vận hành nội bộ, không phải đường của extension.

Router KHÔNG chứa logic: chỉ nhận tham số, gọi service, trả về.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.api.deps import FormHealthServiceDep, require_admin
from app.schemas.form_health import (
    DailyPoint,
    ErrorBreakdown,
    EventMix,
    FieldDetail,
    FieldErrorMatrix,
    FieldFriction,
    FunnelStep,
    OverviewStats,
    ProcedureHealth,
    RangeKey,
)

router = APIRouter(
    prefix="/admin/form-health",
    tags=["form-health"],
    dependencies=[Depends(require_admin)],
)

# Khoảng thời gian là ENUM đóng chứ không phải số ngày tuỳ ý: giữ số lượng truy
# vấn khác nhau ở mức đếm được (dễ đặt index, dễ cache sau này). Tên tham số trên
# dây là `range` — `range` là builtin của Python nên biến đặt tên `range_key`.
RangeDep = Annotated[
    RangeKey,
    Query(alias="range", description="Khoảng phân tích: 7d | 30d | 90d"),
]


@router.get("/overview", response_model=OverviewStats)
async def overview(
    service: FormHealthServiceDep,
    range_key: RangeDep = RangeKey.D30,
) -> OverviewStats:
    """4 ô số liệu đầu trang, kèm biến động so với kỳ liền TRƯỚC cùng độ dài."""
    return await service.overview(range_key)


@router.get("/field-friction", response_model=list[FieldFriction])
async def field_friction(
    service: FormHealthServiceDep,
    range_key: RangeDep = RangeKey.D30,
    limit: Annotated[int, Query(ge=1, le=50)] = 8,
) -> list[FieldFriction]:
    """Ô nhập gây rối nhất — xếp theo số lỗi rồi tới số lần bỏ cuộc."""
    return await service.field_friction(range_key, limit)


@router.get("/procedure-health", response_model=list[ProcedureHealth])
async def procedure_health(
    service: FormHealthServiceDep,
    range_key: RangeDep = RangeKey.D30,
    limit: Annotated[int, Query(ge=1, le=50)] = 8,
) -> list[ProcedureHealth]:
    """Xếp hạng thủ tục theo Friction Score (tính ở service)."""
    return await service.procedure_health(range_key, limit)


@router.get("/error-breakdown", response_model=list[ErrorBreakdown])
async def error_breakdown(
    service: FormHealthServiceDep,
    range_key: RangeDep = RangeKey.D30,
    limit: Annotated[int, Query(ge=1, le=50)] = 6,
) -> list[ErrorBreakdown]:
    """Lỗi phổ biến toàn hệ thống — để biết nên sửa luật/nhãn nào trước."""
    return await service.error_breakdown(range_key, limit)


@router.get("/daily-series", response_model=list[DailyPoint])
async def daily_series(
    service: FormHealthServiceDep,
    range_key: RangeDep = RangeKey.D30,
) -> list[DailyPoint]:
    """Diễn biến theo ngày. Ngày trống vẫn có mặt với giá trị 0."""
    return await service.daily_series(range_key)


@router.get("/funnel", response_model=list[FunnelStep])
async def funnel(
    service: FormHealthServiceDep,
    range_key: RangeDep = RangeKey.D30,
) -> list[FunnelStep]:
    """Phễu 3 bậc, đếm theo PHIÊN (distinct session), không theo sự kiện."""
    return await service.funnel(range_key)


@router.get("/event-mix", response_model=list[EventMix])
async def event_mix(
    service: FormHealthServiceDep,
    range_key: RangeDep = RangeKey.D30,
) -> list[EventMix]:
    """Cơ cấu theo loại sự kiện. Giữ tối đa 6 lát, phần đuôi gộp vào "khac"."""
    return await service.event_mix(range_key)


@router.get("/field-error-matrix", response_model=FieldErrorMatrix)
async def field_error_matrix(
    service: FormHealthServiceDep,
    range_key: RangeDep = RangeKey.D30,
) -> FieldErrorMatrix:
    """Lưới ô-nhập × mã-lỗi, cắt còn 8 ô nhập × 5 mã lỗi nổi bật nhất."""
    return await service.field_error_matrix(range_key)


@router.get("/field-detail", response_model=FieldDetail)
async def field_detail(
    service: FormHealthServiceDep,
    procedure_id: Annotated[str, Query()],
    field_id: Annotated[str, Query()],
    range_key: RangeDep = RangeKey.D30,
) -> FieldDetail:
    """Toàn bộ số liệu của MỘT ô nhập — nội dung drawer.

    `procedure_id` / `field_id` đi bằng QUERY PARAM chứ không phải path segment:
    mã thủ tục có dấu chấm ("1.004194") và mã ô nhập là chuỗi tuỳ ý, nhét vào
    đường dẫn là rước hàng loạt chuyện mã hoá URL không đáng có.
    """
    return await service.field_detail(procedure_id, field_id, range_key)
