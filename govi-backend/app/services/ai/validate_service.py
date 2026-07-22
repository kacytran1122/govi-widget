"""AI soát hồ sơ — OCR đọc giấy tờ + soát ngữ nghĩa trên dữ liệu form.

Cả hai tầng chạy trên FPT AI Marketplace, khác nhau ở model: OCR dùng VLM đọc
ảnh, soát ngữ nghĩa dùng LLM suy luận có gọi công cụ.

Luồng:
1. Có file đính kèm → OCR AI đọc ảnh, đối chiếu với values, trả issues + recommend.
2. Có FPT_MARKETPLACE_API_KEY → bổ sung soát ngữ nghĩa trên dữ liệu form.
3. Gộp, dedupe, trả ValidateResponse cho extension.
"""

from __future__ import annotations

import logging
import time

from fastapi import UploadFile

from app.core.config import settings
from app.core.exceptions import ServiceUnavailableError
from app.schemas.common import Issue, ValidateResponse
from app.services.ai.client import call_tool
from app.services.ai.cross_check import build_extracted_verdict, sanitize_extracted
from app.services.ai.ocr_service import ReceivedFile, read_submission_files
from app.services.ai.ocr_validate_service import ocr_ai_validate
from app.services.ai.prompts import VALIDATE_SYSTEM, build_validate_prompt

logger = logging.getLogger("govi.validate")

# Taxonomy mã lỗi ổn định — PHẢI khớp `docs/error-codes.md` (nguồn sự thật) và
# tầng thuần ở `apps/extension/validate.js`.
# Ép model chọn trong danh sách đóng thay vì tự nghĩ mã: mã tự chế thì mỗi lần gọi
# một kiểu, dashboard đếm ra hàng trăm nhóm cỡ 1 và không so sánh được gì.
_ISSUE_CODES = [
    "required_missing",
    "cccd_length",
    "cccd_format",
    "date_format",
    "date_future",
    "phone_format",
    "email_format",
    "number_format",
    "number_negative",
    "pattern_mismatch",
    "too_long",
    "doc_required",
    "cross_doc_mismatch",  # dữ liệu giữa các giấy tờ/ô không khớp — chỉ tầng AI thấy
    "doc_quality",  # lỗi nội tại của chính giấy tờ (mờ, thiếu chữ ký, sai mẫu)
    "llm_flag",  # AI nêu nhưng không map được về mã nào ở trên
]

_REPORT_ISSUES_TOOL = {
    "name": "report_issues",
    "description": "Báo cáo danh sách vấn đề tìm thấy trong hồ sơ.",
    "parameters": {
        "type": "object",
        "properties": {
            "issues": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "fieldId": {
                            "type": ["string", "null"],
                            "description": "Khoá field liên quan, null nếu là lỗi cấp hồ sơ.",
                        },
                        "severity": {"type": "string", "enum": ["error", "warning", "info"]},
                        "code": {
                            "type": "string",
                            "enum": _ISSUE_CODES,
                            "description": (
                                "Mã lỗi ổn định. Chọn mã khớp bản chất vấn đề; "
                                "KHÔNG map được về mã nào thì dùng 'llm_flag'."
                            ),
                        },
                        "message": {"type": "string", "description": "Vấn đề, ngắn gọn."},
                        "fix": {"type": "string", "description": "Cách sửa cụ thể."},
                        "citation": {
                            "type": "object",
                            "properties": {
                                "text": {"type": "string"},
                                "url": {"type": "string"},
                            },
                            "required": ["text"],
                        },
                    },
                    "required": ["severity", "message", "fix"],
                },
            }
        },
        "required": ["issues"],
    },
}


def _dedupe(issues: list[Issue]) -> list[Issue]:
    seen: set[str] = set()
    out: list[Issue] = []
    rank = {"error": 0, "warning": 1, "info": 2}
    for issue in sorted(issues, key=lambda i: rank.get(i.severity, 9)):
        key = f"{issue.field_id or '_'}|{issue.severity}|{issue.message}"
        if key in seen:
            continue
        seen.add(key)
        out.append(issue)
    return out


async def _semantic_validate(
    procedure_id: str,
    values: dict[str, str],
    received: list[ReceivedFile],
) -> list[Issue]:
    """Soát ngữ nghĩa bằng LLM — thứ luật tất định ở FE không bắt được."""
    result = await call_tool(
        system=VALIDATE_SYSTEM,
        user=build_validate_prompt(procedure_id, values, received),
        tool=_REPORT_ISSUES_TOOL,
    )
    return [Issue.model_validate(item) for item in result.get("issues", [])]


