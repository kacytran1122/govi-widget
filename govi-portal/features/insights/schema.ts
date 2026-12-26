import { z } from "zod";

// Không có `reviewedBy` ở đây nữa: người duyệt lấy từ PHIÊN ĐĂNG NHẬP, do backend
// ghi vào bản ghi. Client không được phép nói mình là ai — xem `actions.ts`.

const Patch = z.object({
  body: z.string().trim().max(300, "Tối đa 300 ký tự").optional(),
  examples: z.array(z.string().trim().max(40)).max(5).optional(),
  warning: z.string().trim().max(300).optional(),
});

export const ApproveInput = z.object({
  id: z.uuid("ID gợi ý không hợp lệ"),
  reviewNote: z.string().trim().max(500).optional(),
  patch: Patch.optional(),
});
export type ApproveInput = z.infer<typeof ApproveInput>;

export const RejectInput = z.object({
  id: z.uuid("ID gợi ý không hợp lệ"),
  // Từ chối bị NHỚ VĨNH VIỄN (job không sinh lại ô đó) — bắt buộc để lại dấu
  // vết vì sao, cho người sau đọc được.
  reviewNote: z.string().trim().min(1, "Từ chối phải kèm lý do").max(500),
});
export type RejectInput = z.infer<typeof RejectInput>;

export const RetireInput = z.object({
  id: z.uuid("ID gợi ý không hợp lệ"),
  reviewNote: z.string().trim().max(500).optional(),
});
export type RetireInput = z.infer<typeof RetireInput>;

export const ApproveBatchInput = z.object({
  ids: z.array(z.uuid()).min(1, "Chưa chọn gợi ý nào"),
});
export type ApproveBatchInput = z.infer<typeof ApproveBatchInput>;

export const AnalyzeInput = z.object({
  procedureId: z.string().trim().max(64).optional(),
});
export type AnalyzeInput = z.infer<typeof AnalyzeInput>;
