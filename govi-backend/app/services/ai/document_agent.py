"""Agent điều hướng OCR — tự nhận loại giấy tờ, map field, trích xuất, đối chiếu.

Không cần thêm template thủ công cho từng form mới:
1. Router (LLM text) — phân loại giấy + map form field → nguồn trên giấy tờ
2. Extractor (VLM) — đọc theo kế hoạch router (JSON động)
3. Verifier — so form vs extracted + luật cứng
"""

from __future__ import annotations

import json
import logging
import re
import time
from typing import Any

from app.core.config import settings
from app.schemas.common import Issue
from app.services.ai.cross_check import field_value_plausible, sanitize_extracted, values_equal
from app.services.ai.document_loader import DocumentContent
from app.services.ai.fpt_client import get_fpt_client
from app.services.ai.ocr_service import ReceivedFile
from app.services.ai.prompts import FIELD_LABELS, FORM_FIELD_ROLES
from app.services.ai.vlm_params import vlm_completion_kwargs

logger = logging.getLogger("govi.agent")

# Gợi ý từ fieldId upload (extension forms.js) — giúp router không cần config từng thủ tục
UPLOAD_HINTS: dict[str, str] = {
    "file_ct01": "Tờ khai thay đổi thông tin cư trú (Mẫu CT01) — nhiều người: người khai + chủ hộ",
    "file_cho_o": "Giấy tờ chứng minh chỗ ở hợp pháp",
    "file_don_de_nghi": "Đơn đề nghị cấp Giấy phép sản xuất rượu công nghiệp (Mẫu số 01)",
    "file_dkkd": "Giấy chứng nhận đăng ký doanh nghiệp",
    "file_dtm": "Quyết định phê duyệt báo cáo ĐTM / cam kết bảo vệ môi trường",
    "file_can_bo_ky_thuat": "Bằng cấp và hợp đồng lao động cán bộ kỹ thuật",
    "file_cong_bo_san_pham": "Công bố sản phẩm rượu + ATTP/GMP/HACCP",
    "file_nhan_hang_hoa": "Nhãn hàng hóa rượu",
}

ROUTER_SYSTEM = """Bạn là agent điều hướng OCR hồ sơ hành chính Việt Nam.

Nhiệm vụ: lập KẾ HOẠCH trích xuất để đối chiếu TẤT CẢ field form đã điền.

QUY TẮC BẮT BUỘC:
- Mỗi fieldId trong danh sách form PHẢI có 1 entry trong fieldMapping — KHÔNG bỏ sót.
- Đặc biệt: ngay_sinh, gioi_tinh, ho_ten, so_dinh_danh phải map đúng NGƯỜI KHAI (không lấy từ bảng thành viên/chủ hộ).
- CT01: mục 2 = ngay_sinh, mục 3 = gioi_tinh, mục 4 = so_dinh_danh người khai.
- Giấy nhiều người: liệt kê parties; mỗi mapping ghi rõ source (mục/số trên giấy).
- extractSlots phải có slot cho MỌI fieldMapping.extractSlot.

CHỈ trả JSON hợp lệ."""

EXTRACTOR_SYSTEM = """Bạn OCR giấy tờ hành chính Việt Nam.

Đọc file theo extractSlots trong kế hoạch. BẮT BUỘC điền đủ mọi slot — kể cả ngày sinh, giới tính.
- Ngày sinh: giữ dạng trên giấy (25/10/2005) hoặc dd/mm/yyyy.
- Giới tính: Nam hoặc Nữ.
- Lấy từ ĐÚNG mục/người — không lấy ngày sinh thành viên bảng cho người khai.
Ô trống trên giấy → null. CHỈ trả JSON: { "fields": { "<slot>": "<value>" } }"""

# CT01 baseline — slot muc_1…muc_9 khớp template structured extract
CT01_BASELINE: list[tuple[str, str, str]] = [
    ("ho_ten", "muc_1", "CT01 mục 1 — Họ tên người khai"),
    ("ngay_sinh", "muc_2", "CT01 mục 2 — Ngày sinh người khai"),
    ("gioi_tinh", "muc_3", "CT01 mục 3 — Giới tính người khai"),
    ("so_dinh_danh", "muc_4", "CT01 mục 4 — CCCD người khai"),
    ("so_dien_thoai", "muc_5", "CT01 mục 5 — SĐT"),
    ("email", "muc_6", "CT01 mục 6 — Email"),
    ("ho_ten_chu_ho", "muc_7", "CT01 mục 7 — Họ tên chủ hộ"),
    ("quan_he_chu_ho", "muc_8", "CT01 mục 8 — Quan hệ với chủ hộ"),
    ("so_dinh_danh_chu_ho", "muc_9", "CT01 mục 9 — CCCD chủ hộ"),
]

