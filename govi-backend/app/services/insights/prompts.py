"""Prompt sinh gợi ý tại chỗ.

BẤT BIẾN: prompt KHÔNG chứa con số thống kê nào. Model nhận mô tả ĐỊNH TÍNH
("người dân hay sửa đi sửa lại ô này"), không nhận "41%". Nó không có cơ hội
trích sai một con số vì nó không thấy con số nào. Xem docs/insight-spec.md §1.3.
"""

import json

from app.services.insights.evidence import (
    ABANDON_RATE_THRESHOLD,
    ERROR_RATE_THRESHOLD,
    Evidence,
    P90_DWELL_THRESHOLD_MS,
    REPEAT_EDIT_THRESHOLD,
)

INSIGHT_SYSTEM = """Bạn giúp cải thiện biểu mẫu hành chính công của Việt Nam.

Bạn nhận: định nghĩa một ô nhập, định nghĩa rút gọn của form chứa nó, và mô tả
ĐỊNH TÍNH về việc người dân gặp khó ở ô này.

Nhiệm vụ: viết một gợi ý ngắn, hiện ngay dưới ô đó, giúp người dân điền đúng
ngay lần đầu.

BẮT BUỘC:
- KHÔNG viết bất kỳ con số thống kê nào (phần trăm, số giây, số lần). Hệ thống
  tự chèn phần đó. Vi phạm điều này thì gợi ý bị loại.
- Viết như một cán bộ một cửa tận tình nói với người lớn tuổi: ngắn, cụ thể,
  không thuật ngữ, không văn vẻ.
- `body`: tối đa 2 câu, dưới 300 ký tự. Nói ĐIỀU NGƯỜI DÂN HAY HIỂU SAI, không
  nhắc lại nhãn của ô.
- `examples`: tối đa 3 giá trị mẫu ngắn, đúng thực tế. Không có thì để [].
- Nếu câu trả lời ở ô này ẢNH HƯỞNG TỚI Ô KHÁC trong form (làm phát sinh giấy
  tờ, hoặc buộc ô khác phải khớp), nêu ở `warning` và trỏ `relatedFieldId` đúng
  bằng khoá ô đó. Không có thì cả hai để null.
- `citation`: chỉ điền khi bạn CHẮC CHẮN về căn cứ pháp lý. Không chắc thì để
  null. TUYỆT ĐỐI KHÔNG bịa số hiệu văn bản, điều, khoản.
- Không hứa hẹn kết quả hồ sơ. Không diễn giải mở rộng pháp luật.

Trả về DUY NHẤT một object JSON, không kèm lời dẫn:
{"body": "...", "examples": ["..."], "warning": null, "relatedFieldId": null,
 "citation": null}"""


def _qualitative(ev: Evidence) -> list[str]:
    """Mô tả định tính — CHỖ DUY NHẤT evidence được diễn dịch cho model, và nó
    chỉ đi ra dưới dạng chữ, không kèm số."""
    notes: list[str] = []
    if ev.repeat_edit_rate >= REPEAT_EDIT_THRESHOLD:
        notes.append("Người dân thường sửa đi sửa lại ô này nhiều lần trước khi rời.")
    if ev.error_rate >= ERROR_RATE_THRESHOLD:
        notes.append("Ô này bị hệ thống báo lỗi ở rất nhiều hồ sơ.")
    if ev.abandon_rate >= ABANDON_RATE_THRESHOLD:
        notes.append("Nhiều người dân bỏ dở biểu mẫu ngay tại ô này.")
    if ev.p90_dwell_ms >= P90_DWELL_THRESHOLD_MS:
        notes.append("Người dân nhìn ô này rất lâu trước khi gõ được gì.")
    if ev.top_error_code:
        notes.append(f"Lỗi hay gặp nhất ở ô này có mã: {ev.top_error_code}.")
    return notes


def build_insight_prompt(field_def: dict, form_def: dict, ev: Evidence) -> str:
    """Ghép prompt người dùng.

    `form_def` truyền vào dạng RÚT GỌN (id + label + note của mọi ô) chứ không
    phải nguyên `forms.js`: model cần đủ ngữ cảnh để suy ràng buộc chéo giữa các
    ô, nhưng nhồi cả file vào chỉ làm loãng và tốn token.
    """
    parts = [
        f"Thủ tục: {form_def.get('title') or ev.procedure_id} (mã {ev.procedure_id})",
        "",
        "Ô đang xét:",
        json.dumps(field_def, ensure_ascii=False, indent=2),
        "",
        "Các ô khác trong form (để bạn suy ràng buộc chéo nếu có):",
        json.dumps(form_def.get("fields", []), ensure_ascii=False, indent=2),
        "",
        "Giấy tờ phải nộp của thủ tục này:",
        json.dumps(form_def.get("uploads", []), ensure_ascii=False, indent=2),
        "",
        "Người dân đang gặp khó ở ô này, cụ thể:",
    ]
    parts.extend(f"- {note}" for note in _qualitative(ev))
    parts.append("")
    parts.append("Hãy viết gợi ý theo đúng cấu trúc JSON đã nêu.")
    return "\n".join(parts)
