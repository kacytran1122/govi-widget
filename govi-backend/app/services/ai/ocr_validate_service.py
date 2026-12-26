"""OCR AI — đọc giấy tờ (PDF/Word/ảnh) bằng FPT Marketplace và đối chiếu form."""

from __future__ import annotations

import json
import logging
import re
import time

from openai import APIStatusError

from app.core.config import settings
from app.schemas.common import Issue
from app.services.ai.document_agent import agent_validate_document, _enrich_from_persons
from app.services.ai.cross_check import sanitize_extracted
from app.services.ai.document_templates import find_template, persons_from_template_extract
from app.services.ai.role_cross_check import llm_role_cross_check, verify_role_assignment
from app.services.ai.document_loader import DocumentContent, is_supported_document, load_document
from app.services.ai.fpt_client import fpt_chat_completion
from app.services.ai.ocr_errors import issue_for_ocr_failure
from app.services.ai.ocr_service import ReceivedFile
from app.services.ai.prompts import OCR_CROSSCHECK_SYSTEM, build_ocr_crosscheck_prompt
from app.services.ai.vlm_params import vlm_completion_kwargs

logger = logging.getLogger("govi.ocr")


def _parse_json_response(text: str) -> dict:
    raw = (text or "").strip()
    if not raw:
        raise ValueError("AI không trả nội dung — thử lại.")

    fenced = re.search(r"```(?:json)?\s*([\s\S]*?)```", raw)
    if fenced:
        raw = fenced.group(1).strip()

    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        # Model đôi khi bọc thêm chữ — thử lấy object JSON đầu tiên.
        start = raw.find("{")
        end = raw.rfind("}")
        if start >= 0 and end > start:
            try:
                return json.loads(raw[start : end + 1])
            except json.JSONDecodeError:
                pass
        raise


# `scope` model trả về đã đủ để suy ra mã lỗi — không bắt model khai thêm trường
# `code` nữa (thêm trường vào một prompt đang chạy tốt là rủi ro không cần thiết).
# Nhờ vậy issue tầng OCR có mã thật thay vì rơi hết vào "llm_flag".
_SCOPE_TO_CODE = {
    "cross_check": "cross_doc_mismatch",  # giấy tờ mâu thuẫn với phần đã khai
    "internal": "doc_quality",  # lỗi nội tại của chính giấy tờ
}


def _issues_from_raw(items: list | None, file_field_id: str) -> list[Issue]:
    out: list[Issue] = []
    for item in items or []:
        if not isinstance(item, dict):
            continue
        scope = item.get("scope")
        clean = {k: v for k, v in item.items() if k != "scope"}
        clean.setdefault("code", _SCOPE_TO_CODE.get(item.get("scope"), "llm_flag"))
        try:
            issue = Issue.model_validate(clean)
        except Exception:
            continue
        if scope == "cross_check" and issue.severity == "warning":
            issue = issue.model_copy(update={"severity": "error"})
        if issue.field_id is None and file_field_id:
            issue = issue.model_copy(update={"field_id": file_field_id})
        out.append(issue)
    return out


def _split_pass1_issues(
    items: list | None,
    file_field_id: str,
) -> tuple[list[Issue], list[Issue]]:
    """Tách issue nội bộ giấy tờ vs đối chiếu form — nội bộ luôn giữ."""
    internal: list[Issue] = []
    cross: list[Issue] = []
    for item in items or []:
        if not isinstance(item, dict):
            continue
        scope = str(item.get("scope") or "").strip().lower()
        fid = item.get("fieldId") or item.get("field_id")
        if scope == "internal" or (
            isinstance(fid, str) and fid.startswith("file_")
        ):
            internal.extend(_issues_from_raw([item], file_field_id))
        else:
            cross.extend(_issues_from_raw([item], file_field_id))
    return internal, cross


def _promote_pass1_document_issues(
    items: list | None,
    file_field_id: str,
) -> list[Issue]:
    """Giữ issue nội bộ từ pass 1 (chữ ký, ngày ký…) kể cả khi thiếu scope."""
    keywords = re.compile(
        r"chữ ký|chua ky|ngày ký|ngay ky|mục ii|mục iii|mục iv|người kê khai|"
        r"thieu ky|thiếu ký|con trống|ô trống|chưa ký|chưa ghi ngày",
        re.I,
    )
    out: list[Issue] = []
    for item in items or []:
        if not isinstance(item, dict):
            continue
        msg = str(item.get("message") or "")
        if not keywords.search(msg):
            continue
        scope = str(item.get("scope") or "").strip().lower()
        if scope == "cross_check":
            continue
        out.extend(_issues_from_raw([item], file_field_id))
    return out


