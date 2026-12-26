/** Định dạng hiển thị dùng chung. Đừng gọi `toLocaleString` rải rác trong component. */

const NUMBER = new Intl.NumberFormat("vi-VN");
const PERCENT = new Intl.NumberFormat("vi-VN", {
  style: "percent",
  maximumFractionDigits: 1,
});

export const formatNumber = (n: number) => NUMBER.format(n);

/** `ratio` là tỉ lệ 0–1, không phải 0–100. */
export const formatPercent = (ratio: number) => PERCENT.format(ratio);

/** Thời lượng ms → "12,4 giây" / "1 phút 5 giây". Dùng cho field_dwell. */
export function formatDuration(ms: number): string {
  const seconds = ms / 1000;
  if (seconds < 60) return `${NUMBER.format(Math.round(seconds * 10) / 10)} giây`;
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return s ? `${m} phút ${s} giây` : `${m} phút`;
}

export function formatDateTime(value: Date | string): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(d);
}
