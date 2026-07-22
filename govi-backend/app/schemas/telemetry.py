"""Schema request/response cho telemetry ingest.

Triết lý validate (docs/telemetry-spec.md §3.3): batch được nhận toàn phần hoặc
từ chối toàn phần nếu vượt giới hạn cứng (số lượng); còn TỪNG event hỏng thì bị
BỎ lặng lẽ ở tầng service, phần còn lại vẫn ghi — analytics chịu được mất mát,
không được chặn UX.
"""

import uuid
from enum import StrEnum
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

# ——— Giới hạn cứng (khớp docs/telemetry-spec.md §1.1, §3.2, §3.4) ———
MAX_BATCH = 50
MAX_STR = 64
MAX_ERROR_CODE = 40
MAX_META_KEYS = 10
MAX_META_STR = 120
MAX_DURATION_MS = 24 * 60 * 60 * 1000  # 24h — dài hơn nữa gần như chắc chắn là rác
MAX_EDIT_COUNT = 10_000


class EventType(StrEnum):
    """Loại sự kiện. Giá trị lạ -> FieldEventIn không parse -> event bị bỏ."""

    form_open = "form_open"
    field_dwell = "field_dwell"
    hint_open = "hint_open"
    validate_run = "validate_run"
    field_error = "field_error"
    field_abandon = "field_abandon"
    form_handoff = "form_handoff"
    # v2 — gợi ý tại chỗ (docs/insight-spec.md §3.5). `nudge_shown` bắn CẢ KHI
    # meta.holdout=true (lúc đó không vẽ gì): đó chính là nhóm đối chứng để đo
    # gợi ý có tác dụng thật không. Xem spec §5.
    nudge_shown = "nudge_shown"
    nudge_dismissed = "nudge_dismissed"


class FieldEventIn(BaseModel):
    """Một event sau khi làm sạch. Thiếu trường bắt buộc / type lạ -> ValidationError
    -> service bỏ event này."""

    model_config = ConfigDict(extra="ignore")  # loại mọi khoá lạ client gửi kèm

    event_id: uuid.UUID
    session_id: uuid.UUID
    procedure_id: str
    type: EventType
    field_id: str | None = None
    ts: int | None = None
    error_code: str | None = None
    severity: Literal["error", "warning", "info"] | None = None
    duration_ms: int | None = None
    edit_count: int | None = None
    meta: dict[str, Any] = Field(default_factory=dict)

    @field_validator("procedure_id")
    @classmethod
    def _require_procedure(cls, v: str) -> str:
        v = v.strip()[:MAX_STR]
        if not v:
            raise ValueError("procedure_id rỗng")
        return v

    @field_validator("field_id", "error_code")
    @classmethod
    def _strip_and_cap(cls, v: str | None, info) -> str | None:
        if v is None:
            return None
        cap = MAX_ERROR_CODE if info.field_name == "error_code" else MAX_STR
        v = v.strip()[:cap]
        return v or None

    @field_validator("duration_ms")
    @classmethod
    def _clamp_duration(cls, v: int | None) -> int | None:
        if v is None or v < 0:  # số âm là vô nghĩa -> coi như không có
            return None
        return min(v, MAX_DURATION_MS)

    @field_validator("edit_count")
    @classmethod
    def _clamp_edit(cls, v: int | None) -> int | None:
        if v is None or v < 0:
            return None
        return min(v, MAX_EDIT_COUNT)

    @field_validator("meta", mode="before")
    @classmethod
    def _sanitize_meta(cls, v: Any) -> dict[str, Any]:
        """Lưới an toàn cuối chống PII: chỉ giữ khoá str + giá trị nguyên thuỷ,
        cắt độ dài, cắt số khoá. Object lồng / kiểu lạ bị loại thẳng."""
        if not isinstance(v, dict):
            return {}
        out: dict[str, Any] = {}
        for key, value in v.items():
            if len(out) >= MAX_META_KEYS:
                break
            if not isinstance(key, str):
                continue
            if isinstance(value, (int, float)):  # bool là subclass của int -> giữ luôn
                pass
            elif isinstance(value, str):
                value = value[:MAX_META_STR]
            else:
                continue  # list / dict / None / kiểu khác -> loại
            out[key[:MAX_STR]] = value
        return out


class TelemetryBatch(BaseModel):
    """Bọc ngoài. Cấu trúc lỏng (list[dict]) để từng event được validate riêng ở
    service; chỉ chặn cứng SỐ LƯỢNG ở đây (vượt -> 422 cả batch)."""

    events: list[dict[str, Any]] = Field(default_factory=list, max_length=MAX_BATCH)


class TelemetryIngestResponse(BaseModel):
    accepted: int  # số event ghi thật, sau khi bỏ event hỏng + dedup
