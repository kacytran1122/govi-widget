"""Hình dạng tín hiệu Radar trả về cho extension.

Một `Signal` là MỘT việc người dân nên làm, kèm lý do và căn cứ. Ba loại tín
hiệu (§1 docs/policy-radar-spec.md) dùng CHUNG hình dạng này để extension chỉ
phải vẽ một loại thẻ.

NGUYÊN TẮC: payload này là thứ DUY NHẤT rời khỏi server xuống trình duyệt —
tuyệt đối không mang thuộc tính hồ sơ, chỉ mang câu chữ đã chưng cất.
"""

from datetime import date
from typing import Literal

from app.schemas.common import CamelModel, Citation

SignalKind = Literal["quyen_loi", "han_giay_to", "su_kien_doi"]

# Thứ tự khẩn cấp giảm dần. `thong_tin` = không gắn hạn.
Urgency = Literal["qua_han", "gap", "khan", "som", "thong_tin"]


class LinkedProcedure(CamelModel):
    """Thủ tục cần làm để xử lý tín hiệu. `maThuTuc` khớp khoá của forms.js ở
    extension — có mã thì extension mở thẳng form Govi và điền sẵn.

    `url` KHÔNG bắt buộc, và backend nên để trống. Lý do: chỉ extension mới biết
    người dân đang đứng ở giao diện cổng nào, nên nó tự ghép đường dẫn từ
    `maThuTuc` (`radar.js:procedureUrl`). Backend nhét sẵn URL đầy đủ là tự quyết
    thay một việc nó không có thông tin để quyết, và mỗi lần cổng đổi địa chỉ lại
    phải seed lại toàn bộ tín hiệu.

    Chỉ chính sách trong DB mới dùng `url`: chúng có thể trỏ ra ngoài phạm vi 135
    thủ tục Govi có form, lúc đó không có mã nào để ghép.
    """

    ma_thu_tuc: str | None = None
    label: str
    url: str | None = None


class Signal(CamelModel):
    slug: str  # ổn định giữa các lần tính -> khoá chống nhắc trùng
    kind: SignalKind
    urgency: Urgency
    title: str
    detail: str = ""
    why: list[str] = []  # "vì sao bạn thấy thẻ này" — từng dòng một
    deadline: date | None = None
    days_left: int | None = None  # âm = đã quá hạn
    citations: list[Citation] = []
    procedure: LinkedProcedure | None = None
    # Ngày trạng thái thẻ đổi tiếp theo -> cho phép cache TẤT ĐỊNH tới đúng ngày
    # đó, không phải đoán TTL. None = không còn mốc nào nữa.
    next_transition_on: date | None = None
    # Cảnh báo nguồn, vd thuộc tính không lấy từ CSDL dân cư (§3.1).
    source_caveat: str | None = None


class SignalsResponse(CamelModel):
    signals: list[Signal]
    total: int
    # Số chính sách KHÔNG ĐỦ DỮ LIỆU để xét cho công dân này. Không phải phụ phẩm:
    # đây là bằng chứng nguồn dữ liệu nào chưa liên thông (spec §4.3).
    insufficient_data_count: int = 0
    computed_at: str
    # Tính tới ngày nào — client hiển thị "tính lúc ..." khi dùng bản cache.
    as_of: date
