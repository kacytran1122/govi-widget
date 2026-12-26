"use client";

import { useTransition } from "react";

import { App, Button } from "@/components/ui";

import { runAnalysis } from "./actions";

/**
 * Chạy phân tích ngay.
 *
 * Backend chạy ĐỒNG BỘ (dù trả 202) nên thao tác này có thể mất vài chục giây
 * khi nhiều ô đạt ngưỡng — nút phải khoá lúc chờ.
 *
 * "Không sinh được gợi ý nào" có HAI nguyên nhân khác hẳn nhau, và phải phân
 * biệt rõ ràng:
 *   · `eligible = 0` → chưa ô nào đủ dữ liệu. BÌNH THƯỜNG, phần lớn lượt chạy
 *     sẽ như vậy vì luật "evidence chưa đổi đáng kể" chặn lại.
 *   · `eligible > 0` mà `created = 0` → có ô cần cứu nhưng tầng sinh HỎNG
 *     (thường là thiếu FPT_MARKETPLACE_API_KEY). Đây là sự cố phải hiện lý do,
 *     không được nói "bình thường".
 */
export function AnalyzeButton() {
  const { message } = App.useApp();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      loading={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await runAnalysis({});
          if (!result.ok) {
            message.error(result.error);
            return;
          }
          const { eligible, created, failures, autoRetired } = result.data;

          // Tự gỡ là thay đổi THẤY ĐƯỢC trên cổng — báo riêng, không nhét vào
          // câu về số gợi ý mới. Cán bộ cần biết có thứ vừa biến mất khỏi cổng
          // mà không ai bấm nút nào.
          if (autoRetired > 0) {
            message.warning(
              `Đã tự gỡ ${autoRetired} gợi ý khỏi cổng: chạy đủ lâu mà không giảm được lỗi.`,
              8,
            );
          }

          if (created > 0) {
            const warn = failures.length ? ` (${failures.length} ô không sinh được)` : "";
            message.success(`Đã sinh ${created} gợi ý mới, đang chờ duyệt.${warn}`);
            return;
          }
          if (eligible === 0) {
            if (autoRetired === 0) {
              message.info(
                "Chưa ô nào đủ dữ liệu mới để phân tích - bình thường, không phải lỗi.",
              );
            }
            return;
          }
          // Có việc để làm mà không làm được: nói thẳng lý do đầu tiên.
          message.error(
            `${eligible} ô cần gợi ý nhưng không sinh được. ${failures[0] ?? ""}`,
            8,
          );
        })
      }
    >
      Phân tích ngay
    </Button>
  );
}
