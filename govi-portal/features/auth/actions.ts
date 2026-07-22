"use server";

import { redirect } from "next/navigation";

import { createAction } from "@/lib/action";
import { ApiError, apiFetch } from "@/lib/api";
import {
  LOGIN_PATH,
  type Tokens,
  clearSessionCookies,
  readRefreshToken,
  setSessionCookies,
} from "@/lib/session";

import { LoginInput } from "./schema";

/**
 * Đăng nhập / đăng xuất.
 *
 * Portal KHÔNG nói chuyện với Keycloak — nó gọi `govi-backend`, backend mới đổi
 * user/mật khẩu lấy token. Nhờ vậy client secret của Keycloak chỉ nằm ở một chỗ
 * (env của backend), và người dùng không bao giờ rời portal sang giao diện lạ.
 */

/**
 * Chỉ cho quay lại đường NỘI BỘ.
 *
 * Không có hàm này thì `?tiep=https://trang-lua-dao.example` biến trang đăng nhập
 * của cổng nhà nước thành một open redirect — bàn đạp kinh điển cho lừa đảo.
 * `//evil.com` và `/\evil.com` cũng là URL tuyệt đối với trình duyệt, nên phải
 * chặn cả hai dạng đó chứ không chỉ kiểm mỗi ký tự đầu là "/".
 */
function safeNext(next: string | undefined): string {
  if (!next) return "/";
  if (!next.startsWith("/")) return "/";
  if (next.startsWith("//") || next.startsWith("/\\")) return "/";
  return next;
}

export const login = createAction(LoginInput, async (input) => {
  let tokens: Tokens;
  try {
    tokens = await apiFetch<Tokens>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username: input.username, password: input.password }),
      auth: false, // chưa có token thì lấy đâu ra mà đính
    });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      // Backend đã cố tình trả một câu chung cho mọi trường hợp sai (sai tên, sai
      // mật khẩu, tài khoản khoá). Giữ nguyên câu đó, đừng đoán thêm.
      throw new Error(err.message);
    }
    if (err instanceof ApiError && err.status === 503) {
      throw new Error("Hệ thống đăng nhập chưa sẵn sàng. Báo quản trị viên giúp.");
    }
    throw err;
  }

  await setSessionCookies(tokens);
  return { next: safeNext(input.next) };
});

/**
 * Đăng xuất: thu hồi phiên ở Keycloak RỒI mới xoá cookie.
 *
 * Chỉ xoá cookie là chưa đủ — refresh token vẫn sống tới hạn, ai đã copy được nó
 * vẫn đổi ra access token mới được. Gọi backend mới thực sự kết thúc phiên.
 */
export async function logout() {
  const refreshToken = await readRefreshToken();

  if (refreshToken) {
    try {
      await apiFetch<void>("/auth/logout", {
        method: "POST",
        body: JSON.stringify({ refreshToken }),
        auth: false,
      });
    } catch {
      // Backend không phản hồi thì vẫn phải xoá cookie phía mình: người dùng bấm
      // "đăng xuất" là phải đăng xuất được, không thể vì backend chập mà kẹt lại.
    }
  }

  await clearSessionCookies();
  redirect(LOGIN_PATH);
}
