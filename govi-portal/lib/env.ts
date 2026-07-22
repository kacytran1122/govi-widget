import { z } from "zod";

/**
 * Kiểm biến môi trường ngay lúc khởi động thay vì để `undefined` rò xuống tận
 * query rồi mới nổ. Import từ `@/lib/env`, đừng đọc `process.env` rải rác.
 */
const Env = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

  /**
   * Backend FastAPI — nguồn dữ liệu DUY NHẤT của portal.
   *
   * Portal KHÔNG còn kết nối Postgres: mọi thao tác đọc lẫn ghi đều đi qua đây.
   * Vì thế đây là biến môi trường quan trọng nhất của portal — sai địa chỉ là
   * cả app trắng bảng, không phải "hỏng một tính năng".
   *
   * Đặt cả logic lẫn chốt chặn cùng chỗ với dữ liệu thì không client nào đi vòng
   * được: chốt xuất bản chính sách (bắt buộc trích dẫn, bắt buộc người duyệt,
   * thuộc tính nhạy cảm cần hai người) chỉ tồn tại ở backend.
   */
  GOVI_API_URL: z.url().default("http://localhost:8000/api/v1"),
});

const parsed = Env.safeParse(process.env);

if (!parsed.success) {
  throw new Error(
    `Cấu hình môi trường sai:\n${z.prettifyError(parsed.error)}\n→ Copy .env.example thành .env.local rồi điền.`,
  );
}

export const env = parsed.data;
