"use server";

import { revalidatePath } from "next/cache";

import { createAction } from "@/lib/action";
import { ApiError, api } from "@/lib/api";
import { requireSession } from "@/lib/session";

import {
  DryRunInput,
  type DryRunResult,
  PolicyDraftInput,
  PublishInput,
  RetractInput,
  UpdatePolicyInput,
} from "./schema";

/**
 * Mọi action ghi đều GỌI BACKEND, không tự `db.update`.
 *
 * Chốt chặn lúc xuất bản (bắt buộc trích dẫn điều khoản, bắt buộc người duyệt,
 * điều kiện chạm thuộc tính nhạy cảm cần hai người) nằm ở `PolicyAdminService`.
 * Portal ghi thẳng DB = mở một đường vòng qua mọi chốt.
 *
 * LƯU Ý BẢO MẬT: server action là endpoint POST công khai — client gọi thẳng
 * được. Chốt chặn THẬT nằm ở backend (nhóm route `/policies` bọc trong
 * `Depends(require_admin)`). `requireSession()` ở đây là lớp thứ hai cho ĐÚNG
 * trải nghiệm: hết phiên thì đá về trang đăng nhập ngay, thay vì để cán bộ soạn
 * xong cả biểu mẫu rồi nhận về một dòng "Có lỗi xảy ra" từ cái 401.
 */

/**
 * Backend từ chối vì lý do NGHIỆP VỤ (thiếu trích dẫn, thiếu người duyệt…) thì
 * thông báo đó phải tới được người dùng nguyên văn — nó chính là hướng dẫn sửa.
 * `createAction` nuốt exception thành câu chung chung, nên bọc riêng ở đây.
 */
type Outcome<T> = { ok: true; data: T } | { ok: false; message: string };

async function call<T>(fn: () => Promise<T>): Promise<Outcome<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (err) {
    if (err instanceof ApiError) return { ok: false, message: err.message };
    throw err;
  }
}

type PolicyResponse = { slug: string; status: string; version: number };

export const createPolicy = createAction(PolicyDraftInput, async (input) => {
  await requireSession();
  const out = await call(() => api.post<PolicyResponse>("/policies", input));
  if (out.ok) revalidatePath("/chinh-sach");
  return out;
});

export const updatePolicy = createAction(UpdatePolicyInput, async ({ slug, ...changes }) => {
  const out = await call(() => api.patch<PolicyResponse>(`/policies/${slug}`, changes));
  if (out.ok) {
    revalidatePath("/chinh-sach");
    revalidatePath(`/chinh-sach/${slug}`);
  }
  return out;
});

export const publishPolicy = createAction(PublishInput, async ({ slug, ...body }) => {
  const out = await call(() => api.post<PolicyResponse>(`/policies/${slug}/publish`, body));
  if (out.ok) {
    revalidatePath("/chinh-sach");
    revalidatePath(`/chinh-sach/${slug}`);
  }
  return out;
});

export const retractPolicy = createAction(RetractInput, async ({ slug, reason }) => {
  const out = await call(() => api.post<PolicyResponse>(`/policies/${slug}/retract`, { reason }));
  if (out.ok) {
    revalidatePath("/chinh-sach");
    revalidatePath(`/chinh-sach/${slug}`);
  }
  return out;
});

/** "Xem thử ai sẽ nhận" — chạy được cả khi còn là bản nháp, và phải chạy TRƯỚC khi xuất bản. */
export const dryRunPolicy = createAction(DryRunInput, async ({ slug, asOf }) =>
  call(() => api.post<DryRunResult>(`/policies/${slug}/dry-run`, { asOf })),
);
