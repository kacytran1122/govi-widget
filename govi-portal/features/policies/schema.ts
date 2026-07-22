import { z } from "zod";

import type { PillTone } from "@/components/ui";

/** Vòng đời chính sách — khớp cột `policies.status` bên `govi-backend`. */
export const STATUSES = ["draft", "approved", "published", "retracted"] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_LABELS: Record<Status, string> = {
  draft: "Nháp",
  approved: "Đã duyệt",
  published: "Đang áp dụng",
  retracted: "Đã thu hồi",
};

export const STATUS_COLORS: Record<Status, string> = {
  draft: "default",
  approved: "blue",
  published: "green",
  retracted: "red",
};

/** Tông màu cho `Pill` — nhãn mềm không viền theo Figma node 237:2628. */
export const STATUS_TONES: Record<Status, PillTone> = {
  draft: "neutral",
  approved: "info",
  published: "success",
  retracted: "danger",
};

export const SENSITIVITY_LABELS = {
  normal: "Thường",
  elevated: "Nhạy cảm - cần hai người duyệt",
} as const;

/** ── Hình dạng điều kiện thụ hưởng (khớp `predicate.py` bên backend) ────── */

export type Combinator = "all" | "any";

export const COMBINATOR_LABELS: Record<Combinator, string> = {
  all: "Thoả TẤT CẢ điều kiện dưới đây",
  any: "Thoả MỘT TRONG các điều kiện dưới đây",
};

/** Nhãn ngắn cho nút chọn hai bậc — câu đầy đủ ở `COMBINATOR_LABELS` hiện làm chú thích. */
export const COMBINATOR_SHORT: Record<Combinator, string> = {
  all: "Thoả TẤT CẢ",
  any: "Thoả MỘT TRONG",
};

/** Một điều kiện lá, dạng phẳng để dựng giao diện. */
export type Condition = {
  attr: string;
  op: string;
  /** `between` dùng 2 giá trị; `has` không dùng giá trị nào. */
  values: (string | number)[];
  /** Câu giải thích hiện trên thẻ của người dân: "vì sao bạn thấy thẻ này". */
  because: string;
};

export type AttributeInfo = {
  name: string;
  kind: "number" | "text" | "bool" | "text_list";
  label: string;
  sensitivity: "normal" | "locked";
  note: string | null;
  operators: string[];
};

export type Vocabulary = {
  attributes: AttributeInfo[];
  operators: { op: string; label: string }[];
};

/** ── Input của server action ───────────────────────────────────────────── */

const CitationInput = z.object({
  text: z.string().min(1, "Phải ghi rõ điều/khoản"),
  url: z.string().optional(),
});

const ProcedureInput = z.object({
  maThuTuc: z.string().optional(),
  label: z.string().min(1),
  url: z.string().min(1),
});

const optionalDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày phải dạng yyyy-mm-dd")
  .optional()
  .or(z.literal("").transform(() => undefined));

export const PolicyDraftInput = z.object({
  slug: z
    .string()
    .min(3, "Mã quá ngắn")
    .regex(/^[a-z0-9_]+$/, "Mã chỉ gồm chữ thường, số và dấu gạch dưới"),
  title: z.string().min(1, "Chưa có tên chính sách"),
  issuer: z.string().min(1, "Chưa có cơ quan ban hành"),
  docNo: z.string().min(1, "Chưa có số hiệu văn bản"),
  benefitPlain: z.string().min(1, "Chưa mô tả quyền lợi"),
  summaryPlain: z.string().default(""),
  effectiveFrom: optionalDate,
  deadline: optionalDate,
  predicate: z.record(z.string(), z.unknown()),
  citations: z.array(CitationInput).default([]),
  linkedProcedures: z.array(ProcedureInput).default([]),
  sensitivity: z.enum(["normal", "elevated"]).default("normal"),
  sourceText: z.string().optional(),
  sourceUrl: z.string().optional(),
  unmappedConditions: z.array(z.string()).default([]),
});
export type PolicyDraftInput = z.infer<typeof PolicyDraftInput>;

export const UpdatePolicyInput = PolicyDraftInput.partial().extend({
  slug: z.string().min(1),
});
export type UpdatePolicyInput = z.infer<typeof UpdatePolicyInput>;

export const PublishInput = z.object({
  slug: z.string().min(1),
  reviewedBy: z.string().min(1, "Phải ghi tên người duyệt chịu trách nhiệm"),
  secondReviewedBy: z.string().optional(),
});
export type PublishInput = z.infer<typeof PublishInput>;

export const RetractInput = z.object({
  slug: z.string().min(1),
  reason: z.string().min(1, "Thu hồi phải nêu lý do - để còn truy vết về sau"),
});
export type RetractInput = z.infer<typeof RetractInput>;

export const DryRunInput = z.object({
  slug: z.string().min(1),
  asOf: optionalDate,
});
export type DryRunInput = z.infer<typeof DryRunInput>;

export type DryRunSample = {
  citizenId: string;
  label: string;
  verdict: "match" | "no_match" | "insufficient_data";
  why: string[];
};

export type DryRunResult = {
  samples: DryRunSample[];
  matchCount: number;
  insufficientCount: number;
};

export const VERDICT_LABELS: Record<DryRunSample["verdict"], string> = {
  match: "Sẽ nhận thẻ",
  no_match: "Không thuộc diện",
  insufficient_data: "Thiếu dữ liệu để xét",
};

export const VERDICT_TONES: Record<DryRunSample["verdict"], PillTone> = {
  match: "success",
  no_match: "neutral",
  insufficient_data: "warning",
};
