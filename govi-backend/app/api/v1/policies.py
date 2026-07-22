"""Soạn / duyệt / xuất bản chính sách — portal gọi các endpoint này.

Router KHÔNG chứa logic: mọi chốt chặn nằm ở `PolicyAdminService` để đường đẩy
mai sau dùng lại được cùng một bộ ràng buộc.

ĐÃ CÓ AUTH: cả nhóm route nằm sau `require_admin` khai ngay ở dòng `APIRouter(...)`
bên dưới — token Keycloak hợp lệ + có role `admin` mới vào được. Đặt ở router chứ
không ở từng hàm là cố ý: thêm route mới sau này tự động được bảo vệ, không có
đường quên.
"""

from fastapi import APIRouter, Depends, Query, status

from app.api.deps import PolicyAdminServiceDep, require_admin
from app.schemas.common import Page
from app.schemas.policy import (
    DryRunRequest,
    DryRunResponse,
    PolicyCreate,
    PolicyDraft,
    PolicyExtractRequest,
    PolicyListItem,
    PolicyRead,
    PolicyUpdate,
    PublishRequest,
    RetractRequest,
)
from app.services.ai.policy_extract_service import extract_policy

router = APIRouter(
    prefix="/policies",
    tags=["policies"],
    dependencies=[Depends(require_admin)],
)


@router.get("", response_model=Page)
async def list_policies(
    service: PolicyAdminServiceDep,
    status_filter: str | None = Query(default=None, alias="status"),
    offset: int = 0,
    limit: int = Query(default=50, le=200),
) -> Page:
    """Danh sách cho portal — trả `PolicyListItem`, bản nhẹ không có `predicate`
    lẫn `source_text` (xem schema). Chi tiết đầy đủ ở `GET /policies/{slug}`."""
    items, total = await service.list(status=status_filter, offset=offset, limit=limit)
    return Page(
        items=[PolicyListItem.model_validate(p) for p in items],
        total=total,
        offset=offset,
        limit=limit,
    )


@router.post("", response_model=PolicyRead, status_code=status.HTTP_201_CREATED)
async def create_policy(payload: PolicyCreate, service: PolicyAdminServiceDep) -> PolicyRead:
    return PolicyRead.model_validate(await service.create(payload))


@router.post("/extract", response_model=PolicyDraft)
async def extract_from_document(payload: PolicyExtractRequest) -> PolicyDraft:
    """Dán văn bản -> Claude trích thành thẻ NHÁP để cán bộ đối chiếu và sửa.

    KHÔNG lưu gì. Bản nháp chỉ được ghi xuống khi cán bộ bấm tạo — AI không bao
    giờ tự công bố diễn giải pháp luật.

    Khai TRƯỚC `/{slug}` để "extract" không bị bắt nhầm thành một mã chính sách.
    """
    return await extract_policy(payload.text, source_url=payload.source_url)


@router.get("/{slug}", response_model=PolicyRead)
async def get_policy(slug: str, service: PolicyAdminServiceDep) -> PolicyRead:
    return PolicyRead.model_validate(await service.get(slug))


@router.patch("/{slug}", response_model=PolicyRead)
async def update_policy(
    slug: str, payload: PolicyUpdate, service: PolicyAdminServiceDep
) -> PolicyRead:
    return PolicyRead.model_validate(await service.update(slug, payload))


@router.post("/{slug}/publish", response_model=PolicyRead)
async def publish_policy(
    slug: str, payload: PublishRequest, service: PolicyAdminServiceDep
) -> PolicyRead:
    return PolicyRead.model_validate(await service.publish(slug, payload))


@router.post("/{slug}/retract", response_model=PolicyRead)
async def retract_policy(
    slug: str, payload: RetractRequest, service: PolicyAdminServiceDep
) -> PolicyRead:
    return PolicyRead.model_validate(await service.retract(slug, payload.reason))


@router.post("/{slug}/dry-run", response_model=DryRunResponse)
async def dry_run_policy(
    slug: str, payload: DryRunRequest, service: PolicyAdminServiceDep
) -> DryRunResponse:
    return await service.dry_run(slug, as_of=payload.as_of)
