/**
 * ─── TOKEN BIỂU ĐỒ ──────────────────────────────────────────────────────────
 *
 * Màu ở đây KHÔNG chọn bằng mắt. Mỗi bảng đã chạy qua bộ 6 kiểm tra (dải sáng,
 * sàn chroma, tách màu dưới mù màu, sàn thị lực thường, tương phản nền) và phải
 * PASS mới được dùng. Đổi màu ⇒ chạy lại validator, đừng sửa chay.
 *
 * Kết quả đã kiểm (nền trắng #FFFFFF, chế độ light):
 *
 *   CATEGORICAL (6 slot) ─ PASS
 *     worst adjacent ΔE 9.1 (protan) · normal-vision 19.6
 *     ⚠ 3 slot dưới 3:1 tương phản (#e87ba4 2.69, #eda100 2.17, #1baf7a 2.82)
 *       → BẮT BUỘC có kênh bù: nhãn trực tiếp + bảng số liệu đi kèm.
 *         Mọi biểu đồ dùng bảng này đều kèm bảng — xem `ChartTable`.
 *
 *   SEQUENTIAL (5 bậc, cho heatmap) ─ PASS
 *     đơn sắc, L đơn điệu, ΔL mỗi bậc ≥ 0.06, đầu nhạt 2.14:1 vs nền
 *
 *   ORDINAL (4 bậc, cho phễu) ─ PASS  (cùng ramp, ít bậc hơn)
 *
 * Slot 1 cố tình là accent thương hiệu (#3388FF của `lib/theme.ts`) để biểu đồ
 * và phần còn lại của portal cùng một tông.
 */

/**
 * Danh tính (series nào là series nào). Gán theo THỨ TỰ CỐ ĐỊNH, không xoay
 * vòng, không sinh thêm màu thứ 7 — quá 6 nhóm thì gộp phần đuôi vào "Khác".
 * Màu bám theo THỰC THỂ, không bám theo thứ hạng: lọc bớt series thì các series
 * còn lại giữ nguyên màu.
 */
export const CATEGORICAL = [
  "#3388FF", // 1 — xanh accent thương hiệu
  "#008300", // 2 — lục
  "#e87ba4", // 3 — hồng
  "#eda100", // 4 — hổ phách
  "#1baf7a", // 5 — lục lam
  "#eb6834", // 6 — cam
] as const;

/** Thang độ lớn (heatmap): MỘT sắc, nhạt → đậm. Không cầu vồng. */
export const SEQUENTIAL = [
  "#7FB3FF",
  "#4A93F5",
  "#2472E0",
  "#1355B8",
  "#0A3A85",
] as const;

/** Thang thứ bậc (phễu): cùng sắc, đậm dần theo bước. */
export const ORDINAL = ["#7FB3FF", "#3388FF", "#1355B8", "#0A3A85"] as const;

/**
 * Chọn bậc sequential theo tỉ lệ 0–1. Dùng cho ô heatmap.
 * `null`/0 → trả về null để nơi gọi vẽ ô trống (không tô bậc nhạt nhất, vì
 * "không có dữ liệu" khác "giá trị nhỏ").
 */
export function sequentialStep(ratio: number): string | null {
  if (!(ratio > 0)) return null;
  const i = Math.min(SEQUENTIAL.length - 1, Math.floor(ratio * SEQUENTIAL.length));
  return SEQUENTIAL[i];
}

/**
 * Chữ đặt TRONG mảng màu: chọn trắng hay mực theo độ sáng nền để luôn đủ tương
 * phản. Chỉ dùng cho nhãn nằm bên trong mark (ô heatmap, khúc phễu) — nhãn nằm
 * ngoài luôn mặc màu chữ, không bao giờ mặc màu dữ liệu.
 */
export function inkOn(fill: string): string {
  const hex = fill.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const luminance = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return luminance > 0.45 ? "#0D0D12" : "#FFFFFF";
}

/**
 * Quy cách mark — cố định cho MỌI biểu đồ. Mark mảnh, lưới chìm, khoảng trắng
 * làm việc tách chứ không vẽ viền quanh mark.
 */
export const MARK = {
  /** Bề dày tối đa của thanh. Không lấp đầy ô — phần thừa để làm khoảng thở. */
  barMaxThickness: 24,
  /** Bo đầu-dữ liệu của thanh; chân bám baseline giữ vuông. */
  barEndRadius: 4,
  lineWidth: 2,
  /** Đường kính điểm mốc ≥ 8 (r ≥ 4). */
  dotRadius: 4,
  /** Vành màu nền quanh điểm để không lẫn khi chồng nhau. */
  ringWidth: 2,
  /** Khoảng hở màu nền giữa hai mark chạm nhau (khúc phễu, thanh liền kề). */
  surfaceGap: 2,
  /** Nền mảng area — sắc của series ở ~10%, là lớp wash chứ không phải khối đặc. */
  areaOpacity: 0.1,
  /** Lưới/trục: hairline đặc, KHÔNG nét đứt. */
  gridWidth: 1,
  /** Vùng bấm/hover tối thiểu. */
  hitSize: 24,
} as const;
