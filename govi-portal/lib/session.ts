import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { apiFetch } from "@/lib/api";
import {
  ACCESS_COOKIE,
  LOGIN_PATH,
  REFRESH_COOKIE,
  authBypassed,
  cookieOptions,
} from "@/lib/session-cookies";

export { ACCESS_COOKIE, LOGIN_PATH, REFRESH_COOKIE };

/**
 * Phiên đăng nhập của cán bộ.
 *
 * ── VÌ SAO PHẢI KIỂM CHỮ KÝ, KHÔNG CHỈ ĐỌC COOKIE ──
 * Cookie do client giữ nên client sửa được. Nếu chỗ này chỉ decode claim trong
 * cookie ra rồi tin, một cookie tự chế là vào thẳng dashboard — kể cả khi backend
 * chặn từng lời gọi API, người lạ vẫn nhìn được cấu trúc màn quản trị và mọi
 * trang render mà không hỏi API.
 *
 * Nên `getSession()` gọi `/auth/me` của backend — nơi chữ ký RS256 được kiểm
 * thật bằng khoá công khai của Keycloak. Đắt hơn việc decode tại chỗ một chút,
 * nhưng đây đúng là chỗ không được phép đi tắt.
 *
 * ── Token nằm ở đâu ──
 * Cookie httpOnly do CHÍNH portal đặt (first-party). Backend không đặt cookie:
 * nó ở api.* còn portal ở portal.*, cookie của api.* là bên thứ ba với portal và
 * trình duyệt ngày càng chặn thẳng tay.
 */

export type SessionUser = {
  subject: string;
  username: string;
  roles: string[];
};

export type Tokens = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  refreshExpiresIn: number;
};

export async function setSessionCookies(tokens: Tokens) {
  const jar = await cookies();
  jar.set(ACCESS_COOKIE, tokens.accessToken, cookieOptions(tokens.expiresIn));
  jar.set(REFRESH_COOKIE, tokens.refreshToken, cookieOptions(tokens.refreshExpiresIn));
}

export async function clearSessionCookies() {
  const jar = await cookies();
  jar.delete(ACCESS_COOKIE);
  jar.delete(REFRESH_COOKIE);
}

export async function readAccessToken(): Promise<string | null> {
  return (await cookies()).get(ACCESS_COOKIE)?.value ?? null;
}

export async function readRefreshToken(): Promise<string | null> {
  return (await cookies()).get(REFRESH_COOKIE)?.value ?? null;
}

/** Cán bộ giả khi tắt đăng nhập. Tên để lộ liễu cho dễ nhận ra nếu lỡ lọt ra ngoài. */
const BYPASS_USER: SessionUser = {
  subject: "00000000-0000-0000-0000-00000000dev0",
  username: "dev-bypass",
  roles: ["admin"],
};

/**
 * `cache()` gói theo từng request: một trang có mười server component cùng hỏi
 * "ai đang đăng nhập" thì chỉ đúng MỘT lượt gọi `/auth/me`.
 *
 * Trả `null` chứ không ném: chỗ gọi tự quyết định là đá về đăng nhập hay ẩn bớt
 * giao diện. Việc LÀM MỚI token không nằm ở đây mà ở `proxy.ts` — server
 * component không được phép ghi cookie, chỉ server action và proxy mới được.
 */
export const getSession = cache(async (): Promise<SessionUser | null> => {
  // ⚠️ Xem `authBypassed()` — chỉ bật lúc Keycloak chưa dựng xong.
  if (authBypassed()) return BYPASS_USER;

  const token = await readAccessToken();
  if (!token) return null;

  try {
    return await apiFetch<SessionUser>("/auth/me", { auth: false, token });
  } catch {
    // Token hỏng/hết hạn/backend chết → coi như chưa đăng nhập.
    return null;
  }
});

/** Dùng ở layout và server action: không có phiên thì không đi tiếp. */
export async function requireSession(): Promise<SessionUser> {
  const user = await getSession();
  if (!user) redirect(LOGIN_PATH);
  return user;
}
