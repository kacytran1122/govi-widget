"""Hình dạng dữ liệu của dashboard Form Health.

Đây là HỢP ĐỒNG với portal: mọi kiểu ở đây phải serialize ra đúng những
TypeScript type trong `govi-portal/features/form-health/types.ts` — các component
React bên đó không được sửa. `CamelModel` lo phần đổi snake_case → camelCase.

Toàn bộ là schema ĐỌC, không có model DB tương ứng: chúng là kết quả tổng hợp
tính lúc query trên bảng `field_events` (spec: lưu raw, tính lúc đọc).
"""

from enum import StrEnum

from app.schemas.common import CamelModel


class RangeKey(StrEnum):
    """Khoảng thời gian phân tích — chỉ vài mốc cố định để query luôn có index."""

    D7 = "7d"
    D30 = "30d"
    D90 = "90d"

    @property
    def days(self) -> int:
        return {"7d": 7, "30d": 30, "90d": 90}[self.value]


class Metric(CamelModel):
    """Một chỉ số kèm biến động so với kỳ liền trước."""

    value: float
    # `None` khi kỳ trước bằng 0 — "tăng vô hạn" không nói lên điều gì.
    delta: float | None = None


class OverviewStats(CamelModel):
    sessions: Metric
    completion_rate: Metric
    errors: Metric
    procedures: Metric


class FieldFriction(CamelModel):
    procedure_id: str
    field_id: str
    errors: int
    abandons: int
    top_error_code: str | None = None
    avg_dwell_ms: float | None = None


class ProcedureHealth(CamelModel):
    procedure_id: str
    sessions: int
    completion_rate: float
    errors: int
    friction_score: int


class ErrorBreakdown(CamelModel):
    error_code: str
    count: int
    share: float


class DailyPoint(CamelModel):
    day: str  # YYYY-MM-DD
    sessions: int
    handoffs: int
    errors: int


class FunnelStep(CamelModel):
    key: str  # form_open | validate_run | form_handoff — THỨ TỰ có nghĩa
    sessions: int


class EventMix(CamelModel):
    type: str
    count: int


class MatrixField(CamelModel):
    key: str  # "<procedureId>::<fieldId>"
    procedure_id: str
    field_id: str
    total: int


class MatrixCell(CamelModel):
    field: str  # khớp MatrixField.key
    error_code: str
    count: int


class FieldErrorMatrix(CamelModel):
    fields: list[MatrixField]
    error_codes: list[str]
    cells: list[MatrixCell]


class EventCount(CamelModel):
    type: str
    count: int


class DailyErrors(CamelModel):
    day: str
    errors: int


class FieldDetail(CamelModel):
    procedure_id: str
    field_id: str
    event_counts: list[EventCount]
    errors: list[ErrorBreakdown]
    sessions: int
    avg_dwell_ms: float | None = None
    avg_edit_count: float | None = None
    abandons: int
    daily: list[DailyErrors]
