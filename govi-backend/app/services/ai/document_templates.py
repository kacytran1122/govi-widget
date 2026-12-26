"""Registry template trích xuất giấy tờ theo thủ tục — CT01 chỉ là một entry.

Luồng chung cho MỌI file upload:
1. VLM pass 1 — đọc giấy + soát nội bộ + persons (prompts.py)
2. Nếu có template khớp (procedure + upload field) → structured extract riêng
3. Nếu không → role_cross_check + cross_check_extracted (fallback chung)
4. Luôn so form vs extracted cuối cùng

Thêm thủ tục mới = thêm DocumentTemplate vào REGISTRY, không sửa orchestrator.
"""

from __future__ import annotations

import asyncio
import json
import logging
import re
import time
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any

from app.core.config import settings
from app.schemas.common import Issue
from app.services.ai.cccd_ocr import format_cccd_display, parse_cccd_from_fields
from app.services.ai.cross_check import cross_check_extracted, field_value_plausible
from app.services.ai.document_loader import DocumentContent
from app.services.ai.fpt_client import get_fpt_client
from app.services.ai.ocr_service import ReceivedFile
from app.services.ai.vlm_consensus import merge_structured_vlm_results
from app.services.ai.vlm_params import vlm_completion_kwargs

logger = logging.getLogger("govi.templates")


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


def _normalize_slot_value(slot: str, value: Any) -> str:
    """Chuẩn hoá giá trị OCR — giảm dao động giữa các lần gọi."""
    text = str(value or "").strip()
    if not text or text.lower() in ("null", "none", "n/a", "-"):
        return ""

    if slot in ("muc_4", "muc_9"):
        return format_cccd_display(text)

    if slot == "muc_5":
        digits = _digits(text)
        if 9 <= len(digits) <= 11:
            return digits
        return text

    if slot == "muc_2":
        m = re.search(r"(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})", text)
        if m:
            d, mo, y = int(m.group(1)), int(m.group(2)), int(m.group(3))
            return f"{d:02d}/{mo:02d}/{y}"
        return text

    if slot == "muc_3":
        lower = text.lower()
        if "nam" in lower and "nữ" not in lower and "nu" not in lower:
            return "Nam"
        if "nữ" in lower or "nu" in lower:
            return "Nữ"
        return text

    return text


def _digits(value: str) -> str:
    return re.sub(r"\D", "", str(value or ""))


def persons_from_template_extract(tpl_id: str, extracted: dict[str, str]) -> list[dict[str, str]]:
    """Tạo persons[] từ template extract — không cần pass1 VLM riêng."""
    if tpl_id != "ct01":
        return []
    persons: list[dict[str, str]] = []
    if any(extracted.get(k) for k in ("ho_ten", "ngay_sinh", "so_dinh_danh")):
        persons.append(
            {
                "role": "nguoi_dang_ky",
                "label": "Người kê khai — CT01 mục 1-6",
                "ho_ten": extracted.get("ho_ten", ""),
                "ngay_sinh": extracted.get("ngay_sinh", ""),
                "gioi_tinh": extracted.get("gioi_tinh", ""),
                "so_dinh_danh": extracted.get("so_dinh_danh", ""),
                "so_dien_thoai": extracted.get("so_dien_thoai", ""),
                "email": extracted.get("email", ""),
                "quan_he": extracted.get("quan_he_chu_ho", ""),
            }
        )
    if extracted.get("ho_ten_chu_ho") or extracted.get("so_dinh_danh_chu_ho"):
        persons.append(
            {
                "role": "chu_ho",
                "label": "Chủ hộ — CT01 mục 7-9",
                "ho_ten": extracted.get("ho_ten_chu_ho", ""),
                "so_dinh_danh": extracted.get("so_dinh_danh_chu_ho", ""),
            }
        )
    return persons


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


async def _vlm_structured_extract(
    doc: ReceivedFile,
    parts: list[DocumentContent],
    *,
    system_prompt: str,
    user_hint: str,
    log_tag: str,
    model: str | None = None,
) -> dict[str, Any]:
    if not settings.fpt_enabled:
        return {}

    client = get_fpt_client()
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

    content.append({"type": "text", "text": f"File: {doc.name}\n{user_hint}"})

    vlm_model = model or settings.fpt_vlm_model
    started = time.perf_counter()
    response = await client.chat.completions.create(
        model=vlm_model,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": content},
        ],
        **vlm_completion_kwargs(),
    )
    raw = _parse_json(response.choices[0].message.content or "{}")
    fields = raw.get("fields") if isinstance(raw.get("fields"), dict) else raw
    logger.info(
        "%s | model=%s | file=%s | keys=%d | %.0fms",
        log_tag,
        vlm_model,
        doc.name,
        len(fields) if isinstance(fields, dict) else 0,
        (time.perf_counter() - started) * 1000,
    )
    return raw if isinstance(raw, dict) else {}


