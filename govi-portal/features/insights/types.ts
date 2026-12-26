/**
 * Kiểu dữ liệu gợi ý tại chỗ — khớp `InsightAdminRead` bên `govi-backend`
 * (`app/schemas/insights.py`). Xem docs/insight-spec.md §1.1.
 *
 * Kiểu viết tay theo response của API — portal không sinh type từ schema DB nữa
 * (không còn kết nối DB nào để sinh). Backend đổi cột thì sửa file này cho khớp.
 */

import type { PillTone } from "@/components/ui";

export const INSIGHT_STATUSES = ["draft", "approved", "rejected", "retired"] as const;
export type InsightStatus = (typeof INSIGHT_STATUSES)[number];

/** Giọng "cán bộ đang làm gì với nó", không đọc theo tên kỹ thuật. */
export const STATUS_LABELS: Record<InsightStatus, string> = {
  draft: "Chờ duyệt",
  approved: "Đang phát sóng",
  rejected: "Đã từ chối",
  retired: "Đã gỡ",
};

/**
 * Tông màu cho `<Pill>` — KHÔNG phải mã màu của `<Tag>` antd.
 *
 * Dùng `Pill` chứ không `Tag` là chủ ý của hệ thiết kế (xem docstring
 * `components/ui/pill.tsx`): trong bảng nhiều dòng, tag có viền tạo thêm một
 * lưới đường kẻ thứ hai chồng lên lưới của bảng. Nền nhạt + chữ đậm màu đọc
 * nhanh hơn mà im hơn. Module `policies` đã theo khuôn này từ đầu.
 */
export const STATUS_TONES: Record<InsightStatus, PillTone> = {
  draft: "warning",
  approved: "success",
  rejected: "danger",
  retired: "neutral",
};

export type Citation = { text: string; url: string | null };

/**
 * Bằng chứng thống kê dẫn tới gợi ý. Cán bộ cần thấy để phán đoán có duyệt
 * hay không — người dân KHÔNG bao giờ thấy phần này.
 */
export type Evidence = {
  sessionsAnalyzed?: number;
  p90DwellMs?: number;
  avgEditCount?: number;
  repeatEditRate?: number;
  errorRate?: number;
  abandonRate?: number;
  topErrorCode?: string | null;
  windowDays?: number;
  errorCodes?: Record<string, number>;
};

export type Insight = {
  id: string;
  procedureId: string;
  fieldId: string;
  status: InsightStatus;

  /** Dòng số liệu — do SQL sinh, KHÔNG sửa được (spec §1.3). */
  statPrefix: string;
  body: string;
  examples: string[];
  warning: string | null;
  relatedFieldId: string | null;
  citation: Citation | null;
  triggerIdleMs: number;

  evidence: Evidence;
  model: string;
  generatedAt: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdAt: string | null;
  updatedAt: string | null;
};

/**
 * Kết quả đo holdout của một gợi ý đang phát sóng — khớp `InsightEffectiveness`
 * bên backend. Xem docs/insight-spec.md §5.
 *
 * `enoughSample=false` thì **KHÔNG được hiện phần trăm**: con số rút từ vài phiên
 * trông y hệt bằng chứng nhưng không phải. Ghi thẳng "chưa đủ dữ liệu".
 */
export type EffectArm = {
  sessions: number;
  errorRate: number;
  abandonRate: number;
};

export type Effectiveness = {
  shown: EffectArm;
  held: EffectArm;
  enoughSample: boolean;
  /** Âm = nhóm thấy callout ít lỗi hơn = gợi ý đang cứu người. */
  errorDelta: number | null;
  abandonDelta: number | null;
  /**
   * Xác suất thấy chênh lệch này nếu gợi ý thật ra chẳng làm gì.
   * `null` khi một nhánh rỗng hoặc hai nhánh giống hệt nhau.
   */
  pValue: number | null;
  /**
   * `errorDelta` có phân biệt được với nhiễu không — đủ mẫu VÀ qua kiểm định.
   *
   * **`false` thì KHÔNG được diễn giải dấu của `errorDelta`.** Nhánh đối chứng
   * chỉ vài chục phiên, nên chênh lệch 60% xảy ra khá thường xuyên hoàn toàn do
   * ngẫu nhiên — đã gặp thật một ca như vậy.
   */
  significant: boolean;
  /** Còn thiếu bao nhiêu phiên đối chứng nữa mới đủ ngưỡng. `null` = đã đủ. */
  heldSessionsNeeded: number | null;
};

export type InsightPage = {
  items: Insight[];
  total: number;
  offset: number;
  limit: number;
};

export type InsightStats = {
  draft: number;
  approved: number;
  rejected: number;
  retired: number;
};
