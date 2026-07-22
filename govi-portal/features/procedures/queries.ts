import "server-only";

import { api } from "@/lib/api";

import type { ProcedureCatalog } from "./types";

/**
 * Danh mục thủ tục — đi qua API `govi-backend` như mọi module khác.
 *
 * Lấy TRỌN danh mục một lần (135 mục, backend đọc từ file trong RAM) rồi để
 * bảng tự lọc phía client. Không truyền `?q=` từ trang: một round-trip cho mỗi
 * ký tự cán bộ gõ không mua được gì khi toàn bộ dữ liệu đã nằm sẵn trong tay.
 * Backend vẫn có tham số `q` cho client khác — chỉ là trang này không cần.
 */
export async function getProcedureCatalog(): Promise<ProcedureCatalog> {
  return api.get<ProcedureCatalog>("/admin/procedures");
}