async def _vlm_structured_extract_dual(
    doc: ReceivedFile,
    parts: list[DocumentContent],
    *,
    system_prompt: str,
    user_hint: str,
    log_tag: str,
    slot_keys: list[str],
    slot_to_field: dict[str, str],
) -> dict[str, Any]:
    """Gọi 2 VLM song song, gộp fields + meta theo consensus."""
    primary_model = settings.fpt_vlm_model
    secondary_model = settings.fpt_vlm_model_secondary.strip()

    if not settings.dual_vlm_enabled:
        return await _vlm_structured_extract(
            doc,
            parts,
            system_prompt=system_prompt,
            user_hint=user_hint,
            log_tag=log_tag,
        )

    started = time.perf_counter()
    primary_task = _vlm_structured_extract(
        doc,
        parts,
        system_prompt=system_prompt,
        user_hint=user_hint,
        log_tag=f"{log_tag}:primary",
        model=primary_model,
    )
    secondary_task = _vlm_structured_extract(
        doc,
        parts,
        system_prompt=system_prompt,
        user_hint=user_hint,
        log_tag=f"{log_tag}:secondary",
        model=secondary_model,
    )
    results = await asyncio.gather(primary_task, secondary_task, return_exceptions=True)
    primary_raw = results[0] if not isinstance(results[0], Exception) else {}
    secondary_raw = results[1] if not isinstance(results[1], Exception) else {}

    if isinstance(results[0], Exception):
        logger.warning("%s primary lỗi | %s: %s", log_tag, primary_model, results[0])
    if isinstance(results[1], Exception):
        logger.warning("%s secondary lỗi | %s: %s", log_tag, secondary_model, results[1])

    if not primary_raw and not secondary_raw:
        if isinstance(results[0], Exception):
            raise results[0]
        if isinstance(results[1], Exception):
            raise results[1]
        return {}

    if not secondary_raw:
        logger.info("%s | chỉ dùng primary (secondary lỗi/trống)", log_tag)
        return primary_raw if isinstance(primary_raw, dict) else {}
    if not primary_raw:
        logger.info("%s | chỉ dùng secondary (primary lỗi/trống)", log_tag)
        return secondary_raw if isinstance(secondary_raw, dict) else {}

    merged = merge_structured_vlm_results(
        primary_raw if isinstance(primary_raw, dict) else {},
        secondary_raw if isinstance(secondary_raw, dict) else {},
        slot_keys=slot_keys,
        normalize=_normalize_slot_value,
        slot_to_field=slot_to_field,
    )
    logger.info(
        "%s consensus | primary=%s | secondary=%s | fields=%d | %.0fms",
        log_tag,
        primary_model,
        secondary_model,
        len(merged.get("fields") or {}),
        (time.perf_counter() - started) * 1000,
    )
    return merged


