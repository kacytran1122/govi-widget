import "server-only";

import { api } from "@/lib/api";

import type {
  DailyPoint,
  ErrorBreakdown,
  EventMix,
  FieldDetail,
  FieldErrorMatrix,
  FieldFriction,
  FunnelStep,
  OverviewStats,
  ProcedureHealth,
  RangeKey,
} from "./types";

/**
 * Truy vấn đọc cho dashboard Form Health — TOÀN BỘ đi qua API `govi-backend`.
 *
 * Trước đây file này tự viết SQL Drizzle rồi hậu xử lý bằng JS (Friction Score,
 * bù ngày trống, cắt top-N, gộp đuôi thành "khác"). Giờ tất cả nằm ở backend,
 * cạnh dữ liệu: một công thức, một nguồn sự thật, và portal hay bất kỳ client nào
 * khác cũng thấy đúng cùng con số. Các hàm ở đây chỉ còn là lớp gọi mỏng.
 *
 * Shape trả về KHÔNG đổi — vẫn đúng `./types.ts`, backend trả sẵn camelCase.
 *
 * `range` truyền nguyên literal `RangeKey` ("7d" | "30d" | "90d"): backend giữ
 * bảng mốc thời gian, portal không tự quy đổi ra số ngày nữa — hai bên cùng quy
 * đổi là hai bên lệch nhau lúc nào không hay.
 *
 * `api` đã mặc định `cache: "no-store"` — số liệu quản trị mà cache thì cán bộ
 * đổi khoảng thời gian xong vẫn thấy bảng cũ.
 */

const BASE = "/admin/form-health";

/** Số liệu 4 ô đầu trang tổng quan, kèm biến động so với kỳ liền trước. */
export async function getOverviewStats(range: RangeKey): Promise<OverviewStats> {
  return api.get<OverviewStats>(`${BASE}/overview?range=${range}`);
}

/** Field gây rối nhất — xếp theo lỗi rồi tới bỏ cuộc. */
export async function getFieldFriction(
  range: RangeKey,
  limit = 8,
): Promise<FieldFriction[]> {
  return api.get<FieldFriction[]>(`${BASE}/field-friction?range=${range}&limit=${limit}`);
}

/** Bảng xếp hạng thủ tục theo Friction Score (0–100, càng cao càng rắc rối). */
export async function getProcedureHealth(
  range: RangeKey,
  limit = 8,
): Promise<ProcedureHealth[]> {
  return api.get<ProcedureHealth[]>(`${BASE}/procedure-health?range=${range}&limit=${limit}`);
}

/** Lỗi phổ biến toàn hệ thống — để biết nên sửa luật/label nào trước. */
export async function getErrorBreakdown(
  range: RangeKey,
  limit = 6,
): Promise<ErrorBreakdown[]> {
  return api.get<ErrorBreakdown[]>(`${BASE}/error-breakdown?range=${range}&limit=${limit}`);
}

/* ══════════════════════ Truy vấn cho biểu đồ & drawer ══════════════════════ */

/**
 * Diễn biến theo ngày. Ngày trống vẫn có mặt với giá trị 0 (backend bù) — nếu bỏ
 * đi, đường sẽ nối thẳng qua khoảng lặng và bịa ra một xu hướng không có thật.
 */
export async function getDailySeries(range: RangeKey): Promise<DailyPoint[]> {
  return api.get<DailyPoint[]>(`${BASE}/daily-series?range=${range}`);
}

/**
 * Phễu chuyển đổi, đếm theo PHIÊN chứ không theo sự kiện. Thứ tự các bậc là CÓ
 * NGHĨA — nhận nguyên thứ tự backend trả, không sắp lại.
 */
export async function getFunnel(range: RangeKey): Promise<FunnelStep[]> {
  return api.get<FunnelStep[]>(`${BASE}/funnel?range=${range}`);
}

/** Cơ cấu theo loại sự kiện. Backend đã gộp phần đuôi vào lát "khac". */
export async function getEventMix(range: RangeKey): Promise<EventMix[]> {
  return api.get<EventMix[]>(`${BASE}/event-mix?range=${range}`);
}

/**
 * Lưới ô-nhập × mã-lỗi. Backend đã cắt còn các ô nhập và mã lỗi nổi bật nhất:
 * quá ngần ấy lớp thì các bậc màu cạnh nhau không còn phân biệt được.
 */
export async function getFieldErrorMatrix(range: RangeKey): Promise<FieldErrorMatrix> {
  return api.get<FieldErrorMatrix>(`${BASE}/field-error-matrix?range=${range}`);
}

/**
 * Toàn bộ số liệu của MỘT ô nhập — nội dung drawer.
 *
 * Tham số ở đây là snake_case (khác các endpoint trên) vì chúng là query param
 * tự do chứ không phải enum, và phải ENCODE: `fieldId` là chuỗi tự do lấy từ
 * `forms.js` của extension, không có gì bảo đảm nó an toàn với URL.
 */
export async function getFieldDetail(
  procedureId: string,
  fieldId: string,
  range: RangeKey,
): Promise<FieldDetail> {
  const params = new URLSearchParams({
    procedure_id: procedureId,
    field_id: fieldId,
    range,
  });
  return api.get<FieldDetail>(`${BASE}/field-detail?${params}`);
}
