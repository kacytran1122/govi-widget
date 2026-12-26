import "server-only";

import { ApiError, api } from "@/lib/api";

import type { Status, Vocabulary } from "./schema";

/** Envelope phân trang chung của backend. */
type Page<T> = { items: T[]; total: number; offset: number; limit: number };

export type PolicyRow = {
  slug: string;
  title: string;
  issuer: string;
  docNo: string;
  status: Status;
  version: number;
  sensitivity: string;
  deadline: string | null;
  reviewedBy: string | null;
  /** ISO 8601 — JSON không có kiểu ngày, đây là CHUỖI chứ không phải `Date`. */
  updatedAt: string;
};

/** Một chính sách đầy đủ — nội dung trang chi tiết. Ngày tháng đều là chuỗi ISO. */
export type PolicyDetail = PolicyRow & {
  kind: string;
  effectiveFrom: string | null;
  benefitPlain: string;
  summaryPlain: string;
  predicate: Record<string, unknown>;
  linkedProcedures: unknown[];
  citations: unknown[];
  minCohortSize: number;
  confidence: number | null;
  sourceText: string | null;
  sourceUrl: string | null;
  /** Điều kiện AI chưa ánh xạ được sang từ vựng — còn mục nào là cấm xuất bản. */
  unmappedConditions: string[];
  reviewedAt: string | null;
  secondReviewedBy: string | null;
  retractReason: string | null;
  createdAt: string;
};

/**
 * Danh sách cho màn quản trị.
 *
 * `limit=200` chứ không phân trang thật: danh sách chính sách đếm bằng chục, và
 * bảng ở màn này GOM NHÓM theo trạng thái nên nó cần cả tập trong tay để đếm
 * từng nhóm — phân trang sẽ làm mấy ô số liệu đầu trang sai.
 */
export async function listPolicies(): Promise<PolicyRow[]> {
  return (await api.get<Page<PolicyRow>>("/policies?limit=200")).items;
}

/**
 * Một chính sách theo slug, `null` nếu không có.
 *
 * Trả `null` chứ không để `ApiError` 404 nổ lên: trang chi tiết dựa vào đó để
 * gọi `notFound()`. Chỉ nuốt ĐÚNG 404 — mọi lỗi khác (backend chết, 401) phải
 * nổi lên, vì hiện "không tìm thấy chính sách" trong khi thật ra là mất kết nối
 * thì đánh lừa cán bộ.
 */
export async function getPolicy(slug: string): Promise<PolicyDetail | null> {
  try {
    return await api.get<PolicyDetail>(`/policies/${encodeURIComponent(slug)}`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

/**
 * Từ vựng thuộc tính cho bộ chọn điều kiện.
 *
 * Lấy từ backend chứ KHÔNG chép tay sang TypeScript: hai bản sẽ lệch nhau, và
 * lệch từ vựng nghĩa là cán bộ soạn ra điều kiện mà backend từ chối lưu. Nguồn
 * sự thật là `app/services/radar/vocabulary.py`.
 */
export async function getVocabulary(): Promise<Vocabulary> {
  return api.get<Vocabulary>("/radar/vocabulary");
}
