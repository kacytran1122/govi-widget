import { INSIGHT_STATUSES, type InsightStatus } from "./types";

/** Giá trị lạ → về mặc định, không throw. Cùng khuôn `form-health/params.ts`. */
export function parseStatus(value: unknown): InsightStatus {
  return typeof value === "string" && INSIGHT_STATUSES.includes(value as InsightStatus)
    ? (value as InsightStatus)
    : "draft";
}

/** `?page=` → số trang ≥ 1. `?page=abc`, `?page=0`, `?page=-3` đều về trang 1. */
export function parsePage(value: unknown): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 ? n : 1;
}
