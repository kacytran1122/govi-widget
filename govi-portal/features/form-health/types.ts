/** Kiểu dùng chung của tính năng Form Health. Xem `govi/docs/telemetry-spec.md`. */

/** 7 event-type v1 (spec §1.2). */
export const EVENT_TYPES = [
  "form_open",
  "field_dwell",
  "hint_open",
  "validate_run",
  "field_error",
  "field_abandon",
  "form_handoff",
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

/** Khoảng thời gian phân tích — chỉ cho chọn vài mốc để query luôn có index. */
export const RANGES = {
  "7d": { label: "7 ngày qua", days: 7 },
  "30d": { label: "30 ngày qua", days: 30 },
  "90d": { label: "90 ngày qua", days: 90 },
} as const;

export type RangeKey = keyof typeof RANGES;

/** Một chỉ số kèm biến động so với kỳ liền trước. */
export type Metric = {
  value: number;
  /**
   * Biến động tương đối so với kỳ trước (vd `0.032` = tăng 3,2%).
   * `null` khi kỳ trước không có dữ liệu — chia cho 0 thì không nói lên điều gì.
   */
  delta: number | null;
};

/** Số liệu đầu trang tổng quan. */
export type OverviewStats = {
  /** Phiên form = distinct session_id có `form_open` (spec: denominator). */
  sessions: Metric;
  /** Phiên có `form_handoff` ÷ phiên có `form_open`. `value` là tỉ lệ 0–1. */
  completionRate: Metric;
  /** Tổng `field_error` trong khoảng. */
  errors: Metric;
  /** Số thủ tục có phát sinh hoạt động. */
  procedures: Metric;
};

/** Một dòng "field gây rối" — xếp hạng theo số lỗi + số lần bỏ cuộc. */
export type FieldFriction = {
  procedureId: string;
  fieldId: string;
  errors: number;
  abandons: number;
  /** Lỗi hay gặp nhất ở field này. */
  topErrorCode: string | null;
  /** Thời gian trung bình người dân dừng ở field (ms). */
  avgDwellMs: number | null;
};

/** Một dòng thủ tục trong bảng xếp hạng. */
export type ProcedureHealth = {
  procedureId: string;
  sessions: number;
  completionRate: number;
  errors: number;
  /**
   * Friction Score 0–100 — càng CAO càng rắc rối. Tổng hợp từ tỉ lệ chưa hoàn tất,
   * số lỗi/phiên và số lần bỏ cuộc/phiên. Công thức ở `queries.ts:frictionScore`.
   */
  frictionScore: number;
};

/** Lỗi phổ biến toàn hệ thống. */
export type ErrorBreakdown = {
  errorCode: string;
  count: number;
  /** Tỉ lệ trên tổng số lỗi, 0–1. */
  share: number;
};

/** Một ngày trong chuỗi thời gian. Ngày không có dữ liệu vẫn có mặt, giá trị 0. */
export type DailyPoint = {
  /** `YYYY-MM-DD` theo giờ server. */
  day: string;
  sessions: number;
  handoffs: number;
  errors: number;
};

/**
 * Một bậc của phễu chuyển đổi. Thứ tự các bậc là CÓ NGHĨA — đổi chỗ là sai.
 */
export type FunnelStep = {
  key: "form_open" | "validate_run" | "form_handoff";
  /** Số PHIÊN (distinct session) chạm tới bậc này, không phải số sự kiện. */
  sessions: number;
};

/** Tỉ trọng theo loại sự kiện — cho vòng khuyên cơ cấu. */
export type EventMix = {
  type: EventType | string;
  count: number;
};

/**
 * Lưới ô-nhập × mã-lỗi. Chỉ giữ các ô nhập và mã lỗi nổi bật, phần đuôi bị cắt
 * — quá ~7 lớp màu thì các bậc cạnh nhau nhoè, lúc ấy bảng số liệu mới đúng.
 */
export type FieldErrorMatrix = {
  fields: { key: string; procedureId: string; fieldId: string; total: number }[];
  errorCodes: string[];
  cells: { field: string; errorCode: string; count: number }[];
};

/** Chi tiết một ô nhập — nội dung của drawer khi bấm vào. */
export type FieldDetail = {
  procedureId: string;
  fieldId: string;
  /** Số sự kiện theo từng loại. */
  eventCounts: { type: string; count: number }[];
  /** Lỗi của riêng ô này, xếp giảm dần. */
  errors: ErrorBreakdown[];
  /** Số phiên có chạm vào ô này. */
  sessions: number;
  avgDwellMs: number | null;
  avgEditCount: number | null;
  abandons: number;
  /** Diễn biến số lỗi theo ngày của riêng ô này. */
  daily: { day: string; errors: number }[];
};
