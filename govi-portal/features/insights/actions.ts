"use server";

import { revalidatePath } from "next/cache";

import { api } from "@/lib/api";
import { createAction } from "@/lib/action";

import {
  AnalyzeInput,
  ApproveBatchInput,
  ApproveInput,
  RejectInput,
  RetireInput,
} from "./schema";
import type { Insight } from "./types";

/**
 * Thao tác duyệt gợi ý. Theo đúng khuôn `features/submissions/actions.ts`, khác
 * một điểm: KHÔNG ghi thẳng DB mà gọi API `govi-backend`.
 *
 * Vì sao chốt chặn nằm ở backend: bất biến "một ô chỉ có MỘT bản phát sóng"
 * cần retire bản cũ trong CÙNG transaction với duyệt bản mới. Đặt logic đó cạnh
 * dữ liệu thì không client nào đi vòng được — portal chỉ là một client.
 *
 * NGƯỜI DUYỆT KHÔNG ĐI TỪ ĐÂY NỮA. Trước kia cán bộ tự gõ tên mình vào form và
 * client gửi lên — nghĩa là dấu vết "ai duyệt câu gợi ý pháp lý này" bịa được.
 * Giờ backend lấy `reviewedBy` từ token đã kiểm chữ ký và bỏ qua mọi giá trị
 * client gửi kèm, nên portal đơn giản là không gửi nữa.
 */

const PATH = "/goi-y";

export const approveInsight = createAction(ApproveInput, async (input) => {
  const row = await api.post<Insight>(`/admin/insights/${input.id}/approve`, {
    reviewNote: input.reviewNote,
    patch: input.patch,
  });
  revalidatePath(PATH);
  return row;
});

export const rejectInsight = createAction(RejectInput, async (input) => {
  const row = await api.post<Insight>(`/admin/insights/${input.id}/reject`, {
    reviewNote: input.reviewNote,
  });
  revalidatePath(PATH);
  return row;
});

export const retireInsight = createAction(RetireInput, async (input) => {
  const row = await api.post<Insight>(`/admin/insights/${input.id}/retire`, {
    reviewNote: input.reviewNote,
  });
  revalidatePath(PATH);
  return row;
});

/**
 * Duyệt hàng loạt trong MỘT lời gọi. Next xếp hàng server action tuần tự, nên
 * `Promise.all` ở phía client sẽ chạy từng cái một và rất chậm — gộp ở đây.
 */
export const approveInsights = createAction(ApproveBatchInput, async (input) => {
  const res = await api.post<{ approved: number; skipped: number }>(
    "/admin/insights/approve-batch",
    { ids: input.ids },
  );
  revalidatePath(PATH);
  return res;
});

/**
 * Chạy phân tích ngay. Backend chạy ĐỒNG BỘ (dù trả 202) nên action này có thể
 * mất vài chục giây khi có nhiều ô đạt ngưỡng — nút gọi nó phải khoá lúc chờ.
 */
export const runAnalysis = createAction(AnalyzeInput, async (input) => {
  const res = await api.post<{
    analyzed: number;
    eligible: number;
    created: number;
    failures: string[];
    /** Số gợi ý backend TỰ GỠ lượt này vì chạy đủ lâu mà không giảm lỗi (spec §5). */
    autoRetired: number;
  }>("/admin/insights/analyze", { procedureId: input.procedureId });
  revalidatePath(PATH);
  return res;
});