@dataclass(frozen=True)
class DocumentTemplate:
    """Một loại giấy tờ — gắn với thủ tục + ô upload."""

    id: str
    procedure_ids: frozenset[str]
    upload_field_ids: frozenset[str]
    name: str
    slot_to_form: dict[str, tuple[str, str]]  # slot OCR → (fieldId, source label)
    extract_system: str
    extract_hint: str
    hard_rules: Callable[[dict[str, str], dict[str, str]], list[Issue]] | None = None
    filename_hints: frozenset[str] = field(default_factory=frozenset)

    def matches(self, procedure_id: str, doc: ReceivedFile) -> bool:
        if procedure_id not in self.procedure_ids:
            return False
        if doc.field_id in self.upload_field_ids:
            return True
        name = doc.name.lower()
        return any(h in name for h in self.filename_hints)

    def map_fields(self, fields: dict[str, Any]) -> tuple[dict[str, str], dict[str, str]]:
        extracted: dict[str, str] = {}
        sources: dict[str, str] = {}
        for slot, (field_id, source_label) in self.slot_to_form.items():
            if slot in ("muc_4", "muc_9"):
                text = parse_cccd_from_fields(fields, slot)
            else:
                val = fields.get(slot)
                if val is None:
                    continue
                text = _normalize_slot_value(slot, val)
            if not text:
                continue
            if not field_value_plausible(field_id, text):
                continue
            extracted[field_id] = text
            sources[field_id] = source_label
        return extracted, sources

    def internal_issues(self, parsed: dict[str, Any], upload_field_id: str) -> list[Issue]:
        if self.id == "ct01":
            fields = parsed.get("fields") if isinstance(parsed.get("fields"), dict) else parsed
            meta = parsed.get("meta") if isinstance(parsed.get("meta"), dict) else {}
            return _ct01_internal_issues(fields, meta, upload_field_id)
        return []

    async def extract(
        self,
        doc: ReceivedFile,
        parts: list[DocumentContent],
    ) -> tuple[dict[str, str], dict[str, str], list[Issue]]:
        slot_keys = list(self.slot_to_form.keys())
        slot_to_field = {slot: field_id for slot, (field_id, _) in self.slot_to_form.items()}
        parsed = await _vlm_structured_extract_dual(
            doc,
            parts,
            system_prompt=self.extract_system,
            user_hint=self.extract_hint,
            log_tag=f"structured:{self.id}",
            slot_keys=slot_keys,
            slot_to_field=slot_to_field,
        )
        fields = parsed.get("fields") if isinstance(parsed.get("fields"), dict) else parsed
        if not isinstance(fields, dict):
            fields = {}
        extracted, sources = self.map_fields(fields)
        internal = self.internal_issues(parsed, doc.field_id)
        return extracted, sources, internal

    def cross_check(
        self,
        values: dict[str, str],
        extracted: dict[str, str],
        upload_field_id: str = "",
    ) -> list[Issue]:
        file_id = upload_field_id or next(iter(self.upload_field_ids), "file")
        base, _ = cross_check_extracted(values, extracted, file_id)
        hard = self.hard_rules(values, extracted) if self.hard_rules else []
        return _merge_issues(base, hard)


# ─── CT01 (đăng ký tạm trú) — nhiều người, cần đọc theo mục ───

def _ct01_hard_rules(values: dict[str, str], extracted: dict[str, str]) -> list[Issue]:
    issues: list[Issue] = []
    form_nguoi = _digits(values.get("so_dinh_danh", ""))
    form_chu = _digits(values.get("so_dinh_danh_chu_ho", ""))
    doc_nguoi = _digits(extracted.get("so_dinh_danh", ""))
    doc_chu = _digits(extracted.get("so_dinh_danh_chu_ho", ""))

    if form_chu and form_nguoi and form_chu == form_nguoi:
        issues.append(
            Issue(
                field_id="so_dinh_danh_chu_ho",
                severity="error",
                message=(
                    "CCCD chủ hộ trùng CCCD người đăng ký — CT01 mục 4 và mục 9 "
                    "phải là hai người khác nhau."
                ),
                fix="Điền mục 9 (chủ hộ), không copy mục 4.",
            )
        )
    if form_chu and doc_chu and form_chu != doc_chu:
        issues.append(
            Issue(
                field_id="so_dinh_danh_chu_ho",
                severity="error",
                message=(
                    f"Form ghi {form_chu} nhưng giấy tờ mục 9 ghi {doc_chu} "
                    f"({extracted.get('ho_ten_chu_ho') or 'chủ hộ'})."
                ),
                fix="Sửa form cho khớp mục 9 trên CT01.",
            )
        )
    if form_nguoi and doc_nguoi and form_nguoi != doc_nguoi:
        issues.append(
            Issue(
                field_id="so_dinh_danh",
                severity="error",
                message=f"Form ghi {form_nguoi} nhưng giấy tờ mục 4 ghi {doc_nguoi}.",
                fix="Sửa form cho khớp mục 4 trên CT01.",
            )
        )
    return issues


CT01_REQUIRED_SLOTS: dict[str, str] = {
    "muc_1": "Họ tên người khai (mục 1)",
    "muc_2": "Ngày sinh (mục 2)",
    "muc_3": "Giới tính (mục 3)",
    "muc_4": "Số định danh người khai (mục 4)",
    "muc_5": "Số điện thoại (mục 5)",
    "muc_7": "Họ tên chủ hộ (mục 7)",
    "muc_8": "Quan hệ với chủ hộ (mục 8)",
    "muc_9": "Số định danh chủ hộ (mục 9)",
}
CT01_OPTIONAL_SLOTS = frozenset({"muc_6"})


