"""Gọi LLM sinh phần CHỮ của gợi ý, và kiểm định đầu ra trước khi cho thành draft.

Dùng FPT Marketplace (OpenAI-compatible) chứ không Anthropic: job chạy nền theo
lô, không cần model đắt.

Kiểm định (`_validate_output`) là HÀM THUẦN — test được không cần mạng. Nó chặn
đúng những kiểu hỏng mà một LLM hay mắc, đặc biệt là bịa số (spec §1.3).
"""

import logging
import re
import time
from datetime import datetime, timezone

from app.core.config import settings
from app.models.field_insight import FieldInsight
from app.services.ai.fpt_client import get_fpt_client
from app.services.ai.ocr_validate_service import _parse_json_response
from app.services.insights.errors import InsightGenerationError, describe_failure
from app.services.insights.evidence import Evidence, stat_prefix, trigger_idle_ms
from app.services.insights.form_defs import get_field, get_form, known_field_ids
from app.services.insights.prompts import INSIGHT_SYSTEM, build_insight_prompt

logger = logging.getLogger("govi.insights")

MAX_BODY_LEN = 300
MAX_EXAMPLES = 5
MAX_EXAMPLE_LEN = 40

# Bắt LLM lén chèn thống kê. CỐ Ý HẸP: chỉ chặn phần trăm và đơn vị thời gian —
# "12 chữ số" hay "tối đa 24 tháng" là dữ kiện pháp lý hợp lệ, chặn luôn thì
# giết mất phần lớn gợi ý đúng.
_STAT_PATTERNS = (
    re.compile(r"\d\s*%"),
    re.compile(r"%"),
    re.compile(r"\d+\s*(giây|phút)\b", re.IGNORECASE),
)


def _validate_output(raw: dict, ev: Evidence) -> dict:
    """Loại đầu ra không dùng được. Ném `InsightGenerationError` → bỏ ô này.

    KHÔNG degrade thành gợi ý nửa vời: một gợi ý sai hiện cho người dân nguy
    hiểm hơn không có gợi ý nào.
    """
    if not isinstance(raw, dict):
        raise InsightGenerationError("Model không trả về object JSON.")

    body = (raw.get("body") or "").strip()
    if not body:
        raise InsightGenerationError("Thiếu `body`.")
    if len(body) > MAX_BODY_LEN:
        raise InsightGenerationError(
            f"`body` dài {len(body)} ký tự (trần {MAX_BODY_LEN}) — callout dài không ai đọc."
        )
    for pattern in _STAT_PATTERNS:
        if pattern.search(body):
            raise InsightGenerationError(
                "`body` chứa thống kê — vi phạm bất biến 'số do SQL, chữ do LLM'."
            )

    examples = raw.get("examples") or []
    if not isinstance(examples, list):
        examples = []
    examples = [
        str(e).strip()[:MAX_EXAMPLE_LEN]
        for e in examples
        if e and str(e).strip()
    ][:MAX_EXAMPLES]

    warning = (raw.get("warning") or "").strip() or None
    if warning and len(warning) > MAX_BODY_LEN:
        warning = warning[:MAX_BODY_LEN]

    related = (raw.get("relatedFieldId") or "").strip() or None
    if related and related not in known_field_ids(ev.procedure_id):
        # Trỏ vào ô không tồn tại thì extension không neo được — bỏ cả cặp
        # warning/related chứ không giữ một nửa.
        logger.info(
            "Insights | %s/%s | bỏ relatedFieldId lạ: %s",
            ev.procedure_id,
            ev.field_id,
            related,
        )
        related = None
        warning = None

    citation = raw.get("citation")
    if isinstance(citation, dict):
        text = (citation.get("text") or "").strip()
        citation = {"text": text, "url": citation.get("url")} if text else None
    else:
        citation = None

    return {
        "body": body,
        "examples": examples,
        "warning": warning,
        "related_field_id": related,
        "citation": citation,
    }


async def generate_insight(ev: Evidence) -> FieldInsight:
    """Sinh MỘT gợi ý ở trạng thái draft. Ném `InsightGenerationError` nếu không
    dùng được — tầng điều phối nuốt và đi tiếp ô khác."""
    field_def = get_field(ev.procedure_id, ev.field_id)
    form_def = get_form(ev.procedure_id)
    if not field_def or not form_def:
        raise InsightGenerationError(
            f"Không có định nghĩa form cho {ev.procedure_id}/{ev.field_id} "
            "— app/data/forms.json có thể đã lệch với forms.js."
        )

    started = time.perf_counter()
    try:
        client = get_fpt_client()
        response = await client.chat.completions.create(
            model=settings.fpt_text_model,
            temperature=0,
            messages=[
                {"role": "system", "content": INSIGHT_SYSTEM},
                {"role": "user", "content": build_insight_prompt(field_def, form_def, ev)},
            ],
        )
        raw = _parse_json_response(response.choices[0].message.content)
    except Exception as exc:  # noqa: BLE001 — dịch sang lỗi đọc được rồi mới ném
        raise describe_failure(exc) from exc

    cleaned = _validate_output(raw, ev)
    logger.info(
        "Insights | %s/%s | sinh xong %.0fms | model=%s",
        ev.procedure_id,
        ev.field_id,
        (time.perf_counter() - started) * 1000,
        settings.fpt_text_model,
    )

    return FieldInsight(
        procedure_id=ev.procedure_id,
        field_id=ev.field_id,
        status="draft",
        # Số do SQL — LLM không chạm vào hai dòng dưới đây.
        stat_prefix=stat_prefix(ev),
        trigger_idle_ms=trigger_idle_ms(ev),
        body=cleaned["body"],
        examples=cleaned["examples"],
        warning=cleaned["warning"],
        related_field_id=cleaned["related_field_id"],
        citation=cleaned["citation"],
        evidence=ev.to_dict(),
        model=settings.fpt_text_model,
        generated_at=datetime.now(timezone.utc),
    )
