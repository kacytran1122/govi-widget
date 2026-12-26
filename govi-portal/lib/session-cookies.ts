/**
 * Tên cookie phiên + tuỳ chọn đặt cookie.
 *
 * Tách riêng khỏi `lib/session.ts` CÓ LÝ DO: file này không import `server-only`,
 * không đụng `next/headers`, không kéo theo gì cả. Nhờ vậy `proxy.ts` (chạy
 * ở edge runtime) dùng chung được đúng những hằng số này với phía server —
 * không có chuyện hai nơi ghi hai tên cookie lệch nhau.
 */

export const ACCESS_COOKIE = "govi_at";
export const REFRESH_COOKIE = "govi_rt";

export const LOGIN_PATH = "/dang-nhap";

/** Tham số dùng khi đăng nhập xong, portal đá người dùng về đúng trang đang định vào. */
export const NEXT_PARAM = "tiep";

/**
 * ⚠️ CÔNG TẮC TẮT ĐĂNG NHẬP — chỉ dùng lúc Keycloak chưa dựng xong ⚠️
 *
 * Bật thì proxy không chặn và `getSession()` trả về một cán bộ giả, nên vào
 * thẳng dashboard không cần đăng nhập. Phải đi CÙNG CẶP với `AUTH_BYPASS` bên
 * govi-backend: portal bỏ qua đăng nhập mà backend vẫn đòi token thì mọi thao
 * tác ghi sẽ 401.
 *
 * Đọc thẳng `process.env` chứ không qua `@/lib/env`: file này còn được
 * `proxy.ts` (edge runtime) dùng, mà `lib/env.ts` parse-và-throw lúc import.
 *
 * ĐẶT LẠI false NGAY SAU KHI KEYCLOAK CHẠY ĐƯỢC.
 */
export function authBypassed(): boolean {
  return process.env.AUTH_BYPASS === "true";
}

/**
 * `httpOnly`: JavaScript không đọc được → một lỗ XSS cũng không lấy được token.
 * `secure` chỉ ở production: dev chạy http://localhost, cookie Secure bị bỏ qua
 *   và sẽ không ai đăng nhập được.
 * `sameSite: "lax"` chứ không "strict": strict thì bấm link tới portal từ chỗ
 *   khác sẽ ra màn đăng nhập dù đang có phiên. Lax vẫn chặn CSRF cho POST.
 */
export function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}
