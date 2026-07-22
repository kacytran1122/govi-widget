"""Danh mục thủ tục đã cấu hình biểu mẫu — nguồn cho trang `/thu-tuc` của portal.

Không chạm database: cả hai nguồn đều là file dữ liệu đóng gói theo image.

  * biểu mẫu   → `insights.form_defs.all_forms()` (đã có sẵn, TÁI DÙNG chứ không
    tự mở lại `forms.json` — thêm một đường đọc file thứ hai là thêm một chỗ lệch
    nhau khi đường dẫn hay cách cache đổi).
  * tra cứu    → `procedure_cards.json` của release smart search.

Đọc thẻ smart search bằng `json.load` thẳng chứ KHÔNG dựng `SmartSearchEngine`:
engine nạp embedding + cross-encoder, tốn hàng trăm MB và vài giây — quá đắt cho
một câu hỏi chỉ cần danh sách mã dịch vụ.
"""

import json
from functools import lru_cache

from app.schemas.procedure import ProcedureCatalog, ProcedureCatalogItem
from app.services.ai.smart_search_service import RELEASE_DIR
from app.services.insights.form_defs import all_forms

_CARDS_PATH = RELEASE_DIR / "procedure_cards.json"


@lru_cache
def _smart_search_codes() -> frozenset[str]:
    """Mã thủ tục (`ma_thu_tuc`) mà smart search trả lời được kèm trích dẫn.

    Một thẻ có thể gom NHIỀU mã dịch vụ (cùng một việc, cổng cũ và cổng mới đánh
    số khác nhau), nên số mã không bằng số thẻ.
    """
    if not _CARDS_PATH.exists():
        return frozenset()
    cards = json.loads(_CARDS_PATH.read_text(encoding="utf-8"))
    return frozenset(code for card in cards for code in card.get("service_codes") or [])


@lru_cache
def _smart_search_card_count() -> int:
    if not _CARDS_PATH.exists():
        return 0
    return len(json.loads(_CARDS_PATH.read_text(encoding="utf-8")))


def _item(ma_thu_tuc: str, form: dict, covered: frozenset[str]) -> ProcedureCatalogItem:
    fields = form.get("fields") or []
    uploads = form.get("uploads") or []

    # `forms.json` đã làm phẳng section vào từng field (xem form_defs), nên số
    # section phải đếm lại bằng tập tên — không có danh sách section riêng.
    sections = {f.get("section") for f in fields if f.get("section")}

    return ProcedureCatalogItem(
        ma_thu_tuc=ma_thu_tuc,
        title=form.get("title"),
        sections=len(sections),
        fields=len(fields),
        required_fields=sum(1 for f in fields if f.get("required")),
        uploads=len(uploads),
        smart_search=ma_thu_tuc in covered,
    )


def list_catalog() -> ProcedureCatalog:
    """Toàn bộ thủ tục có biểu mẫu, sắp theo tên.

    KHÔNG có tham số lọc: danh mục 135 mục đọc từ file trong RAM, gửi trọn một
    lần rồi để portal tự lọc tại chỗ thì nhanh hơn hẳn một round-trip cho mỗi ký
    tự cán bộ gõ. Thêm `?q=` khi nào có client thật sự cần, không phải trước.

    Sắp theo tên ngay ở đây để mọi client thấy cùng một thứ tự — thứ tự khoá của
    `forms.json` là thứ tự người ta gõ vào file, không có nghĩa gì với người đọc.
    """
    covered = _smart_search_codes()
    forms = all_forms()

    items = [_item(ma, form, covered) for ma, form in forms.items()]
    items.sort(key=lambda i: ((i.title or "").casefold(), i.ma_thu_tuc))

    return ProcedureCatalog(
        items=items,
        total=len(items),
        with_smart_search=sum(1 for ma in forms if ma in covered),
        smart_search_cards=_smart_search_card_count(),
    )