def _slot_empty(fields: dict[str, Any], slot: str) -> bool:
    if slot in ("muc_4", "muc_9"):
        return not parse_cccd_from_fields(fields, slot)
    val = fields.get(slot)
    if val is None:
        return True
    text = str(val).strip().lower()
    return not text or text in ("null", "none", "n/a", "-")


def _meta_confirmed(meta: dict[str, Any], key: str) -> bool:
    """Chỉ coi là đủ khi model khẳng định true — thiếu/null → thiếu trên giấy."""
    return meta.get(key) is True


def _ct01_internal_issues(
    fields: dict[str, Any],
    meta: dict[str, Any],
    upload_field_id: str,
) -> list[Issue]:
    """Soát CT01 trên giấy — mục trống, thiếu ký, thiếu ngày (không chỉ so form)."""
    issues: list[Issue] = []
    fid = upload_field_id or "file_ct01"
    meta = meta if isinstance(meta, dict) else {}

    for slot, label in CT01_REQUIRED_SLOTS.items():
        if _slot_empty(fields, slot):
            issues.append(
                Issue(
                    field_id=fid,
                    severity="error",
                    message=f"Trên bản CT01 in: {label} chưa điền hoặc không đọc được.",
                    fix="Điền đủ trên giấy tờ gốc, ký và scan/PDF lại.",
                )
            )

    if _slot_empty(fields, "muc_6"):
        issues.append(
            Issue(
                field_id=fid,
                severity="info",
                message="Email (mục 6) trên CT01 đang trống — không bắt buộc nhưng nên điền nếu có.",
                fix="Bổ sung email trên bản in nếu bạn có sử dụng email liên hệ.",
            )
        )

    signature_checks: list[tuple[str, str, str]] = [
        (
            "chu_ky_nguoi_khai",
            "Chưa có chữ ký người kê khai (phần «Người kê khai» cuối tờ CT01).",
            "Ký tên vào ô chữ ký cuối tờ trước khi chụp/scan.",
        ),
        (
            "ngay_ky_nguoi_khai",
            "Chưa ghi ngày ở phần Người kê khai — dòng «..., ngày ... tháng ... năm ...» còn trống.",
            "Ghi đủ ngày/tháng/năm tại phần Người kê khai.",
        ),
        (
            "chu_ky_chu_ho",
            "Chưa có chữ ký/xác nhận ở phần «Ý kiến của chủ hộ» (mục II).",
            "Chủ hộ ký hoặc xác nhận theo mẫu CT01.",
        ),
        (
            "ngay_ky_chu_ho",
            "Chưa ghi ngày ở phần «Ý kiến của chủ hộ» (mục II).",
            "Ghi ngày/tháng/năm tại mục II.",
        ),
        (
            "ngay_ky_chu_so_huu",
            "Chưa ghi ngày ở phần «Ý kiến của chủ sở hữu chỗ ở» (mục III) — nếu mục này có trên mẫu.",
            "Bổ sung ngày ký tại mục III hoặc ghi «không» nếu không áp dụng.",
        ),
        (
            "ngay_ky_cha_me",
            "Chưa ghi ngày ở phần «Ý kiến của cha, mẹ» (mục IV) — nếu áp dụng.",
            "Bổ sung ngày ký tại mục IV hoặc ghi «không» nếu không áp dụng.",
        ),
    ]
    for key, message, fix in signature_checks:
        if not _meta_confirmed(meta, key):
            if key == "ngay_ky_nguoi_khai" and _meta_confirmed(meta, "ngay_ky"):
                continue
            sev: str = "error"
            if key in ("ngay_ky_chu_so_huu", "ngay_ky_cha_me"):
                sev = "warning"
            issues.append(
                Issue(
                    field_id=fid,
                    severity=sev,
                    message=message,
                    fix=fix,
                )
            )

    if meta.get("ngay_sinh_khong_nhat_quan") is True:
        issues.append(
            Issue(
                field_id=fid,
                severity="error",
                message="Ngày sinh trên CT01 không nhất quán (mục 2 khác bảng thành viên).",
                fix="Sửa cho khớp trên cùng một bản in trước khi nộp.",
            )
        )

    if meta.get("con_dau") is False:
        issues.append(
            Issue(
                field_id=fid,
                severity="info",
                message="Không thấy dấu/xác nhận của cơ quan (nếu mẫu yêu cầu).",
                fix="Mang bản CT01 đã xác nhận tại công an nếu thủ tục yêu cầu.",
            )
        )

    return issues


