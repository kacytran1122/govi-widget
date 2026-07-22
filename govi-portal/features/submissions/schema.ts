import { z } from "zod";

/**
 * Trạng thái hồ sơ — khớp cột `submissions.status` bên `govi-backend`
 * (ràng buộc thật là CHECK `ck_submissions_status` dưới DB).
 *
 *     draft ──→ validated ──→ submitted ──┬──→ approved
 *                                         └──→ rejected
 *
 * Ba cái đầu do luồng người dân đặt; hai cái cuối là quyết định của cán bộ và
 * CHỈ đặt được qua `POST /submissions/{id}/review` — không sửa bằng ô Select.
 */
export const STATUSES = ["draft", "validated", "submitted", "approved", "rejected"] as const;
export type Status = (typeof STATUSES)[number];

/** Trạng thái cán bộ được phép gán tay. Duyệt/từ chối đi đường riêng vì có dấu vết. */
export const EDITABLE_STATUSES = ["draft", "validated", "submitted"] as const;

export const STATUS_LABELS: Record<Status, string> = {
  draft: "Nháp",
  validated: "Đã soát",
  submitted: "Đã nộp",
  approved: "Đã duyệt",
  rejected: "Từ chối",
};

export const ReviewInput = z.object({
  id: z.uuid("ID hồ sơ không hợp lệ"),
  decision: z.enum(["approved", "rejected"]),
  note: z.string().trim().max(1000).optional(),
});

export type ReviewInput = z.infer<typeof ReviewInput>;

export const UpdateStatusInput = z.object({
  id: z.uuid("ID hồ sơ không hợp lệ"),
  status: z.enum(STATUSES),
});

export type UpdateStatusInput = z.infer<typeof UpdateStatusInput>;

export const LoadInput = z.object({ id: z.uuid("ID hồ sơ không hợp lệ") });
export type LoadInput = z.infer<typeof LoadInput>;
