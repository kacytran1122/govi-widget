"""Schema cho tìm kiếm thông minh (smart search).

Hình dạng response được thiết kế để extension vẽ thẳng danh sách kết quả:
mỗi `SmartSearchResult` có `url` trỏ về trang chi tiết thủ tục trên cổng, và
`reason` giải thích VÌ SAO Govi gợi ý / đẩy kết quả này lên — chính là phần
"thông minh" mà cái search mặc định của cổng đang thiếu.

Đây là HỢP ĐỒNG cố định. Phần lõi AI search do đội AI làm sau chỉ cần trả đúng
shape này là extension không phải sửa gì (hiện `smart_search_service` là mock).
"""

from typing import Literal

from app.schemas.common import CamelModel

# Kiểu vì sao một kết quả xuất hiện / được ưu tiên:
#   profile  — đẩy lên nhờ hồ sơ người dùng (vd: người nước ngoài)
#   intent   — hiểu ý định từ câu nói tự nhiên (vd "xây quán cafe" → hộ kinh doanh)
#   keyword  — khớp trực tiếp từ khoá tìm kiếm
#   related  — liên quan, gợi ý kèm (người dân hay cần cùng lúc)
MatchType = Literal["profile", "intent", "keyword", "related"]


class SmartSearchProfile(CamelModel):
    """Hồ sơ người dùng dùng để cá nhân hoá thứ hạng. Thực tế lấy từ VNeID /
    tài khoản định danh; ở demo extension truyền lên một hồ sơ mẫu (có thể bật/tắt)."""

    is_foreigner: bool | None = None
    nationality: str | None = None  # quốc tịch, vd "Hoa Kỳ"
    age_group: str | None = None  # "child" | "adult" | "elderly"
    has_business: bool | None = None
    province: str | None = None


class SmartSearchRequest(CamelModel):
    """Ví dụ mặc định phải là truy vấn THẬT.

    Swagger điền sẵn `"string"` nếu không khai example — người mở tài liệu bấm
    Execute sẽ nhận "chưa hỗ trợ thủ tục này" (đúng, vì "string" không phải thủ
    tục) rồi tưởng hệ thống hỏng. Ấn tượng đầu tiên đắt hơn ta nghĩ.
    """

    keyword: str
    province: str | None = None
    profile: SmartSearchProfile | None = None
    limit: int = 6

    model_config = {
        **CamelModel.model_config,
        "json_schema_extra": {
            "examples": [
                {"keyword": "mất căn cước", "limit": 3},
                {"keyword": "mat cccd", "limit": 3},
                {"keyword": "cần đổi căn cước", "limit": 3},
                {"keyword": "khách ở lại qua đêm", "limit": 3},
                {"keyword": "xác nhận CMND 9 số", "limit": 3},
                {"keyword": "đăng ký xe ô tô mới mua", "limit": 3},
                {"keyword": "cách nấu phở bò", "limit": 3},
            ]
        },
    }


class Citation(CamelModel):
    """Văn bản pháp lý làm căn cứ. `source_ref_id` truy ngược về sources.json
    của release, nên mọi khẳng định đều kiểm được nguồn."""

    text: str
    url: str | None = None
    source_ref_id: str | None = None


class SmartSearchResult(CamelModel):
    procedure_id: str  # ma_thu_tuc, dùng dựng URL trang chi tiết
    name: str
    agency: str | None = None  # cơ quan thực hiện
    field: str | None = None  # lĩnh vực
    level: str | None = None  # cấp thực hiện (xã/huyện/tỉnh/bộ)
    reason: str  # vì sao Govi gợi ý / đẩy lên — hiển thị cho người dân
    match_type: MatchType
    score: float
    url: str

    # --- bổ sung so với contract gốc; extension bỏ qua được nếu chưa dùng ---
    internal_id: str | None = None       # TTHC_00X, khoá nội bộ của dataset
    variant_id: str | None = None        # biến thể, vd cấp lại / cấp đổi
    coverage: str | None = None          # detailed | discovery_only
    can_apply: bool | None = None        # có mời nộp hồ sơ được không
    action_mode: str | None = None       # guide | explain_and_redirect
    citations: list[Citation] = []       # văn bản pháp lý liên quan
    process: str | None = None           # quy trình thực hiện
    process_unavailable_reason: str | None = None  # vì sao chưa có quy trình
    replacement: str | None = None       # cơ chế thay thế (thủ tục đã bãi bỏ)


class SmartSearchResponse(CamelModel):
    # `outcome` để giao diện phân biệt ba tình huống khác hẳn nhau, mà nếu chỉ
    # nhìn `results` rỗng thì không tách được:
    #   result        - có thủ tục phù hợp
    #   clarification - mơ hồ, `note` là CÂU HỎI, `results` là các lựa chọn
    #   out_of_scope  - `note` giải thích VÌ SAO không hỗ trợ (rất khác với
    #                   "không tìm thấy" — người dân cần biết lý do)
    outcome: str = "result"
    keyword: str
    province: str | None = None
    profile_applied: bool  # True nếu hồ sơ có tác động tới thứ hạng
    results: list[SmartSearchResult]
    note: str  # câu tóm tắt Govi đã làm gì (hiển thị dưới tiêu đề panel)
