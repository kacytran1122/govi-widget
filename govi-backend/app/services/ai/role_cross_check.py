"""Đối chiếu form theo VAI TRÒ người trên giấy tờ — LLM suy luận + map từ persons."""

from __future__ import annotations

import json
import logging
import re
from typing import Any

from app.core.config import settings
from app.schemas.common import Issue
from app.services.ai.cross_check import cross_check_extracted, normalize_extracted_keys
from app.services.ai.fpt_client import get_fpt_client
from app.services.ai.prompts import FIELD_LABELS, FORM_FIELD_ROLES

logger = logging.getLogger("govi.role_check")

# fieldId → (role trên giấy tờ, thuộc tính trong persons)
PROCEDURE_FIELD_PERSON: dict[str, dict[str, tuple[str, str]]] = {
    "1.004194": {
        "ho_ten": ("nguoi_dang_ky", "ho_ten"),
        "ngay_sinh": ("nguoi_dang_ky", "ngay_sinh"),
        "gioi_tinh": ("nguoi_dang_ky", "gioi_tinh"),
        "so_dinh_danh": ("nguoi_dang_ky", "so_dinh_danh"),
        "so_dien_thoai": ("nguoi_dang_ky", "so_dien_thoai"),
        "email": ("nguoi_dang_ky", "email"),
        "quan_he_chu_ho": ("nguoi_dang_ky", "quan_he"),
        "ho_ten_chu_ho": ("chu_ho", "ho_ten"),
        "so_dinh_danh_chu_ho": ("chu_ho", "so_dinh_danh"),
    },
}

ROLE_ALIASES: dict[str, str] = {
    "nguoi_dang_ky": "nguoi_dang_ky",
    "nguoi_dang_ky_tam_tru": "nguoi_dang_ky",
    "nguoi_khai": "nguoi_dang_ky",
    "dang_ky": "nguoi_dang_ky",
    "chu_ho": "chu_ho",
    "chuho": "chu_ho",
    "thanh_vien": "thanh_vien",
    "khac": "khac",
}

ROLE_CROSSCHECK_SYSTEM = """Bạn là chuyên gia đối chiếu hồ sơ hành chính Việt Nam.

Giấy tờ (vd CT01) có NHIỀU người: người đăng ký, chủ hộ, thành viên bảng…
Mỗi field form CHỈ được so với thông tin của ĐÚNG VAI TRÒ trên giấy tờ.

Ví dụ CT01:
- ho_ten, ngay_sinh, so_dinh_danh → NGƯỜI ĐĂNG KÝ (mục 1–6), KHÔNG lấy chủ hộ/thành viên.
- ho_ten_chu_ho, so_dinh_danh_chu_ho → CHỦ HỘ (mục 7–9), KHÔNG lấy số CCCD người đăng ký.
- quan_he_chu_ho → quan hệ người đăng ký với chủ hộ (mục 8, vd "Em").

Nhiệm vụ:
1. Đọc danh sách persons + extracted OCR (có thể sai vai trò).
2. Suy luận ai là ai trên giấy tờ.
3. Với từng field form có giá trị: xác định giá trị ĐÚNG trên giấy tờ cho đúng vai trò.
4. So sánh form vs giá trị đúng — báo lệch rõ (nêu tên người, mục trên giấy tờ).

CHỈ trả JSON hợp lệ, không văn xuôi."""


def _parse_json(text: str) -> dict:
    raw = (text or "").strip()
    fenced = re.search(r"```(?:json)?\s*([\s\S]*?)```", raw)
    if fenced:
        raw = fenced.group(1).strip()
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        start, end = raw.find("{"), raw.rfind("}")
        if start >= 0 and end > start:
            return json.loads(raw[start : end + 1])
        raise


def _norm_role(raw: str) -> str:
    key = re.sub(r"[\s-]+", "_", str(raw or "").strip().lower())
    return ROLE_ALIASES.get(key, key)


def _index_persons(persons: list[Any]) -> dict[str, dict]:
    out: dict[str, dict] = {}
    for item in persons or []:
        if not isinstance(item, dict):
            continue
        role = _norm_role(str(item.get("role", "")))
        if role and role not in out:
            out[role] = item
    return out


