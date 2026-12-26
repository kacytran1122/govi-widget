"""Giải thích trích dẫn văn bản pháp luật — extension bôi chọn Thông tư/NĐ trên trang DVC."""

from fastapi import APIRouter, HTTPException

from app.core.config import settings
from app.schemas.legal import LegalExplainRequest, LegalExplainResponse
from app.services.ai.legal_explain_service import explain_legal_citation, normalize_citation

router = APIRouter(prefix="/ai", tags=["legal"])


@router.post("/legal-explain", response_model=LegalExplainResponse)
async def legal_explain_endpoint(payload: LegalExplainRequest) -> LegalExplainResponse:
    if not settings.fpt_enabled:
        raise HTTPException(
            status_code=503,
            detail="Chưa cấu hình FPT_MARKETPLACE_API_KEY — không gọi được giải thích văn bản.",
        )
    if not normalize_citation(payload.citation):
        raise HTTPException(
            status_code=400,
            detail="Không nhận dạng được trích dẫn (vd: Thông tư/Nghị định/Luật số …/…).",
        )
    return await explain_legal_citation(payload.citation, payload.context)