def _merge_file_issues(*groups: list[Issue]) -> list[Issue]:
    seen: set[str] = set()
    out: list[Issue] = []
    for group in groups:
        for issue in group:
            key = f"{issue.field_id}|{issue.severity}|{issue.message}"
            if key in seen:
                continue
            seen.add(key)
            out.append(issue)
    return out


def _document_ok_for_file(
    explicit_ok: bool | None,
    issues: list[Issue],
) -> bool:
    if explicit_ok is False:
        return False
    if any(i.severity == "error" for i in issues):
        return False
    return True


async def _call_vlm(
    procedure_id: str,
    values: dict[str, str],
    doc: ReceivedFile,
    parts: list[DocumentContent],
) -> dict:
    content: list[dict] = []
    image_parts = sum(1 for p in parts if p.image_b64)
    text_parts = sum(1 for p in parts if p.text)

    logger.info(
        "FPT VLM | file=%s | model=%s | images=%d | text_blocks=%d",
        doc.name,
        settings.fpt_vlm_model,
        image_parts,
        text_parts,
    )

    for part in parts:
        if part.image_b64:
            content.append(
                {
                    "type": "image_url",
                    "image_url": {
                        "url": f"data:image/{part.image_fmt};base64,{part.image_b64}",
                    },
                },
            )
        if part.text:
            content.append(
                {
                    "type": "text",
                    "text": f"[{part.label}]\n{part.text}",
                },
            )

    prompt = build_ocr_crosscheck_prompt(procedure_id, values, doc.field_id, doc.name)
    content.append({"type": "text", "text": prompt})

    started = time.perf_counter()
    response = await fpt_chat_completion(
        model=settings.fpt_vlm_model,
        messages=[
            {"role": "system", "content": OCR_CROSSCHECK_SYSTEM},
            {"role": "user", "content": content},
        ],
        **vlm_completion_kwargs(),
    )
    logger.info("FPT VLM xong | file=%s | %.0fms", doc.name, (time.perf_counter() - started) * 1000)
    return _parse_json_response(response.choices[0].message.content or "{}")


async def _call_text_model(
    procedure_id: str,
    values: dict[str, str],
    doc: ReceivedFile,
    parts: list[DocumentContent],
) -> dict:
    """DOCX / PDF có text layer — dùng LLM text (rẻ hơn, đủ chính xác)."""
    body = "\n\n".join(f"--- {p.label} ---\n{p.text}" for p in parts if p.text)
    logger.info(
        "FPT text | file=%s | model=%s | chars=%d",
        doc.name,
        settings.fpt_text_model,
        len(body),
    )
    prompt = (
        build_ocr_crosscheck_prompt(procedure_id, values, doc.field_id, doc.name)
        + "\n\nNội dung trích xuất từ file giấy tờ:\n"
        + body
    )

    started = time.perf_counter()
    models_to_try = [settings.fpt_text_model]
    if settings.fpt_vlm_model not in models_to_try:
        models_to_try.append(settings.fpt_vlm_model)

    last_exc: Exception | None = None
    for model in models_to_try:
        try:
            response = await fpt_chat_completion(
                model=model,
                messages=[
                    {"role": "system", "content": OCR_CROSSCHECK_SYSTEM},
                    {"role": "user", "content": prompt},
                ],
                **vlm_completion_kwargs(),
            )
            if model != settings.fpt_text_model:
                logger.warning(
                    "FPT text model %s không dùng được — fallback sang %s",
                    settings.fpt_text_model,
                    model,
                )
            logger.info(
                "FPT text xong | file=%s | model=%s | %.0fms",
                doc.name,
                model,
                (time.perf_counter() - started) * 1000,
            )
            return _parse_json_response(response.choices[0].message.content or "{}")
        except APIStatusError as exc:
            last_exc = exc
            if exc.status_code == 404 and model != models_to_try[-1]:
                logger.warning("Model %s không có quyền (404) — thử model khác", model)
                continue
            raise

    if last_exc:
        raise last_exc
    raise RuntimeError("Không gọi được FPT text model")