def build_extracted_from_persons(
    persons: list[Any],
    procedure_id: str,
) -> tuple[dict[str, str], dict[str, str]]:
    """Trích field form từ persons theo vai trò — không tin extracted phẳng của VLM."""
    mapping = PROCEDURE_FIELD_PERSON.get(procedure_id, {})
    if not mapping:
        return {}, {}

    by_role = _index_persons(persons)
    extracted: dict[str, str] = {}
    sources: dict[str, str] = {}

    for field_id, (role, attr) in mapping.items():
        person = by_role.get(role)
        if not person:
            continue
        val = person.get(attr) or person.get(attr.replace("_", " "))
        if val is None or not str(val).strip():
            continue
        text = str(val).strip()
        extracted[field_id] = text
        name = str(person.get("ho_ten") or person.get("label") or role).strip()
        label = FIELD_LABELS.get(field_id, field_id)
        sources[field_id] = f"{name} ({role.replace('_', ' ')}) — {label}"

    return extracted, sources


def build_role_crosscheck_prompt(
    procedure_id: str,
    values: dict[str, str],
    doc_name: str,
    persons: list[Any],
    vlm_extracted: dict,
    persons_extracted: dict[str, str],
) -> str:
    roles = FORM_FIELD_ROLES.get(procedure_id, {})
    role_lines = [
        f"- {fid}: {hint}" for fid, hint in roles.items() if str(values.get(fid, "")).strip()
    ]
    return (
        f"Thủ tục: {procedure_id}\n"
        f"File: {doc_name}\n\n"
        f"══ FORM ONLINE (fieldId → giá trị) ══\n"
        f"{json.dumps({k: v for k, v in values.items() if str(v).strip()}, ensure_ascii=False, indent=2)}\n\n"
        f"══ ÁNH XẠ VAI TRÒ BẮT BUỘC ══\n"
        + ("\n".join(role_lines) if role_lines else "(không có map riêng)") + "\n\n"
        f"══ PERSONS (VLM đọc — có thể thiếu/sai, hãy suy luận lại) ══\n"
        f"{json.dumps(persons, ensure_ascii=False, indent=2)}\n\n"
        f"══ EXTRACTED OCR (tham khảo — KHÔNG tin nếu gán sai vai trò) ══\n"
        f"{json.dumps(vlm_extracted, ensure_ascii=False, indent=2)}\n\n"
        f"══ EXTRACTED TỪ PERSONS (theo vai trò — ưu tiên nếu hợp lý) ══\n"
        f"{json.dumps(persons_extracted, ensure_ascii=False, indent=2)}\n\n"
        "Trả JSON:\n"
        "{\n"
        '  "extracted": { "<fieldId>": "<giá trị ĐÚNG trên giấy tờ cho đúng vai trò>" },\n'
        '  "sources": { "<fieldId>": "<tên người + mục trên giấy tờ>" },\n'
        '  "issues": [\n'
        '    { "fieldId": "...", "severity": "error|warning", "message": "...", "fix": "...", "scope": "cross_check" }\n'
        "  ]\n"
        "}"
    )


def _issues_from_llm(items: list[Any] | None) -> list[Issue]:
    out: list[Issue] = []
    for item in items or []:
        if not isinstance(item, dict):
            continue
        clean = {k: v for k, v in item.items() if k != "scope"}
        try:
            issue = Issue.model_validate(clean)
        except Exception:
            continue
        if item.get("scope") == "cross_check" and issue.severity == "warning":
            issue = issue.model_copy(update={"severity": "error"})
        out.append(issue)
    return out