CT01_TEMPLATE = DocumentTemplate(
    id="ct01",
    procedure_ids=frozenset({"1.004194"}),
    upload_field_ids=frozenset({"file_ct01"}),
    name="Tờ khai CT01",
    slot_to_form={
        "muc_1": ("ho_ten", "CT01 mục 1 — Họ tên người khai"),
        "muc_2": ("ngay_sinh", "CT01 mục 2 — Ngày sinh người khai"),
        "muc_3": ("gioi_tinh", "CT01 mục 3 — Giới tính"),
        "muc_4": ("so_dinh_danh", "CT01 mục 4 — Số định danh người khai"),
        "muc_5": ("so_dien_thoai", "CT01 mục 5 — Số điện thoại"),
        "muc_6": ("email", "CT01 mục 6 — Email"),
        "muc_7": ("ho_ten_chu_ho", "CT01 mục 7 — Họ tên chủ hộ"),
        "muc_8": ("quan_he_chu_ho", "CT01 mục 8 — Quan hệ với chủ hộ"),
        "muc_9": ("so_dinh_danh_chu_ho", "CT01 mục 9 — Số định danh CHỦ HỘ"),
    },
    extract_system="""Bạn OCR tờ khai CT01 Việt Nam. CHỈ đọc mục đánh số 1–9.

QUY TẮC ĐỌC ỔN ĐỊNH (bắt buộc):
- muc_1…muc_6 = NGƯỜI KHAI. muc_7…muc_9 = CHỦ HỘ (người khác). muc_4 ≠ muc_9.
- muc_2: CHỈ ngày sinh ở dòng «2. Ngày, tháng, năm sinh» — KHÔNG lấy cột ngày sinh bảng thành viên (mục 11).
- muc_4, muc_9: BẮT BUỘC đọc 12 Ô VUÔNG in riêng (thường màu đỏ) ngay sau nhãn «Số định danh».
  Đọc từng ô trái → phải; ghép thành chuỗi số (một ô có thể chứa 1–2 chữ số, vd ô cuối «10», «11», «12»).
  Trả muc_4_boxes / muc_9_boxes: mảng đúng 12 phần tử ["1","2",...] VÀ muc_4 / muc_9 là chuỗi số ghép.
  KHÔNG bỏ qua vì chưa đủ 12 chữ số — luôn trả những gì đọc được từ 12 ô.
- muc_5: số điện thoại in cạnh «5. Số điện thoại» (9–11 chữ số) — KHÔNG lấy từ bảng thành viên.
- muc_6: email có @ — trống trên giấy → null.
- Không chắc chắn → null (đừng đoán).

PHẦN CUỐI (mục II–V + Người kê khai): quan sát chữ ký và dòng «..., ngày ... tháng ... năm ...».
Chỉ dấu chấm/trống ở ngày → false. Không thấy nét ký → false.
So sánh ngày sinh mục 2 với bảng — khác tháng/ngày → ngay_sinh_khong_nhat_quan: true.

Trả JSON:
{
  "fields": {
    "muc_1": "...", ..., "muc_9": "...",
    "muc_4_boxes": ["1","2","3","4","5","6","7","8","9","10","11","12"],
    "muc_9_boxes": ["0","1","2","3","4","5","6","7","8","9","10","11"]
  },
  "meta": {
    "chu_ky_nguoi_khai": true | false,
    "ngay_ky_nguoi_khai": true | false,
    "chu_ky_chu_ho": true | false,
    "ngay_ky_chu_ho": true | false,
    "ngay_ky_chu_so_huu": true | false | null,
    "ngay_ky_cha_me": true | false | null,
    "ngay_sinh_khong_nhat_quan": true | false,
    "con_dau": true | false | null
  }
}""",
    extract_hint="Đọc muc_1…muc_9 + muc_4_boxes/muc_9_boxes (12 ô CCCD) + meta chữ ký/ngày ký cuối trang.",
    hard_rules=_ct01_hard_rules,
    filename_hints=frozenset({"ct01", "ct-01", "cu tru", "cư trú"}),
)

# ─── Thêm template mới ở đây (vd đơn rượu 2.001646) ───
# DON_RUOU_TEMPLATE = DocumentTemplate(id="don_ruou_m01", procedure_ids=frozenset({"2.001646"}), ...)

REGISTRY: list[DocumentTemplate] = [
    CT01_TEMPLATE,
]


def find_template(procedure_id: str, doc: ReceivedFile) -> DocumentTemplate | None:
    for tpl in REGISTRY:
        if tpl.matches(procedure_id, doc):
            return tpl
    return None
