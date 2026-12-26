"""CRUD hồ sơ — mẫu đầy đủ. Copy file này cho tài nguyên mới rồi đổi tên.

ĐÃ CÓ AUTH: cả nhóm nằm sau `require_admin` khai ngay ở dòng `APIRouter(...)`.
Hồ sơ chứa dữ liệu công dân đã khai, nên đây phải là đường đóng — chỉ portal
quản trị gọi tới (extension KHÔNG bao giờ gọi `/submissions`). Đặt chốt ở router
chứ không ở từng hàm là cố ý: thêm route mới sau này tự động được bảo vệ.
"""

import uuid
from urllib.parse import quote

from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import Response

from app.api.deps import AdminUserDep, SessionDep, SubmissionServiceDep, require_admin
from app.core.exceptions import NotFoundError
from app.schemas.common import Page
from app.schemas.submission import (
    SubmissionCreate,
    SubmissionDocumentRead,
    SubmissionListItem,
    SubmissionRead,
    SubmissionReview,
    SubmissionUpdate,
)
from app.services.submission_intake_service import SubmissionIntakeService

router = APIRouter(
    prefix="/submissions",
    tags=["submissions"],
    dependencies=[Depends(require_admin)],
)


@router.get("", response_model=Page)
async def list_submissions(
    service: SubmissionServiceDep,
    offset: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
) -> Page:
    """Danh sách hồ sơ. Trả `SubmissionListItem` — KHÔNG kèm `values` (xem schema)."""
    items, total = await service.list(offset=offset, limit=limit)
    return Page(
        items=[SubmissionListItem.from_model(i) for i in items],
        total=total,
        offset=offset,
        limit=limit,
    )


@router.post("", response_model=SubmissionRead, status_code=status.HTTP_201_CREATED)
async def create_submission(
    payload: SubmissionCreate,
    service: SubmissionServiceDep,
) -> SubmissionRead:
    obj = await service.create(payload)
    return SubmissionRead.model_validate(obj)


@router.get("/{submission_id}", response_model=SubmissionRead)
async def get_submission(
    submission_id: uuid.UUID,
    service: SubmissionServiceDep,
) -> SubmissionRead:
    obj, docs = await service.get_detail(submission_id)
    read = SubmissionRead.model_validate(obj)
    read.documents = [SubmissionDocumentRead.model_validate(d) for d in docs]
    return read


@router.get("/{submission_id}/documents/{document_id}")
async def get_submission_document(
    submission_id: uuid.UUID,
    document_id: uuid.UUID,
    session: SessionDep,
) -> Response:
    """Phục vụ một giấy tờ đính kèm.

    Backend tự trả bytes thay vì cấp signed URL của GCS: signed URL sống độc lập
    với phiên đăng nhập, ai cầm link cũng mở được. Đi qua đây thì mỗi lần xem đều
    phải qua `require_admin` của router, và có chỗ để ghi dấu vết ai đã xem.

    `Content-Disposition: inline` + `X-Content-Type-Options: nosniff` — cho xem
    ngay trên trình duyệt nhưng không cho trình duyệt tự đoán lại kiểu file
    (đoán nhầm một file ảnh thành HTML là mở đường cho XSS trên chính domain API).
    """
    service = SubmissionIntakeService(session)
    try:
        doc, data = await service.document(submission_id, document_id)
    except FileNotFoundError as exc:
        raise NotFoundError(str(exc)) from exc

    return Response(
        content=data,
        media_type=doc.mime,
        headers={
            "Content-Disposition": f'inline; filename="{quote(doc.file_name)}"',
            "X-Content-Type-Options": "nosniff",
            # Giấy tờ công dân: không để proxy hay CDN nào giữ lại bản sao.
            "Cache-Control": "private, no-store",
        },
    )


@router.patch("/{submission_id}", response_model=SubmissionRead)
async def update_submission(
    submission_id: uuid.UUID,
    payload: SubmissionUpdate,
    service: SubmissionServiceDep,
) -> SubmissionRead:
    obj = await service.update(submission_id, payload)
    return SubmissionRead.model_validate(obj)


@router.post("/{submission_id}/review", response_model=SubmissionRead)
async def review_submission(
    submission_id: uuid.UUID,
    payload: SubmissionReview,
    service: SubmissionServiceDep,
    user: AdminUserDep,
) -> SubmissionRead:
    """Duyệt / từ chối hồ sơ.

    Tách khỏi `PATCH` chung là cố ý: đây là hành vi có dấu vết pháp lý, không phải
    một lần sửa cột `status` như mọi lần sửa khác. Tên người duyệt lấy từ
    `user.username` của phiên — body KHÔNG có chỗ nào khai tên.
    """
    obj = await service.review(submission_id, payload, reviewer=user.username)
    return SubmissionRead.model_validate(obj)


@router.delete("/{submission_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_submission(
    submission_id: uuid.UUID,
    service: SubmissionServiceDep,
) -> None:
    await service.delete(submission_id)