async def llm_role_cross_check(
    procedure_id: str,
    values: dict[str, str],
    doc_name: str,
    persons: list[Any],
    vlm_extracted: dict,
) -> tuple[dict[str, str], dict[str, str], list[Issue]]:
    """Gọi LLM text suy luận vai trò rồi map extracted + issues."""
    persons_extracted, persons_sources = build_extracted_from_persons(persons, procedure_id)

    if not settings.fpt_enabled:
        extracted = persons_extracted or normalize_extracted_keys(vlm_extracted, values)
        issues, _ = cross_check_extracted(values, extracted, "file")
        return extracted, persons_sources, issues

    role_map = FORM_FIELD_ROLES.get(procedure_id)
    if not role_map:
        extracted = persons_extracted or normalize_extracted_keys(vlm_extracted, values)
        issues, _ = cross_check_extracted(values, extracted, "file")
        return extracted, persons_sources, issues

    prompt = build_role_crosscheck_prompt(
        procedure_id, values, doc_name, persons, vlm_extracted, persons_extracted
    )
    client = get_fpt_client()
    models = [settings.fpt_text_model]
    if settings.fpt_vlm_model not in models:
        models.append(settings.fpt_vlm_model)

    last_exc: Exception | None = None
    for model in models:
        try:
            logger.info("LLM role cross-check | file=%s | model=%s", doc_name, model)
            resp = await client.chat.completions.create(
                model=model,
                temperature=0,
                messages=[
                    {"role": "system", "content": ROLE_CROSSCHECK_SYSTEM},
                    {"role": "user", "content": prompt},
                ],
            )
            raw = _parse_json(resp.choices[0].message.content or "{}")
            llm_extracted = normalize_extracted_keys(raw.get("extracted") or {}, values)
            llm_sources = {
                str(k): str(v)
                for k, v in (raw.get("sources") or {}).items()
                if v
            }
            llm_issues = _issues_from_llm(raw.get("issues"))

            # Ưu tiên persons/structured — LLM chỉ bổ sung field còn thiếu
            extracted = dict(persons_extracted)
            for field_id, val in llm_extracted.items():
                if field_id not in extracted and val:
                    extracted[field_id] = val
            sources = dict(persons_sources)
            for field_id, val in llm_sources.items():
                if field_id not in sources and val:
                    sources[field_id] = val

            # Xác minh cứng: form vs extracted theo vai trò
            hard_issues, _ = cross_check_extracted(values, extracted, "file")
            merged_issues = _merge_issues(llm_issues, hard_issues)

            logger.info(
                "LLM role cross-check xong | extracted=%d | issues=%d",
                len(extracted),
                len(merged_issues),
            )
            return extracted, sources, merged_issues
        except Exception as exc:
            last_exc = exc
            logger.warning("LLM role cross-check lỗi model %s: %s", model, exc)
            continue

    logger.warning("LLM role cross-check fallback persons | %s", last_exc)
    extracted = dict(persons_extracted)
    issues, _ = cross_check_extracted(values, extracted, "file") if extracted else ([], {})
    issues.extend(verify_role_assignment(values, extracted, persons, procedure_id))
    return extracted, persons_sources, issues


def _merge_issues(primary: list[Issue], secondary: list[Issue]) -> list[Issue]:
    seen: set[str] = set()
    out: list[Issue] = []
    for issue in primary + secondary:
        key = f"{issue.field_id}|{issue.severity}|{issue.message}"
        if key in seen:
            continue
        seen.add(key)
        out.append(issue)
    return out


def verify_role_assignment(
    values: dict[str, str],
    extracted: dict[str, str],
    persons: list[Any],
    procedure_id: str,
) -> list[Issue]:
    """Phát hiện extracted có thể gán nhầm vai trò (vd CCCD người khai → field chủ hộ)."""
    if procedure_id != "1.004194":
        return []

    by_role = _index_persons(persons)
    nguoi = by_role.get("nguoi_dang_ky") or {}
    chu = by_role.get("chu_ho") or {}
    nguoi_cccd = re.sub(r"\D", "", str(nguoi.get("so_dinh_danh") or ""))
    chu_cccd = re.sub(r"\D", "", str(chu.get("so_dinh_danh") or ""))
    if not nguoi_cccd or not chu_cccd or nguoi_cccd == chu_cccd:
        return []

    issues: list[Issue] = []
    form_chu = re.sub(r"\D", "", str(values.get("so_dinh_danh_chu_ho") or ""))
    ext_chu = re.sub(r"\D", "", str(extracted.get("so_dinh_danh_chu_ho") or ""))

    if form_chu and form_chu == nguoi_cccd and form_chu != chu_cccd:
        issues.append(
            Issue(
                field_id="so_dinh_danh_chu_ho",
                severity="error",
                message=(
                    f"Số định danh chủ hộ trên form ({form_chu}) trùng CCCD người đăng ký "
                    f"({nguoi.get('ho_ten', 'người đăng ký')}), không phải chủ hộ "
                    f"({chu.get('ho_ten', 'chủ hộ')}: {chu_cccd})."
                ),
                fix="Điền số CCCD của chủ hộ (mục 9 CT01), không dùng CCCD người đăng ký (mục 4).",
            )
        )

    if ext_chu and ext_chu == nguoi_cccd and ext_chu != chu_cccd:
        issues.append(
            Issue(
                field_id="so_dinh_danh_chu_ho",
                severity="error",
                message=(
                    f"Giấy tờ: CCCD chủ hộ phải là {chu_cccd} ({chu.get('ho_ten')}), "
                    f"không phải {nguoi_cccd} (người đăng ký)."
                ),
                fix="Sửa form: số định danh chủ hộ = mục 9 trên CT01.",
            )
        )

    return issues
