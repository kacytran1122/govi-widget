"""Người dân nộp hồ sơ từ extension.

VÌ SAO KHÔNG NẰM TRONG `/submissions`: cả nhóm router đó đứng sau `require_admin`
vì nó là đường của portal quản trị. Còn đây là đường của NGƯỜI DÂN trên Cổng Dịch
vụ công — họ không có tài khoản Govi. Cùng lý do `/ai/validate`, `/radar/signals`
và `/insights` để mở.

Nhét route mở vào nhóm admin (hay ngược lại) là kiểu nhầm khiến về sau không ai
nhìn `APIRouter(...)` mà biết được route nào đang được bảo vệ. Hai nhóm, hai file.

Body dùng ĐÚNG khuôn multipart của `/ai/validate`: part `payload` là JSON, mỗi
giấy tờ là một part đặt tên theo `fieldId`. Extension đã biết đóng gói kiểu này
rồi (background.js), không phải học thêm định dạng thứ hai.
"""

import logging

from fastapi import APIRouter, Request
from fastapi.responses import Response

from app.api.deps import SessionDep
from app.api.v1.ai import parse_validate_request
from app.schemas.submission import SubmissionReceipt
from app.services.submission_intake_service import SubmissionIntakeService

router = APIRouter(prefix="/intake", tags=["intake"])
logger = logging.getLogger("govi.api")


@router.options("/submissions")
async def submit_preflight() -> Response:
    return Response(status_code=204)


@router.post("/submissions", response_model=SubmissionReceipt, status_code=201)
async def submit(request: Request, session: SessionDep) -> SubmissionReceipt:
    payload, files = await parse_validate_request(request)
    service = SubmissionIntakeService(session)
    submission, result = await service.submit(
        procedure_id=payload.procedure_id,
        values=payload.values,
        citizen_name=payload.values.get("ho_ten") or payload.values.get("hoTen"),
        files=files,
    )
    return SubmissionReceipt(
        id=submission.id,
        status=submission.status,
        issues=result.issues if result else [],
        ready=result.ready if result else False,
        recommend=result.recommend if result else None,
        ai_scanned=result is not None,
    )
