"""Endpoint tầng AI. `/ai/validate` trả về đúng shape ValidateResponse mà
extension đang chờ (issues[] + ready) — cắm thẳng URL này vào VALIDATE_URL của
content.js là chạy.

Nhận hai kiểu body:
- application/json: { procedureId, values, answers } (không có file)
- multipart/form-data: field `payload` (JSON trên) + part file theo fieldId
  (file_ct01, file_cho_o, ...) để backend OCR.
"""

import json
import logging

from fastapi import APIRouter, HTTPException, Request, UploadFile
from fastapi.responses import Response
from starlette.datastructures import UploadFile as StarletteUploadFile

from app.api.deps import SessionDep  # noqa: F401  (sẵn khi cần lưu kết quả)
from app.schemas.common import CamelModel, ValidateResponse
from app.services.ai.validate_service import ai_validate

router = APIRouter(prefix="/ai", tags=["ai"])
logger = logging.getLogger("govi.api")


class ValidateRequest(CamelModel):
    procedure_id: str
    # khoá = fieldId khớp forms.js; giá trị là chuỗi người dân điền
    values: dict[str, str] = {}
    answers: dict[str, str] = {}


async def parse_validate_request(
    request: Request,
) -> tuple[ValidateRequest, dict[str, UploadFile]]:
    """Tách payload + file khỏi body. CÔNG KHAI vì `/intake/submissions` dùng lại
    đúng định dạng này — extension chỉ biết đóng gói một kiểu."""
    content_type = request.headers.get("content-type", "")

    if "multipart/form-data" in content_type:
        try:
            form = await request.form()
        except AssertionError as exc:
            raise HTTPException(
                status_code=500,
                detail="Thiếu python-multipart trên server — không đọc được file upload.",
            ) from exc
        raw = form.get("payload")
        if not raw:
            raise HTTPException(status_code=400, detail="Thiếu field payload.")
        try:
            payload = ValidateRequest.model_validate(json.loads(str(raw)))
        except (json.JSONDecodeError, ValueError) as exc:
            raise HTTPException(status_code=400, detail="payload không hợp lệ.") from exc

        files: dict[str, UploadFile] = {}
        for key in form:
            if key == "payload":
                continue
            val = form[key]
            if isinstance(val, StarletteUploadFile) and val.filename:
                files[str(key)] = val
        logger.info(
            "parse multipart | procedure=%s | values=%d | files=%s",
            payload.procedure_id,
            len(payload.values),
            [(k, f.filename, f.content_type) for k, f in files.items()],
        )
        return payload, files

    try:
        body = await request.json()
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=400, detail="JSON không hợp lệ.") from exc
    payload = ValidateRequest.model_validate(body)
    logger.info(
        "parse json | procedure=%s | values=%d | files=0",
        payload.procedure_id,
        len(payload.values),
    )
    return payload, {}


@router.options("/validate")
async def validate_preflight() -> Response:
    return Response(status_code=204)


@router.post("/validate", response_model=ValidateResponse)
async def validate(request: Request) -> ValidateResponse:
    payload, files = await parse_validate_request(request)
    logger.info("validate bắt đầu | procedure=%s", payload.procedure_id)
    result = await ai_validate(payload.procedure_id, payload.values, files)
    logger.info(
        "validate xong | procedure=%s | ready=%s | issues=%d | recommend=%s",
        payload.procedure_id,
        result.ready,
        len(result.issues),
        "có" if result.recommend else "không",
    )
    return result
