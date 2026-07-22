"""Danh mục thủ tục Govi đã cấu hình biểu mẫu — hợp đồng với trang `/thu-tuc`.

Đây là schema ĐỌC thuần, không có model DB tương ứng: nguồn sự thật là
`app/data/forms.json` (bản sao của `forms.js` bên extension) và bộ thẻ thủ tục
của smart search. Không có gì để ghi, nên không có `*Create` / `*Update`.
"""

from app.schemas.common import CamelModel


class ProcedureCatalogItem(CamelModel):
    """Một thủ tục đã có biểu mẫu kê khai.

    `smart_search` tách riêng khỏi `has_form` là điểm cốt lõi của trang: CÓ biểu
    mẫu và CÓ tra cứu thông minh là hai mức độ phủ khác nhau, và mức sau hẹp hơn
    hẳn vì nó đòi dữ liệu pháp lý đã thẩm định. Gộp hai cái làm một là nói quá.
    """

    ma_thu_tuc: str
    title: str | None = None
    sections: int
    fields: int
    required_fields: int
    uploads: int
    #: Thủ tục nằm trong bộ 25 dịch vụ công thiết yếu Đề án 06 đã thẩm định pháp lý
    #: → người dân tra bằng ngôn ngữ đời thường được, và câu trả lời có trích dẫn.
    smart_search: bool


class ProcedureCatalog(CamelModel):
    """Danh mục kèm SỐ LIỆU PHỦ tính sẵn.

    Portal không tự cộng lại từ `items`: con số độ phủ là một tuyên bố về phạm vi
    sản phẩm, phải ra từ đúng một chỗ. `smart_search_cards` (25) cố ý khác
    `with_smart_search` (số thủ tục vừa có form vừa có tra cứu) — hai tập giao
    nhau chứ không lồng nhau, và trang phải nói thật chuyện đó.
    """

    items: list[ProcedureCatalogItem]
    total: int
    with_smart_search: int
    #: Tổng số thẻ thủ tục smart search phục vụ được, kể cả thẻ chưa có biểu mẫu.
    smart_search_cards: int
