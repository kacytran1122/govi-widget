import type { DeltaTone } from "@/components/ui";
import { formatPercent } from "@/lib/format";

import type { Metric } from "./types";

/**
 * Đổi biến động của một `Metric` thành prop cho `<StatCard delta>`.
 *
 * `positiveIsGood = false` cho chỉ số mà TĂNG là XẤU (số lỗi) — pill sẽ đỏ khi
 * tăng. Chiều màu là chuyện dễ gõ ngược, và gõ ngược thì dashboard vẫn đẹp,
 * chỉ là báo sai chiều; để nó ở đúng một chỗ thì sửa một lần là xong.
 *
 * Trả `undefined` khi không có biến động hoặc biến động bằng 0: pill "0%" chiếm
 * chỗ mà không nói thêm gì so với việc không hiện gì cả.
 */
export function toDelta(
  m: Metric,
  positiveIsGood = true,
): { value: string; tone: DeltaTone } | undefined {
  if (m.delta === null || m.delta === 0) return undefined;
  const rising = m.delta > 0;
  const tone: DeltaTone = rising === positiveIsGood ? "up" : "down";
  return { value: formatPercent(Math.abs(m.delta)), tone };
}