def _recommend_from_document_issues(issues: list[Issue], doc_name: str) -> str | None:
    if not issues:
        return None
    if any(i.severity == "error" for i in issues):
        return (
            f"{doc_name}: Giấy tờ còn thiếu sót (mục chưa điền, chữ ký hoặc ngày ký) "
            "— xem chi tiết bên trên."
        )
    if any(i.severity == "warning" for i in issues):
        return f"{doc_name}: Nên rà soát lại giấy tờ trước khi nộp."
    return None


async def _ocr_via_template(
    procedure_id: str,
    values: dict[str, str],
    doc: ReceivedFile,
    parts: list[DocumentContent],
    tpl,
) -> tuple[dict, dict[str, str], dict[str, str], list[Issue], list[Issue], dict]:
    """CT01 và template khác: một lần VLM structured — ổn định hơn 3 lần gọi riêng."""
    tpl_extracted, tpl_sources, tpl_internal = await tpl.extract(doc, parts)
    tpl_extracted = sanitize_extracted(tpl_extracted)
    cross_issues = tpl.cross_check(values, tpl_extracted, doc.field_id)
    persons = persons_from_template_extract(tpl.id, tpl_extracted)
    raw = {
        "persons": persons,
        "extracted": tpl_extracted,
        "documentOk": None,
        "issues": [],
        "recommend": _recommend_from_document_issues(tpl_internal, doc.name),
    }
    plan = {"documentType": tpl.id.upper()}
    logger.info(
        "template-only OCR | %s | id=%s | extracted=%d | internal=%d",
        doc.name,
        tpl.id,
        len(tpl_extracted),
        len(tpl_internal),
    )
    return raw, tpl_extracted, tpl_sources, cross_issues, tpl_internal, plan


async def _analyze_one_file(
    procedure_id: str,
    values: dict[str, str],
    doc: ReceivedFile,
    parts: list[DocumentContent],
) -> dict:
    has_image = any(p.image_b64 for p in parts)
    has_text_only = all(p.text and not p.image_b64 for p in parts if p.image_b64 or p.text)

    if has_image:
        logger.info("route OCR → VLM (có ảnh/scan) | %s", doc.name)
        return await _call_vlm(procedure_id, values, doc, parts)

    if has_text_only:
        logger.info("route OCR → text model (PDF/Word có text) | %s", doc.name)
        return await _call_text_model(procedure_id, values, doc, parts)

    logger.info("route OCR → VLM (fallback) | %s", doc.name)
    return await _call_vlm(procedure_id, values, doc, parts)


