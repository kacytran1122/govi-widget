import "server-only";

import { cookies } from "next/headers";

import { env } from "@/lib/env";
import { ACCESS_COOKIE } from "@/lib/session-cookies";

/**
 * Client gọi backend FastAPI — ĐƯỜNG DUY NHẤT portal lấy dữ liệu.
 *
 * VÌ SAO PORTAL KHÔNG NÓI CHUYỆN VỚI POSTGRES: chốt chặn lúc xuất bản chính sách
 * (phải có trích dẫn điều khoản, phải có người duyệt, điều kiện chạm thuộc tính
 * nhạy cảm thì cần hai người) nằm ở `PolicyAdminService` bên backend. Portal ghi
 * thẳng DB là mở một đường vòng qua mọi chốt — mà chốt ở đây chính là ranh giới
 * giữa "AI đề xuất" và "Nhà nước tuyên bố".
 *
 * ĐỌC cũng đi qua đây nốt. Trước kia portal đọc thẳng Neon bằng Drizzle, nghĩa là
 * mọi phép tính (Friction Score, phân trang, cắt cột chứa dữ liệu người dân) tồn
 * tại hai bản — một ở SQL của portal, một ở Python của backend — và hai bản đó
 * lệch nhau. Giờ chỉ còn một: portal là client, không phải nửa cái backend.
 */

/** Lỗi backend trả về CÓ Ý NGHĨA với người dùng — phải hiện nguyên văn lên màn hình. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type ErrorBody = { error?: { code?: string; message?: string } };

export type ApiInit = RequestInit & {
  /**
   * `false` cho hai trường hợp: đăng nhập (chưa có token) và `/auth/me` (tự
   * truyền token qua `token`). Mặc định `true` — mọi lời gọi khác tự đính token
   * của phiên, để không ai phải nhớ đính tay và không route nào lỡ đi trần.
   */
  auth?: boolean;
  /** Token truyền tay, dùng khi cookie chưa/không đọc được từ ngữ cảnh gọi. */
  token?: string;
};

export async function apiFetch<T>(path: string, init?: ApiInit): Promise<T> {
  const { auth = true, token, ...rest } = init ?? {};

  const bearer = token ?? (auth ? ((await cookies()).get(ACCESS_COOKIE)?.value ?? null) : null);

  const res = await fetch(`${env.GOVI_API_URL}${path}`, {
    ...rest,
    headers: {
      "Content-Type": "application/json",
      ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
      ...rest.headers,
    },
    // Dữ liệu quản trị luôn phải tươi — không cache.
    cache: "no-store",
  });

  if (!res.ok) {
    let body: ErrorBody = {};
    try {
      body = (await res.json()) as ErrorBody;
    } catch {
      // Backend chết hẳn hoặc trả HTML — giữ thông báo mặc định bên dưới.
    }
    throw new ApiError(
      body.error?.message ?? `Backend trả lỗi ${res.status}.`,
      res.status,
      body.error?.code ?? "unknown",
    );
  }

  // 204 (đăng xuất, xoá) không có thân — gọi res.json() sẽ ném vì chuỗi rỗng
  // không phải JSON hợp lệ.
  if (res.status === 204) return undefined as T;

  return (await res.json()) as T;
}

export const api = {
  get: <T,>(path: string) => apiFetch<T>(path),
  post: <T,>(path: string, body: unknown) =>
    apiFetch<T>(path, { method: "POST", body: JSON.stringify(body) }),
  patch: <T,>(path: string, body: unknown) =>
    apiFetch<T>(path, { method: "PATCH", body: JSON.stringify(body) }),
};