PERSON_TO_FORM: dict[str, dict[str, str]] = {
    "nguoi_dang_ky": {
        "ho_ten": "ho_ten",
        "ngay_sinh": "ngay_sinh",
        "gioi_tinh": "gioi_tinh",
        "so_dinh_danh": "so_dinh_danh",
        "so_dien_thoai": "so_dien_thoai",
        "email": "email",
        "quan_he": "quan_he_chu_ho",
    },
    "chu_ho": {
        "ho_ten": "ho_ten_chu_ho",
        "so_dinh_danh": "so_dinh_danh_chu_ho",
    },
}

# CT01 mục 5/6 — chỉ tin template/agent đọc muc_5/muc_6, không lấy từ persons pass 1
PERSON_ENRICH_SKIP = frozenset({"so_dien_thoai", "email"})

ROLE_ALIASES: dict[str, str] = {
    "nguoi_dang_ky": "nguoi_dang_ky",
    "nguoi_khai": "nguoi_dang_ky",
    "dang_ky": "nguoi_dang_ky",
    "chu_ho": "chu_ho",
    "chuho": "chu_ho",
}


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


def _form_context(values: dict[str, str], procedure_id: str) -> list[dict]:
    roles = FORM_FIELD_ROLES.get(procedure_id, {})
    out = []
    for field_id, val in values.items():
        if not str(val).strip() or field_id.startswith("file_"):
            continue
        out.append(
            {
                "fieldId": field_id,
                "label": FIELD_LABELS.get(field_id, field_id),
                "formValue": str(val).strip(),
                "compareHint": roles.get(field_id, "tìm đúng vị trí tương ứng trên giấy tờ"),
            }
        )
    return out


def _build_router_prompt(
    procedure_id: str,
    doc: ReceivedFile,
    values: dict[str, str],
    persons: list[Any],
) -> str:
    upload_hint = UPLOAD_HINTS.get(
        doc.field_id,
        f"File upload fieldId={doc.field_id} — xác định loại giấy tờ từ tên file và ngữ cảnh thủ tục",
    )
    return (
        f"Thủ tục: {procedure_id}\n"
        f"File upload: {doc.name} ({doc.field_id})\n"
        f"Loại giấy (gợi ý): {upload_hint}\n\n"
        f"Form fields cần đối chiếu:\n"
        f"{json.dumps(_form_context(values, procedure_id), ensure_ascii=False, indent=2)}\n\n"
        f"Persons từ OCR sơ bộ (có thể sai):\n"
        f"{json.dumps(persons, ensure_ascii=False, indent=2)}\n\n"
        "BẮT BUỘC: fieldMapping phải có entry cho TỪNG fieldId ở trên (kể cả ngay_sinh, gioi_tinh).\n"
        "Trả JSON:\n"
        "{\n"
        '  "documentType": "...",\n'
        '  "parties": [{"role":"...", "label":"vị trí trên giấy", "name":"..."}],\n'
        '  "fieldMapping": [\n'
        '    {"fieldId":"ho_ten", "extractSlot":"nguoi_khai_ho_ten", "source":"CT01 mục 1", "partyRole":"nguoi_dang_ky"}\n'
        "  ],\n"
        '  "extractSlots": {"nguoi_khai_ho_ten": "Họ tên người khai — mục 1", "chu_ho_cccd": "CCCD chủ hộ — mục 9"}\n'
        "}"
    )


def _norm_role(raw: str) -> str:
    key = re.sub(r"[\s-]+", "_", str(raw or "").strip().lower())
    return ROLE_ALIASES.get(key, key)


def _filled_form_fields(values: dict[str, str]) -> list[str]:
    return [fid for fid, v in values.items() if str(v).strip() and not fid.startswith("file_")]


def _is_ct01_context(procedure_id: str, doc: ReceivedFile) -> bool:
    if procedure_id != "1.004194":
        return False
    if doc.field_id == "file_ct01":
        return True
    name = doc.name.lower()
    return "ct01" in name or "cu tru" in name or "cư trú" in name


