"""Schema request/response cho hồ sơ. Tách khỏi model DB để đầu vào/ra không lộ
cột nội bộ và validate được riêng."""

import uuid
from datetime import datetime
from typing import Any, Literal

from app.schemas.common import CamelModel, Issue


class SubmissionCreate(CamelModel):
    procedure_id: str
    citizen_name: str | None = None
    values: dict[str, Any] = {}


class SubmissionUpdate(CamelModel):
    citizen_name: str | None = None
    values: dict[str, Any] | None = None
    status: str | None = None


class SubmissionListItem(CamelModel):
    """Một dòng trong danh sách hồ sơ — CỐ Ý KHÔNG có `values`.

    `values` là những gì công dân đã gõ vào form (họ tên, số định danh, địa chỉ...).
    Màn hình danh sách không hiển thị chúng, nên trả về là phát tán PII cho không:
    mỗi lần mở trang là cả trăm hồ sơ dữ liệu thật đi qua mạng và nằm lại trong
    log/cache của trình duyệt. Portal trước đây tự giữ kỷ luật này trong câu query
    Drizzle của nó; chuyển việc về backend thì kỷ luật phải theo sang, không được
    rơi mất. Cần dữ liệu đầy đủ thì mở đúng một hồ sơ qua `GET /submissions/{id}`.
    """

    id: uuid.UUID
    procedure_id: str
    citizen_name: str | None
    status: str
    updated_at: datetime

    # ĐẾM, không phải nội dung cảnh báo. Câu chữ của Issue hay trích lại chính giá
    # trị người dân khai ("Ngày sinh trên CCCD không khớp với 12/03/1991") — đưa cả
    # danh sách xuống bảng là lách chính cái kỷ luật "list không có values".
    # Cán bộ mở một hồ sơ mới thấy chi tiết.
    ai_error_count: int = 0
    ai_warning_count: int = 0
    # None = chưa soát được (AI hỏng lúc nộp). Khác hẳn 0 lỗi — cán bộ cần phân
    # biệt "đã soát, sạch" với "chưa ai soát".
    ai_scanned: bool = False

    @classmethod
    def from_model(cls, obj: Any) -> "SubmissionListItem":
        issues = obj.ai_issues or []
        return cls(
            id=obj.id,
            procedure_id=obj.procedure_id,
            citizen_name=obj.citizen_name,
            status=obj.status,
            updated_at=obj.updated_at,
            ai_error_count=sum(1 for i in issues if i.get("severity") == "error"),
            ai_warning_count=sum(1 for i in issues if i.get("severity") == "warning"),
            ai_scanned=obj.ai_scanned_at is not None,
        )


class SubmissionReview(CamelModel):
    """Quyết định của cán bộ.

    KHÔNG có trường `reviewedBy` — tên người duyệt lấy từ phiên đăng nhập, không
    nhận từ body. Trước đây cán bộ tự khai tên nên dấu vết kiểm duyệt bịa được.
    """

    decision: Literal["approved", "rejected"]
    note: str | None = None


class SubmissionDocumentRead(CamelModel):
    """Mô tả một giấy tờ — KHÔNG kèm nội dung file.

    Cán bộ muốn xem thì gọi `GET /submissions/{id}/documents/{docId}`, backend tự
    phục vụ bytes sau khi kiểm quyền. Nhét base64 vào đây thì mỗi lần mở hồ sơ là
    kéo cả chục MB ảnh về, và ảnh CCCD nằm lại trong cache trình duyệt.
    """

    id: uuid.UUID
    field_id: str
    file_name: str
    mime: str
    size: int


class SubmissionRead(CamelModel):
    id: uuid.UUID
    procedure_id: str
    citizen_name: str | None
    values: dict[str, Any]
    status: str
    # Kết quả AI soát lúc người dân nộp — lưu sẵn, không soát lại lúc cán bộ mở.
    ai_issues: list[Issue] | None = None
    ai_scanned_at: datetime | None = None
    documents: list[SubmissionDocumentRead] = []
    reviewed_by: str | None = None
    reviewed_at: datetime | None = None
    review_note: str | None = None
    overrode_ai_issues: bool = False
    created_at: datetime
    updated_at: datetime


class SubmissionReceipt(CamelModel):
    """Trả về cho EXTENSION ngay sau khi người dân nộp.

    Cố ý KHÔNG vọng lại `values`: extension vừa gửi lên, nó đã có sẵn. Trả lại chỉ
    tổ đẩy thêm một bản dữ liệu cá nhân qua mạng.
    """

    id: uuid.UUID
    status: str
    issues: list[Issue] = []
    ready: bool = False
    recommend: str | None = None
    # False = AI soát hỏng (thiếu khoá, backend AI lỗi). Hồ sơ VẪN được nhận, nhưng
    # extension phải nói thật với người dân thay vì để họ tưởng đã soát và sạch.
    ai_scanned: bool = True