async def ocr_ai_validate(
    procedure_id: str,
    values: dict[str, str],
    files: list[ReceivedFile],
) -> tuple[list[Issue], str | None, dict[str, dict], dict[str, dict], dict[str, bool]]:
    if not files:
        return [], None, {}, {}, {}

    all_issues: list[Issue] = []
    recommend_parts: list[str] = []
    extracted_all: dict[str, dict] = {}
    sources_all: dict[str, dict] = {}
    document_ok_all: dict[str, bool] = {}

    for doc in files:
        logger.info("OCR file bắt đầu | field=%s | name=%s | size=%d", doc.field_id, doc.name, doc.size)
        file_started = time.perf_counter()

        if not is_supported_document(doc):
            logger.warning("OCR bỏ qua — định dạng không hỗ trợ | %s", doc.name)
            all_issues.append(
                Issue(
                    field_id=doc.field_id,
                    severity="warning",
                    message=f"File “{doc.name}” không đúng định dạng hỗ trợ.",
                    fix="Tải file PDF, Word (.docx) hoặc ảnh giấy tờ (JPG/PNG).",
                )
            )
            continue

        tpl = find_template(procedure_id, doc)
        tpl_internal: list[Issue] = []
        role_extracted: dict[str, str] = {}
        role_sources: dict[str, str] = {}
        role_issues: list[Issue] = []
        agent_plan: dict = {}
        raw: dict = {}
        persons: list = []

        try:
            load_started = time.perf_counter()
            parts = load_document(doc)
            logger.debug(
                "load_document | field=%s | name=%s | parts=%d | %.0fms",
                doc.field_id,
                doc.name,
                len(parts),
                (time.perf_counter() - load_started) * 1000,
            )

            if tpl:
                raw, role_extracted, role_sources, role_issues, tpl_internal, agent_plan = (
                    await _ocr_via_template(procedure_id, values, doc, parts, tpl)
                )
                persons = raw.get("persons") if isinstance(raw.get("persons"), list) else []
            else:
                raw = await _analyze_one_file(procedure_id, values, doc, parts)
                persons = raw.get("persons") if isinstance(raw.get("persons"), list) else []

                try:
                    role_extracted, role_sources, role_issues, agent_plan = await agent_validate_document(
                        procedure_id, values, doc, parts, persons
                    )
                except Exception as exc:
                    logger.warning("agent lỗi | %s: %s", doc.name, exc)

                role_extracted, role_sources = _enrich_from_persons(role_extracted, role_sources, persons)
                role_extracted = sanitize_extracted(role_extracted)

                if not role_extracted:
                    vlm_extracted = raw.get("extracted") if isinstance(raw.get("extracted"), dict) else {}
                    role_extracted, role_sources, role_issues = await llm_role_cross_check(
                        procedure_id,
                        values,
                        doc.name,
                        persons,
                        vlm_extracted,
                    )
                    role_issues.extend(
                        verify_role_assignment(values, role_extracted, persons, procedure_id),
                    )
                    role_extracted = sanitize_extracted(role_extracted)
                else:
                    role_extracted = sanitize_extracted(role_extracted)
        except Exception as exc:
            logger.warning("OCR lỗi file %s | %s: %s", doc.field_id, doc.name, exc, exc_info=True)
            all_issues.append(issue_for_ocr_failure(doc, exc))
            continue

        extracted_all[doc.field_id] = role_extracted
        sources_all[doc.field_id] = role_sources

        if role_issues:
            logger.info(
                "cross-check | field=%s | lệch=%d | extracted=%d",
                doc.field_id,
                len(role_issues),
                len(role_extracted),
            )
        elif role_extracted:
            logger.info(
                "cross-check | field=%s | khớp | extracted=%d",
                doc.field_id,
                len(role_extracted),
            )

        if agent_plan.get("documentType"):
            logger.info(
                "agent plan | field=%s | type=%s",
                doc.field_id,
                agent_plan.get("documentType"),
            )

        if tpl:
            pass1_internal: list[Issue] = []
            pass1_cross: list[Issue] = []
            pass1_doc: list[Issue] = []
            file_cross: list[Issue] = []
            file_issues = _merge_file_issues(tpl_internal)
        else:
            pass1_internal, pass1_cross = _split_pass1_issues(raw.get("issues"), doc.field_id)
            pass1_doc = _promote_pass1_document_issues(raw.get("issues"), doc.field_id)
            file_cross = pass1_cross
            if role_extracted:
                skip_fields = set(role_extracted.keys())
                file_cross = [
                    i
                    for i in pass1_cross
                    if not (i.field_id in skip_fields and i.severity == "error")
                ]
            file_issues = _merge_file_issues(pass1_internal, pass1_doc, tpl_internal, file_cross)
        all_issues.extend(role_issues)
        all_issues.extend(file_issues)

        doc_ok_flag = raw.get("documentOk") if isinstance(raw.get("documentOk"), bool) else None
        file_doc_issues = pass1_internal + tpl_internal + [
            i for i in file_issues if i.field_id == doc.field_id or i.field_id is None
        ]
        document_ok_all[doc.field_id] = _document_ok_for_file(doc_ok_flag, file_doc_issues)
        if isinstance(persons, list) and persons:
            logger.info(
                "OCR persons | field=%s | %s",
                doc.field_id,
                "; ".join(
                    f"{p.get('role', '?')}:{p.get('label', p.get('ho_ten', '?'))}"
                    for p in persons
                    if isinstance(p, dict)
                )[:500],
            )
        logger.info(
            "OCR file xong | field=%s | issues=%d | documentOk=%s | %.0fms",
            doc.field_id,
            len(file_issues),
            raw.get("documentOk"),
            (time.perf_counter() - file_started) * 1000,
        )

        rec = raw.get("recommend")
        doc_ok = raw.get("documentOk")
        if doc_ok is False and not rec:
            rec = "Giấy tờ còn thiếu sót hoặc chưa hợp lý — xem chi tiết từng mục bên trên."
        if rec and str(rec).strip():
            recommend_parts.append(f"{doc.name}: {str(rec).strip()}")

    recommend: str | None = None
    if recommend_parts:
        recommend = "\n\n".join(recommend_parts)
    elif any(i.severity in ("error", "warning") for i in all_issues):
        recommend = (
            "Rà soát lại giấy tờ (điền đủ mục, ký đúng, không mâu thuẫn nội bộ) "
            "và đối chiếu với form trước khi nộp."
        )

    return all_issues, recommend, extracted_all, sources_all, document_ok_all