async def ai_validate(
    procedure_id: str,
    values: dict[str, str],
    files: dict[str, UploadFile] | None = None,
) -> ValidateResponse:
    started = time.perf_counter()
    received = await read_submission_files(files or {})
    logger.info(
        "ai_validate | procedure=%s | form_fields=%d | uploads=%d",
        procedure_id,
        len(values),
        len(received),
    )
    for doc in received:
        logger.debug(
            "upload | field=%s | name=%s | size=%d | type=%s",
            doc.field_id,
            doc.name,
            doc.size,
            doc.content_type,
        )

    issues: list[Issue] = []
    recommend: str | None = None
    ocr_files = 0
    extracted_merged: dict[str, str] = {}
    extracted_sources_merged: dict[str, str] = {}
    extracted_verdict_merged: dict[str, str] = {}
    document_ok_merged: dict[str, bool] = {}

    if not received:
        issues.append(
            Issue(
                field_id=None,
                severity="warning",
                message="Chưa có file giấy tờ — AI chưa OCR được.",
                fix="Tải ảnh/PDF giấy tờ (CT01, đơn...) rồi bấm «Kiểm tra bằng AI» lại.",
            )
        )

    # --- Tầng OCR (FPT VLM) khi có file ---
    if received:
        logger.info("OCR AI: xử lý %d file", len(received))
        ocr_started = time.perf_counter()
        try:
            ocr_issues, ocr_recommend, extracted_by_file, sources_by_file, document_ok_by_file = (
                await ocr_ai_validate(procedure_id, values, received)
            )
            issues.extend(ocr_issues)
            recommend = ocr_recommend
            for fields in extracted_by_file.values():
                extracted_merged.update(fields)
            for sources in sources_by_file.values():
                extracted_sources_merged.update(sources)
            document_ok_merged.update(document_ok_by_file)
            ocr_files = sum(1 for doc in received if doc.field_id in extracted_by_file)
            logger.info(
                "OCR AI xong | issues=%d | extracted_fields=%d | ocr_files=%d | %.0fms",
                len(ocr_issues),
                len(extracted_merged),
                ocr_files,
                (time.perf_counter() - ocr_started) * 1000,
            )
        except ServiceUnavailableError:
            logger.warning("OCR AI tắt — thiếu FPT_MARKETPLACE_API_KEY")
            issues.append(
                Issue(
                    field_id=None,
                    severity="info",
                    message="Chưa bật OCR AI — chỉ soát được trên form, chưa đọc giấy tờ.",
                    fix="Cấu hình FPT_MARKETPLACE_API_KEY trên backend để Govi đọc PDF/Word giấy tờ.",
                )
            )
        except Exception as exc:
            logger.exception("OCR AI lỗi: %s", exc)
            issues.append(
                Issue(
                    field_id=None,
                    severity="warning",
                    message="OCR AI gặp sự cố khi đọc giấy tờ.",
                    fix="Thử lại sau vài phút hoặc tải ảnh rõ hơn.",
                )
            )

    # --- Tầng soát ngữ nghĩa (LLM suy luận) ---
    if settings.fpt_enabled:
        logger.info("Soát ngữ nghĩa: bắt đầu (model %s)", settings.fpt_reasoning_model)
        semantic_started = time.perf_counter()
        try:
            semantic_issues = await _semantic_validate(procedure_id, values, received)
            issues.extend(semantic_issues)
            logger.info(
                "Soát ngữ nghĩa xong | issues=%d | %.0fms",
                len(semantic_issues),
                (time.perf_counter() - semantic_started) * 1000,
            )
        except Exception as exc:
            # Tầng này hỏng thì vẫn trả kết quả OCR + tầng thuần ở FE. Soát
            # thiếu còn hơn chặn người dân nộp hồ sơ vì lỗi hạ tầng của mình.
            logger.warning("Soát ngữ nghĩa lỗi: %s", exc, exc_info=True)
    elif not received:
        logger.error("Không có AI nào bật — thiếu FPT_MARKETPLACE_API_KEY")
        raise ServiceUnavailableError(
            "Chưa cấu hình AI — cần FPT_MARKETPLACE_API_KEY trên backend."
        )

    issues = _dedupe(issues)
    extracted_merged = sanitize_extracted(extracted_merged)
    extracted_verdict_merged = build_extracted_verdict(
        values, extracted_merged, extracted_sources_merged
    )
    ready = not any(i.severity == "error" for i in issues)
    logger.info(
        "ai_validate xong | ready=%s | total_issues=%d (errors=%d warnings=%d) | %.0fms",
        ready,
        len(issues),
        sum(1 for i in issues if i.severity == "error"),
        sum(1 for i in issues if i.severity == "warning"),
        (time.perf_counter() - started) * 1000,
    )
    return ValidateResponse(
        issues=issues,
        ready=ready,
        recommend=recommend,
        ocr_files=ocr_files,
        extracted=extracted_merged,
        extracted_sources=extracted_sources_merged,
        extracted_verdict=extracted_verdict_merged,
        document_ok=document_ok_merged,
    )
