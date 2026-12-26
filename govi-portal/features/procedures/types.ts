/**
 * Danh mục thủ tục đã cấu hình biểu mẫu — khớp `ProcedureCatalog` bên
 * `govi-backend` (`app/schemas/procedure.py`).
 *
 * Kiểu viết tay theo response API. Backend đổi cột thì sửa file này cho khớp —
 * `tsc` không bắt được lệch này vì nó là ranh giới mạng.
 */

export type Procedure = {
  maThuTuc: string;
  title: string | null;
  sections: number;
  fields: number;
  requiredFields: number;
  uploads: number;
  /**
   * Thủ tục nằm trong 25 dịch vụ công thiết yếu Đề án 06 đã thẩm định pháp lý.
   * KHÁC với "có biểu mẫu": xem chú thích trên trang `/thu-tuc`.
   */
  smartSearch: boolean;
};

export type ProcedureCatalog = {
  items: Procedure[];
  total: number;
  withSmartSearch: number;
  /** Số THẺ thủ tục smart search phục vụ được (25), kể cả thẻ chưa có biểu mẫu. */
  smartSearchCards: number;
};

/**
 * Trang chi tiết thủ tục trên Cổng Dịch vụ công — chính là nơi extension Govi
 * chèn nút và biểu mẫu vào. Dùng `vpcp.` chứ không `dichvucong.gov.vn`: cổng
 * chính chặn truy cập từ ngoài, còn vpcp thì mở (xem CLAUDE.md §Test).
 */
export const portalUrl = (maThuTuc: string) =>
  `https://vpcp.dichvucong.gov.vn/p/home/dvc-chi-tiet-thu-tuc-nganh-doc.html?ma_thu_tuc=${encodeURIComponent(maThuTuc)}`;
