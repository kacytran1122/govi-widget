/**
 * Nhãn tiếng Việt cho mã kỹ thuật trong telemetry.
 *
 * `error_code` là taxonomy ỔN ĐỊNH (spec §1.3) — mã không đổi để đếm được theo
 * thời gian, còn câu chữ hiển thị thì đổi thoải mái ở đây. Thêm luật mới trong
 * `apps/extension/validate.js` thì thêm mã vào `docs/error-codes.md` (nguồn sự
 * thật của taxonomy) rồi thêm nhãn tương ứng vào đây. Thiếu bước sau thì dashboard
 * hiện mã trần cho cán bộ đọc.
 */
export const ERROR_LABELS: Record<string, string> = {
  required_missing: "Bỏ trống ô bắt buộc",
  cccd_length: "Số định danh không đủ 12 chữ số",
  cccd_format: "Số định danh có ký tự lạ",
  date_format: "Ngày sai định dạng",
  date_future: "Ngày nằm trong tương lai",
  phone_format: "Số điện thoại sai định dạng",
  email_format: "Email sai định dạng",
  number_format: "Ô số nhưng điền chữ",
  number_negative: "Số âm không hợp lệ",
  pattern_mismatch: "Không đúng khuôn dạng của ô",
  too_long: "Vượt quá độ dài cho phép",
  doc_required: "Thiếu giấy tờ bắt buộc",
  cross_doc_mismatch: "Giấy tờ không khớp phần đã khai",
  doc_quality: "Giấy tờ mờ / thiếu chữ ký / sai mẫu",
  llm_flag: "AI cảnh báo",
  unknown: "Không rõ",
};

export const errorLabel = (code: string) => ERROR_LABELS[code] ?? code;

/**
 * Nhãn NGẮN cho tiêu đề cột lưới (heatmap). Nhãn đầy đủ dài quá, xếp cạnh nhau
 * sẽ chồng lên nhau và bị thư viện tự ẩn bớt — mất hẳn tiêu đề của một cột.
 */
export const ERROR_SHORT_LABELS: Record<string, string> = {
  required_missing: "Bỏ trống",
  cccd_length: "CCCD thiếu số",
  cccd_format: "CCCD ký tự lạ",
  date_format: "Sai định dạng ngày",
  date_future: "Ngày tương lai",
  phone_format: "Sai SĐT",
  email_format: "Sai email",
  number_format: "Không phải số",
  number_negative: "Số âm",
  pattern_mismatch: "Sai khuôn dạng",
  too_long: "Quá dài",
  doc_required: "Thiếu giấy tờ",
  cross_doc_mismatch: "Giấy tờ lệch",
  doc_quality: "Giấy tờ kém",
  llm_flag: "AI cảnh báo",
  unknown: "Không rõ",
};

export const errorShortLabel = (code: string) =>
  ERROR_SHORT_LABELS[code] ?? ERROR_LABELS[code] ?? code;

/**
 * Nhãn loại sự kiện (spec §1.2). Giữ giọng "người dân đã làm gì" chứ không đọc
 * theo tên kỹ thuật — cán bộ đọc dashboard không cần biết `field_dwell` là gì.
 */
export const EVENT_LABELS: Record<string, string> = {
  form_open: "Mở biểu mẫu",
  field_dwell: "Dừng ở ô nhập",
  hint_open: "Mở gợi ý",
  validate_run: "Bấm soát",
  field_error: "Lỗi ghi nhận",
  field_abandon: "Bỏ dở giữa chừng",
  form_handoff: "Nộp thành công",
  nudge_shown: "Được gợi ý tại chỗ",
  nudge_dismissed: "Đóng gợi ý",
  khac: "Khác",
};

export const eventLabel = (type: string) => EVENT_LABELS[type] ?? type;

/** Tên hiển thị của thủ tục. Tạm map tay; sau lấy từ `GET /admin/procedures`. */
export const PROCEDURE_LABELS: Record<string, string> = {
  // "Đăng ký TẠM trú" — đối chiếu trang thật (reference/search result.mhtml:
  // link ma_thu_tuc=1.004194 mang tiêu đề "Đăng ký tạm trú"), khớp `forms.js`
  // và `smart_search_service.py`. Trước đây ghi nhầm là "thường trú".
  "1.004194": "Đăng ký tạm trú",
  "2.001646": "Cấp Giấy phép sản xuất rượu công nghiệp",
};

export const procedureLabel = (id: string) => PROCEDURE_LABELS[id] ?? id;
