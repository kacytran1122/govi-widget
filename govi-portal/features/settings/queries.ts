import "server-only";

import { api } from "@/lib/api";

/** Đúng những gì `GET /api/v1/health` của backend trả về — không hơn. */
export type BackendHealth = { status: string; app: string; env: string };

export type BackendStatus =
  | { ok: true; health: BackendHealth }
  | { ok: false; reason: string };

/**
 * Trạng thái kết nối backend.
 *
 * KHÔNG để lỗi ném lên `error.tsx`: cả điểm của mục này là hiện ra khi backend
 * chết. Trang cài đặt mà trắng bảng đúng lúc backend hỏng thì nó vô dụng ở đúng
 * lúc cần nhất.
 *
 * `reason` chỉ nói LOẠI sự cố, không nhả `error.message`: thông điệp lỗi mạng
 * hay lộ đường dẫn nội bộ, cổng, IP — thứ không nên hiện trên màn hình.
 */
export async function getBackendStatus(): Promise<BackendStatus> {
  try {
    return { ok: true, health: await api.get<BackendHealth>("/health") };
  } catch {
    return { ok: false, reason: "Không gọi được API backend." };
  }
}
