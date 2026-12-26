import { z } from "zod";

export const LoginInput = z.object({
  username: z.string().trim().min(1, "Nhập tên đăng nhập"),
  // KHÔNG `.trim()` mật khẩu: khoảng trắng đầu/cuối là ký tự hợp lệ, cắt đi là
  // âm thầm đổi mật khẩu người ta gõ.
  password: z.string().min(1, "Nhập mật khẩu"),
  /** Đường quay lại sau khi đăng nhập. Chỉ nhận path nội bộ — xem actions.ts. */
  next: z.string().optional(),
});

export type LoginValues = z.infer<typeof LoginInput>;