def _baseline_plan(procedure_id: str, doc: ReceivedFile, values: dict[str, str]) -> dict:
    """Kế hoạch mặc định khi biết mẫu (CT01) — router thiếu thì merge vào."""
    if not _is_ct01_context(procedure_id, doc):
        return {"fieldMapping": [], "extractSlots": {}}

    mapping = []
    slots: dict[str, str] = {}
    for field_id, slot, source in CT01_BASELINE:
        mapping.append(
            {
                "fieldId": field_id,
                "extractSlot": slot,
                "source": source,
                "partyRole": "nguoi_dang_ky" if field_id not in ("ho_ten_chu_ho", "so_dinh_danh_chu_ho") else "chu_ho",
            }
        )
        slots[slot] = source
    return {"fieldMapping": mapping, "extractSlots": slots, "documentType": "CT01"}


def _merge_plans(router_plan: dict, baseline: dict, values: dict[str, str]) -> dict:
    """Router + baseline — CT01 baseline thắng để tránh map sai field."""
    merged_mapping: dict[str, dict] = {}
    use_baseline = bool(baseline.get("fieldMapping"))

    if use_baseline:
        for item in baseline.get("fieldMapping") or []:
            if isinstance(item, dict) and item.get("fieldId"):
                merged_mapping[str(item["fieldId"])] = item
        for item in router_plan.get("fieldMapping") or []:
            if isinstance(item, dict) and item.get("fieldId"):
                fid = str(item["fieldId"])
                if fid not in merged_mapping:
                    merged_mapping[fid] = item
    else:
        for item in router_plan.get("fieldMapping") or []:
            if isinstance(item, dict) and item.get("fieldId"):
                merged_mapping[str(item["fieldId"])] = item
        for item in baseline.get("fieldMapping") or []:
            if isinstance(item, dict) and item.get("fieldId"):
                fid = str(item["fieldId"])
                if fid not in merged_mapping:
                    merged_mapping[fid] = item

    # Field form còn thiếu → slot mặc định theo fieldId
    for field_id in _filled_form_fields(values):
        if field_id not in merged_mapping:
            slot = f"form_{field_id}"
            merged_mapping[field_id] = {
                "fieldId": field_id,
                "extractSlot": slot,
                "source": FIELD_LABELS.get(field_id, field_id),
                "partyRole": "nguoi_dang_ky",
            }

    mapping_list = list(merged_mapping.values())
    slots = dict(router_plan.get("extractSlots") or {})
    for item in mapping_list:
        slot = str(item.get("extractSlot", ""))
        src = str(item.get("source", slot))
        if slot:
            slots[slot] = src
    for item in baseline.get("extractSlots") or {}:
        if item not in slots:
            slots[item] = baseline["extractSlots"][item]

    out = dict(router_plan)
    out["fieldMapping"] = mapping_list
    out["extractSlots"] = slots
    return out


def _index_persons(persons: list[Any]) -> dict[str, dict]:
    out: dict[str, dict] = {}
    for item in persons or []:
        if not isinstance(item, dict):
            continue
        role = _norm_role(str(item.get("role", "")))
        if role and role not in out:
            out[role] = item
    return out


def _enrich_from_persons(
    extracted: dict[str, str],
    sources: dict[str, str],
    persons: list[Any],
) -> tuple[dict[str, str], dict[str, str]]:
    """Bổ sung ngay_sinh, gioi_tinh… từ persons[] pass 1 nếu extractor thiếu."""
    by_role = _index_persons(persons)
    out = dict(extracted)
    src_out = dict(sources)
    for role, attr_map in PERSON_TO_FORM.items():
        person = by_role.get(role)
        if not person:
            continue
        for attr, field_id in attr_map.items():
            if field_id in PERSON_ENRICH_SKIP:
                continue
            if field_id in out and out[field_id]:
                continue
            val = person.get(attr)
            if val is None or not str(val).strip():
                continue
            text = str(val).strip()
            if not field_value_plausible(field_id, text):
                continue
            out[field_id] = text
            name = person.get("ho_ten") or person.get("label") or role
            src_out[field_id] = f"{person.get('label') or role} — {FIELD_LABELS.get(field_id, field_id)} ({name})"
    return out, src_out


