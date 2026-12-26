import "server-only";

import { api } from "@/lib/api";

import type { Status } from "./schema";

/** Envelope phân trang chung của backend. */
type Page<T> = { items: T[]; total: number; offset: number; limit: number };

export type SubmissionRow = {
  id: string;
  procedureId: string;
  citizenName: string | null;
  status: Status;
  /** ISO 8601 — JSON không có kiểu ngày, đây là CHUỖI chứ không phải `Date`. */
  updatedAt: string;
  /**
   * SỐ ĐẾM cảnh báo AI, không phải nội dung. Câu chữ của Issue hay trích lại
   * chính giá trị người dân khai, nên nó chỉ có ở màn chi tiết.
   */
  aiErrorCount: number;
  aiWarningCount: number;
  /** `false` = AI hỏng lúc nộp. Khác hẳn "0 lỗi" — chưa ai soát thì cán bộ phải biết. */
  aiScanned: boolean;
};

/** Một cảnh báo AI — cùng hình dạng `Issue` của backend và extension. */
export type Issue = {
  fieldId: string | null;
  severity: "error" | "warning" | "info";
  code?: string | null;
  message: string;
  fix?: string | null;
  citation?: { text: string; url?: string } | null;
};

export type SubmissionDocument = {
  id: string;
  fieldId: string;
  fileName: string;
  mime: string;
  size: number;
};

export type SubmissionDetail = SubmissionRow & {
  values: Record<string, string>;
  aiIssues: Issue[] | null;
  aiScannedAt: string | null;
  documents: SubmissionDocument[];
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  overrodeAiIssues: boolean;
  createdAt: string;
};

/** Một hồ sơ đầy đủ — chỉ gọi khi cán bộ thật sự mở nó ra để duyệt. */
export async function getSubmission(id: string): Promise<SubmissionDetail> {
  return api.get<SubmissionDetail>(`/submissions/${id}`);
}

/**
 * Danh sách hồ sơ mới nhất.
 *
 * Backend CỐ Ý không trả cột `values` (dữ liệu người dân điền) trong danh sách:
 * không có lý do gì để kéo nó ra rồi đẩy xuống client cho một cái bảng chỉ hiện
 * tên với trạng thái. Cắt ngay ở nguồn thì không client nào lỡ để lộ.
 */
export async function listSubmissions(limit = 50): Promise<SubmissionRow[]> {
  return (await api.get<Page<SubmissionRow>>(`/submissions?limit=${limit}`)).items;
}
