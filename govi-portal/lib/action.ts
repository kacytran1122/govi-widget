import "server-only";

import { unstable_rethrow } from "next/navigation";
import { z } from "zod";

/**
 * Kết quả trả về của MỌI server action. Không bao giờ `throw` sang client:
 * form đọc `ok` để biết vẽ lỗi hay báo thành công.
 */
export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

/**
 * Bọc một server action: validate input bằng zod, bắt lỗi, chuẩn hoá kết quả.
 *
 * ```ts
 * "use server";
 * export const capNhat = createAction(Schema, async (input) => { ... });
 * ```
 *
 * Vì sao cần: server action nhận input từ client nên KHÔNG được tin — luôn phải
 * parse. Gom vào một chỗ để không ai quên, và để lỗi hiện ra cùng một hình dạng.
 */
export function createAction<TInput, TOutput>(
  schema: z.ZodType<TInput>,
  handler: (input: TInput) => Promise<TOutput>,
) {
  return async (raw: unknown): Promise<ActionResult<TOutput>> => {
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      const flat = z.flattenError(parsed.error);
      return {
        ok: false,
        error: "Dữ liệu gửi lên không hợp lệ.",
        fieldErrors: flat.fieldErrors as Record<string, string[]>,
      };
    }

    try {
      return { ok: true, data: await handler(parsed.data) };
    } catch (err) {
      // `redirect()` / `notFound()` báo hiệu bằng cách NÉM một lỗi nội bộ của
      // Next. Nuốt nó ở đây là biến việc "đá về trang đăng nhập" thành một dòng
      // "Có lỗi xảy ra" — người dùng đứng im tại chỗ, không hiểu vì sao.
      // `unstable_rethrow` phải đứng ĐẦU catch block (xem docs của Next).
      unstable_rethrow(err);

      // Log đầy đủ ở server, trả câu chung chung ra client (không lộ nội bộ).
      console.error("[action]", err);
      return { ok: false, error: "Có lỗi xảy ra, vui lòng thử lại." };
    }
  };
}
