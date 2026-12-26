import { RANGES, type RangeKey } from "./types";

/**
 * Đọc `?range=` từ URL. Giá trị lạ → về mặc định thay vì nổ: query string là
 * input người dùng, không tin được.
 */
export function parseRange(value: unknown): RangeKey {
  return typeof value === "string" && value in RANGES ? (value as RangeKey) : "30d";
}
