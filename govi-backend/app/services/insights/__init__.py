"""Govi Insights — gợi ý tại chỗ cho người dân. Xem docs/insight-spec.md.

Bản đồ kiến trúc:

    evidence.py       Hàm thuần: từ số liệu thô → Evidence, needs_help(),
                      stat_prefix(), trigger_idle_ms(). Không chạm DB, không AI.
    candidates.py     Quét `field_events` → danh sách ô đáng xét. Chỉ đọc DB.
    prompts.py        Chuỗi prompt. Không nhúng prompt trong service.
    generator.py      Gọi LLM (FPT) + KIỂM ĐỊNH đầu ra trước khi cho thành draft.
    errors.py         Dịch lỗi sinh gợi ý → thông điệp đọc được, để log tử tế.
    analyze_service.py  Điều phối: candidates → generator → ghi draft.
    insight_service.py  Đọc công khai + thao tác duyệt của cán bộ.

BẤT BIẾN 1 — mọi hàm trong `evidence.py` là HÀM THUẦN và nhận `today`/số liệu
tiêm vào; không gọi `datetime.now()` trong thân. Để test tất định và chạy lại
được ở một mốc thời gian bất kỳ.

BẤT BIẾN 2 — SỐ DO SQL, CHỮ DO LLM. Prompt không nhận con số nào; LLM không có
cơ hội trích dẫn sai một thống kê vì nó không thấy thống kê nào. Xem spec §1.3.
"""
