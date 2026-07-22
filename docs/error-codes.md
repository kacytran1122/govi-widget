# Taxonomy mã lỗi — nguồn sự thật

`error_code` là **định danh ổn định** của một loại lỗi hồ sơ. Câu chữ hiển thị cho
người dân đổi thoải mái; **mã thì không được đổi**, vì mọi thống kê Form Health
đếm theo mã và đổi mã là mất chuỗi số liệu lịch sử.

Tài liệu này là nguồn sự thật. Trước đây vai trò đó do
`govi-widget/packages/shared/src/validation/rules.ts` giữ, nhưng package đó đã
ngừng chạy (extension gọi thẳng `govi-backend`), nên giữ nó làm "spec" là để một
file chết định nghĩa hợp đồng cho code sống — sớm muộn cũng lệch.

## Ba nơi phải khớp nhau

| Nơi | Vai trò |
|---|---|
| `govi-widget/apps/extension/validate.js` | tầng thuần chạy ở máy người dân — **gán mã** |
| `govi-backend/app/services/ai/validate_service.py` (`_ISSUE_CODES`) | enum đóng ép LLM chọn trong danh sách, **không được tự nghĩ mã** |
| `govi-portal/features/form-health/labels.ts` | nhãn tiếng Việt cho dashboard |

Thêm một mã mới = sửa cả ba, cộng bảng dưới đây. Thiếu nhãn ở portal thì dashboard
hiện mã trần (`cross_doc_mismatch`) cho cán bộ đọc.

## Bảng mã

Cột **Ai phát hiện** quyết định giao diện: mã do tầng thuần sinh ra là *kiểm được*,
mã chỉ tầng AI thấy được là *suy luận* và phải mang nhãn "AI đọc được" khi hiển thị
(xem `ui.js:isAiIssue`).

| Mã | Nghĩa | Ai phát hiện | Mức |
|---|---|---|---|
| `required_missing` | Bỏ trống ô bắt buộc | thuần + AI | error |
| `cccd_length` | Số định danh không đủ 12 chữ số | thuần + AI | error |
| `cccd_format` | Số định danh có ký tự lạ | thuần + AI | error |
| `date_format` | Ngày sai định dạng | thuần + AI | error |
| `date_future` | Ngày nằm trong tương lai (ô không cho phép) | thuần + AI | error |
| `phone_format` | Số điện thoại sai định dạng | thuần + AI | error |
| `email_format` | Email sai định dạng | thuần + AI | error |
| `number_format` | Ô số nhưng điền chữ | thuần + AI | error |
| `number_negative` | Số âm không hợp lệ | thuần + AI | error |
| `pattern_mismatch` | Không đúng khuôn dạng khai trong `pattern` | thuần + AI | error |
| `too_long` | Vượt quá độ dài cho phép | thuần + AI | warning |
| `doc_required` | Thiếu giấy tờ bắt buộc | thuần + AI | warning |
| `cross_doc_mismatch` | Dữ liệu giữa các giấy tờ/ô không khớp | **chỉ AI** | warning |
| `doc_quality` | Giấy tờ mờ, thiếu chữ ký, sai mẫu | **chỉ AI** | warning |
| `llm_flag` | AI nêu nhưng không map được về mã nào ở trên | **chỉ AI** | warning |

## Vì sao `doc_required` là warning chứ không phải error

Người dân có thể đã cầm sẵn giấy tờ trên tay mà chưa scan. Chặn nộp vì thiếu file
tải lên là chặn nhầm — tầng thuần không có cách nào biết. Xem `validate.js`.

## Vì sao ép LLM chọn trong enum đóng

Để model tự nghĩ mã thì mỗi lần gọi ra một kiểu (`cccd_sai`, `cccd_invalid`,
`id_length_error`…), dashboard đếm ra hàng trăm nhóm cỡ 1 và không so sánh được gì
theo thời gian. Enum đóng khai trong tool schema là chốt chặn ở tầng giao thức,
không phải lời dặn trong prompt — model không có cách trả về mã ngoài danh sách.

## `llm_flag` — mã của những thứ chưa có mã

Issue do LLM nêu mà không quy được về luật nào thì `code` để trống, phía đọc quy về
`llm_flag`. Đây vừa là van an toàn vừa là **tín hiệu vận hành**: `llm_flag` chiếm
tỉ lệ cao bất thường ở một ô nghĩa là có một loại lỗi thật đang lặp lại mà tầng
thuần chưa có luật cho nó — tức là gợi ý viết luật mới.