def _slot_lookup(slot_values: dict[str, str], slot: str) -> str | None:
    """Đọc slot — hỗ trợ muc_3, muc_3_gioi_tinh, muc_3_*…"""
    if slot in slot_values:
        val = str(slot_values[slot]).strip()
        if val:
            return val
    m = re.match(r"muc_(\d+)(?:_|$)", slot)
    if m:
        short = f"muc_{m.group(1)}"
        if short in slot_values:
            val = str(slot_values[short]).strip()
            if val:
                return val
        prefix = f"{short}_"
        for key, raw in slot_values.items():
            if str(key).startswith(prefix):
                val = str(raw).strip()
                if val:
                    return val
    return None


def _plan_to_extracted(
    plan: dict,
    raw_fields: dict[str, Any],
    values: dict[str, str],
) -> tuple[dict[str, str], dict[str, str]]:
    """Map slots OCR → fieldId form theo kế hoạch router."""
    mapping = plan.get("fieldMapping") if isinstance(plan.get("fieldMapping"), list) else []
    extracted: dict[str, str] = {}
    sources: dict[str, str] = {}

    slot_values = {str(k): str(v).strip() for k, v in raw_fields.items() if v is not None and str(v).strip()}

    for item in mapping:
        if not isinstance(item, dict):
            continue
        field_id = str(item.get("fieldId") or "").strip()
        slot = str(item.get("extractSlot") or "").strip()
        source = str(item.get("source") or item.get("extractSlot") or "giấy tờ").strip()
        if not field_id or not slot:
            continue
        val = _slot_lookup(slot_values, slot)
        if not val or not field_value_plausible(field_id, val):
            continue
        extracted[field_id] = val
        party = item.get("partyRole") or item.get("party")
        sources[field_id] = f"{source}" + (f" ({party})" if party else "")

    return sanitize_extracted(extracted), sources


def _issues_missing_and_mismatch(
    values: dict[str, str],
    extracted: dict[str, str],
    plan: dict,
) -> list[Issue]:
    """Field form có giá trị nhưng OCR thiếu → warning. Lệch giá trị → UI extracted."""
    issues: list[Issue] = []
    mapped_fields = {
        str(m.get("fieldId"))
        for m in (plan.get("fieldMapping") or [])
        if isinstance(m, dict) and m.get("fieldId")
    }

    for field_id in _filled_form_fields(values):
        form_s = str(values[field_id]).strip()
        doc_val = extracted.get(field_id)
        label = FIELD_LABELS.get(field_id, field_id)

        if doc_val and values_equal(field_id, form_s, doc_val):
            continue

        if not doc_val and field_id in mapped_fields:
            issues.append(
                Issue(
                    field_id=field_id,
                    severity="warning",
                    message=(
                        f"Chưa đọc được «{label}» trên giấy tờ "
                        f"(bạn đang khai «{form_s}»)."
                    ),
                    fix="Thử ảnh/PDF rõ hơn hoặc kiểm tra lại nội dung trên CT01.",
                )
            )
    return issues


def _merge_issues(*groups: list[Issue]) -> list[Issue]:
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


async def _call_router(
    procedure_id: str,
    doc: ReceivedFile,
    values: dict[str, str],
    persons: list[Any],
) -> dict:
    client = get_fpt_client()
    prompt = _build_router_prompt(procedure_id, doc, values, persons)
    started = time.perf_counter()
    response = await client.chat.completions.create(
        model=settings.fpt_text_model,
        messages=[
            {"role": "system", "content": ROUTER_SYSTEM},
            {"role": "user", "content": prompt},
        ],
        **vlm_completion_kwargs(),
    )
    plan = _parse_json(response.choices[0].message.content or "{}")
    logger.info(
        "agent router | file=%s | type=%s | mappings=%d | %.0fms",
        doc.name,
        plan.get("documentType", "?"),
        len(plan.get("fieldMapping") or []),
        (time.perf_counter() - started) * 1000,
    )
    return plan


