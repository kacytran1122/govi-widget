import "server-only";

import { api } from "@/lib/api";

import type {
  Effectiveness,
  Insight,
  InsightPage,
  InsightStats,
  InsightStatus,
} from "./types";

/** Số dòng một trang. Dùng chung giữa truy vấn và thanh phân trang. */
export const PAGE_SIZE = 20;

/**
 * ─── GHI CHÚ KIẾN TRÚC ──────────────────────────────────────────────────────
 *
 * MỌI module của portal lấy dữ liệu qua API `govi-backend` — không còn ngoại lệ.
 * Portal đã gỡ hẳn tầng ORM và trình điều khiển Postgres; nó là một client thuần,
 * không giữ mảnh backend nào nữa. Thấy chỗ nào định mở kết nối thẳng tới DB thì
 * đó là đi lùi, không phải tối ưu.
 *
 * `api` đã mặc định `cache: "no-store"` — màn duyệt mà cache thì cán bộ duyệt
 * xong F5 vẫn thấy trạng thái cũ, tưởng thao tác hỏng.
 */

/**
 * Một TRANG gợi ý. Phân trang chạy ở SERVER (offset/limit) chứ không phải cắt
 * nhỏ một mẻ đã tải về: bản trước lấy cứng 50 dòng rồi thôi, nên gợi ý thứ 51
 * biến mất không một lời nào — cán bộ không có cách nào biết mình đang bỏ sót.
 */
export async function listInsights(
  status?: InsightStatus,
  { page = 1, limit = PAGE_SIZE }: { page?: number; limit?: number } = {},
): Promise<InsightPage> {
  const params = new URLSearchParams({
    offset: String((Math.max(1, page) - 1) * limit),
    limit: String(limit),
  });
  if (status) params.set("status", status);
  return api.get<InsightPage>(`/admin/insights?${params}`);
}

/**
 * Hiệu quả thật của mọi gợi ý đang phát sóng, khoá là id gợi ý (spec §5).
 *
 * MỘT lời gọi cho cả bảng, không phải mỗi dòng một lời gọi — backend gộp sẵn.
 * Đo được là chuyện phụ của màn duyệt, nên backend chết thì trả rỗng chứ KHÔNG
 * ném: mất phần "giảm 43%" vẫn duyệt được, còn đổ cả trang thì không.
 */
export async function listEffectiveness(): Promise<Record<string, Effectiveness>> {
  try {
    return await api.get<Record<string, Effectiveness>>("/admin/insights/effectiveness");
  } catch {
    return {};
  }
}

export async function getInsight(id: string): Promise<Insight> {
  return api.get<Insight>(`/admin/insights/${id}`);
}

export async function getInsightStats(): Promise<InsightStats> {
  return api.get<InsightStats>("/admin/insights/stats");
}

/**
 * Số gợi ý chờ duyệt cho badge sidebar. Backend chết thì trả 0 chứ KHÔNG ném —
 * sidebar hiện trên mọi trang, để nó đánh sập cả app vì một con số phụ là sai.
 */
export async function getDraftCount(): Promise<number> {
  try {
    return (await getInsightStats()).draft;
  } catch {
    return 0;
  }
}
