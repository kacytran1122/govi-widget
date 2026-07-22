"use server";

import { revalidatePath } from "next/cache";

import { createAction } from "@/lib/action";
import { api } from "@/lib/api";
import { requireSession } from "@/lib/session";

import { getSubmission } from "./queries";
import { LoadInput, ReviewInput, UpdateStatusInput } from "./schema";

/**
 * ─── KHUÔN MẪU SERVER ACTION ────────────────────────────────────────────────
 * Mọi action trong dự án viết theo đúng khuôn này:
 *   1. `"use server"` ở đầu file (file này chỉ chứa action, không chứa gì khác).
 *   2. Bọc bằng `createAction(schema, handler)` — tự validate + chuẩn hoá lỗi.
 *   3. Kiểm phiên NGAY TRONG handler, trước khi làm bất cứ việc gì.
 *   4. Gọi API backend, không tự ghi DB.
 *   5. `revalidatePath` sau khi ghi, để danh sách trên màn hình tự cập nhật.
 *
 * LƯU Ý BẢO MẬT: server action là một endpoint POST công khai — client gọi thẳng
 * được, không dựa vào việc "nút bị ẩn ở UI" được. Chốt chặn THẬT nằm ở backend
 * (`PATCH /submissions/{id}` đòi role admin, kiểm chữ ký RS256 tại chỗ).
 * `requireSession()` ở đây là lớp thứ hai cho ĐÚNG trải nghiệm: hết phiên thì đá
 * thẳng về trang đăng nhập, thay vì để cán bộ nhìn "Có lỗi xảy ra" — câu mà
 * `createAction` sinh ra khi nuốt cái 401.
 *
 * LƯU Ý: client gọi action tuần tự (Next xếp hàng từng cái một) — cần làm nhiều
 * việc song song thì làm bên trong MỘT action, đừng `Promise.all` ở phía client.
 */
export const updateSubmissionStatus = createAction(UpdateStatusInput, async (input) => {
  await requireSession();

  const row = await api.patch<{ id: string; status: string }>(`/submissions/${input.id}`, {
    status: input.status,
  });

  revalidatePath("/ho-so");
  return row;
});

/**
 * Cán bộ duyệt / từ chối hồ sơ.
 *
 * KHÔNG gửi tên người duyệt lên — backend lấy từ phiên. Server action là endpoint
 * POST công khai, client gọi thẳng được, nên bất cứ thứ gì client khai về danh
 * tính đều bịa được. Đây là lý do `ReviewInput` không có trường `reviewedBy`.
 */
export const reviewSubmission = createAction(ReviewInput, async ({ id, decision, note }) => {
  await requireSession();

  const row = await api.post<{ id: string; status: string }>(`/submissions/${id}/review`, {
    decision,
    note,
  });

  revalidatePath("/ho-so");
  return row;
});

/**
 * Nạp chi tiết MỘT hồ sơ cho drawer duyệt.
 *
 * Vì sao là action chứ không nạp sẵn cùng danh sách: chi tiết chứa `values` —
 * đúng những gì người dân gõ vào form. Nạp trước cho cả 50 dòng là đẩy dữ liệu
 * cá nhân của 50 người xuống trình duyệt cho một cái bảng chỉ vẽ tên và trạng
 * thái. Chỉ hồ sơ nào cán bộ thật sự mở mới đi qua mạng.
 *
 * Action ĐỌC nên không `revalidatePath`. Vẫn parse input: server action là
 * endpoint POST công khai, `id` đi thẳng vào đường gọi backend nên không được tin.
 */
export const loadSubmission = createAction(LoadInput, async ({ id }) => {
  await requireSession();
  return getSubmission(id);
});