async def _call_extractor_vlm(
    doc: ReceivedFile,
    parts: list[DocumentContent],
    plan: dict,
) -> dict[str, Any]:
    client = get_fpt_client()
    slots = plan.get("extractSlots") if isinstance(plan.get("extractSlots"), dict) else {}
    content: list[dict] = []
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
            content.append({"type": "text", "text": f"[{part.label}]\n{part.text}"})

    content.append(
        {
            "type": "text",
            "text": (
                f"File: {doc.name}\n"
                f"Loại giấy: {plan.get('documentType', 'không rõ')}\n"
                f"Kế hoạch trích xuất:\n{json.dumps(slots, ensure_ascii=False, indent=2)}\n"
                f"Parties:\n{json.dumps(plan.get('parties') or [], ensure_ascii=False, indent=2)}\n"
                "BẮT BUỘC trả đủ mọi extractSlots. CT01: dùng muc_1…muc_9 — giá trị thực (Nam/Nữ, SĐT, email), KHÔNG ghi số mục.\n"
                "Trả JSON fields với đúng extractSlots ở trên."
            ),
        },
    )

    started = time.perf_counter()
    response = await client.chat.completions.create(
        model=settings.fpt_vlm_model,
        messages=[
            {"role": "system", "content": EXTRACTOR_SYSTEM},
            {"role": "user", "content": content},
        ],
        **vlm_completion_kwargs(),
    )
    raw = _parse_json(response.choices[0].message.content or "{}")
    fields = raw.get("fields") if isinstance(raw.get("fields"), dict) else raw
    logger.info(
        "agent extract | file=%s | slots=%d | %.0fms",
        doc.name,
        len(fields) if isinstance(fields, dict) else 0,
        (time.perf_counter() - started) * 1000,
    )
    return fields if isinstance(fields, dict) else {}


def _digits(value: str) -> str:
    return re.sub(r"\D", "", str(value or ""))


def _agent_hard_rules(values: dict[str, str], extracted: dict[str, str]) -> list[Issue]:
    """Luật cứng chung — không phụ thuộc loại giấy."""
    issues: list[Issue] = []
    nguoi = _digits(values.get("so_dinh_danh", ""))
    chu = _digits(values.get("so_dinh_danh_chu_ho", ""))
    doc_nguoi = _digits(extracted.get("so_dinh_danh", ""))
    doc_chu = _digits(extracted.get("so_dinh_danh_chu_ho", ""))

    if nguoi and chu and nguoi == chu:
        issues.append(
            Issue(
                field_id="so_dinh_danh_chu_ho",
                severity="error",
                message="CCCD chủ hộ trùng CCCD người đăng ký — trên giấy tờ phải là hai người khác nhau.",
                fix="Điền CCCD chủ hộ (không copy CCCD người khai).",
            )
        )
    if chu and doc_chu and chu != doc_chu:
        issues.append(
            Issue(
                field_id="so_dinh_danh_chu_ho",
                severity="error",
                message=f"Form ghi {chu} nhưng giấy tờ đọc {doc_chu}.",
                fix="Sửa form cho khớp giấy tờ.",
            )
        )
    if nguoi and doc_nguoi and nguoi != doc_nguoi:
        issues.append(
            Issue(
                field_id="so_dinh_danh",
                severity="error",
                message=f"Form ghi {nguoi} nhưng giấy tờ đọc {doc_nguoi}.",
                fix="Sửa form cho khớp giấy tờ.",
            )
        )
    return issues


async def agent_validate_document(
    procedure_id: str,
    values: dict[str, str],
    doc: ReceivedFile,
    parts: list[DocumentContent],
    persons: list[Any] | None = None,
) -> tuple[dict[str, str], dict[str, str], list[Issue], dict]:
    """Agent chính: route → extract → verify."""
    if not settings.fpt_enabled:
        return {}, {}, [], {}

    persons = persons or []
    router_plan: dict = {}
    try:
        router_plan = await _call_router(procedure_id, doc, values, persons)
    except Exception as exc:
        logger.warning("agent router lỗi | %s: %s", doc.name, exc)

    baseline = _baseline_plan(procedure_id, doc, values)
    plan = _merge_plans(router_plan, baseline, values)

    if not plan.get("fieldMapping"):
        logger.warning("agent | %s | kế hoạch trống", doc.name)
        return {}, {}, [], plan

    try:
        raw_fields = await _call_extractor_vlm(doc, parts, plan)
    except Exception as exc:
        logger.warning("agent extract lỗi | %s: %s", doc.name, exc)
        raw_fields = {}

    extracted, sources = _plan_to_extracted(plan, raw_fields, values)
    extracted, sources = _enrich_from_persons(extracted, sources, persons)

    verify = _issues_missing_and_mismatch(values, extracted, plan)
    hard = _agent_hard_rules(values, extracted)
    issues = _merge_issues(verify, hard)

    logger.info(
        "agent xong | file=%s | extracted=%d (ngay_sinh=%s gioi_tinh=%s) | issues=%d",
        doc.name,
        len(extracted),
        "có" if extracted.get("ngay_sinh") else "không",
        "có" if extracted.get("gioi_tinh") else "không",
        len(issues),
    )
    return extracted, sources, issues, plan
