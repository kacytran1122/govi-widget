import { NextResponse, type NextRequest } from "next/server";

import {
  ACCESS_COOKIE,
  LOGIN_PATH,
  NEXT_PARAM,
  REFRESH_COOKIE,
  authBypassed,
  cookieOptions,
} from "@/lib/session-cookies";

/**
 * Cửa ngoài của portal, và là NƠI DUY NHẤT làm mới token.
 *
 * ── Vì sao refresh phải nằm ở đây ──
 * Access token sống 15 phút. Server component KHÔNG được phép ghi cookie (Next
 * chỉ cho server action và proxy), nên không thể vừa render vừa gia hạn.
 * Proxy chạy trước mọi request và trả về được `Set-Cookie` → đúng chỗ.
 *
 * ── Đây KHÔNG phải tầng bảo vệ thật ──
 * Chỗ này chỉ nhìn cookie CÓ hay KHÔNG, không kiểm chữ ký (edge runtime không có
 * sẵn khoá công khai của Keycloak, và kiểm ở đây là thêm một vòng mạng cho mọi
 * request kể cả ảnh). Ai đó tự chế một cookie bừa vẫn qua được proxy — rồi
 * chết ở `requireSession()` trong layout, nơi token được backend kiểm chữ ký thật.
 * Proxy lo trải nghiệm (đá về trang đăng nhập sớm), `requireSession()` lo an toàn.
 *
 * KHÔNG import `@/lib/env` vào file này: nó parse-và-throw ngay lúc import, mà ở
 * edge runtime thì hỏng đó rất khó lần.
 */

function apiUrl(): string {
  return process.env.GOVI_API_URL ?? "http://localhost:8000/api/v1";
}

function redirectToLogin(req: NextRequest): NextResponse {
  const url = req.nextUrl.clone();
  url.pathname = LOGIN_PATH;
  url.search = "";
  // Nhớ chỗ người dùng đang định vào để đăng nhập xong trả họ về đúng đó.
  const from = req.nextUrl.pathname + req.nextUrl.search;
  if (from && from !== "/") url.searchParams.set(NEXT_PARAM, from);

  const res = NextResponse.redirect(url);
  res.cookies.delete(ACCESS_COOKIE);
  res.cookies.delete(REFRESH_COOKIE);
  return res;
}

/**
 * Đọc `exp` mà KHÔNG kiểm chữ ký — cố ý. Giá trị này chỉ dùng để quyết định
 * "có nên gọi refresh chưa", không dùng để cho phép điều gì. Token giả khai exp
 * xa tít vẫn sẽ bị chặn ở `requireSession()`.
 */
function expiresAt(token: string): number | null {
  const payload = token.split(".")[1];
  if (!payload) return null;
  try {
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const exp = JSON.parse(json)?.exp;
    return typeof exp === "number" ? exp * 1000 : null;
  } catch {
    return null;
  }
}

export async function proxy(req: NextRequest) {
  // ⚠️ Xem `authBypassed()` — chỉ bật lúc Keycloak chưa dựng xong.
  if (authBypassed()) return NextResponse.next();

  if (req.nextUrl.pathname === LOGIN_PATH) return NextResponse.next();

  const refreshToken = req.cookies.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) return redirectToLogin(req);

  const accessToken = req.cookies.get(ACCESS_COOKIE)?.value;
  const exp = accessToken ? expiresAt(accessToken) : null;

  // Gia hạn sớm 60s: token hết hạn giữa lúc render trang thì người dùng thấy
  // trang lỗi, chứ không phải một lần đăng nhập lại gọn gàng.
  const stillFresh = exp !== null && exp - Date.now() > 60_000;
  if (stillFresh) return NextResponse.next();

  let tokens: {
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
    refreshExpiresIn: number;
  };
  try {
    const res = await fetch(`${apiUrl()}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
      cache: "no-store",
    });
    if (!res.ok) return redirectToLogin(req);
    tokens = await res.json();
  } catch {
    // Backend chết thì đá về đăng nhập — thà thấy màn đăng nhập còn hơn thấy
    // một dashboard trống rỗng không rõ vì sao.
    return redirectToLogin(req);
  }

  const res = NextResponse.next();
  res.cookies.set(ACCESS_COOKIE, tokens.accessToken, cookieOptions(tokens.expiresIn));
  res.cookies.set(REFRESH_COOKIE, tokens.refreshToken, cookieOptions(tokens.refreshExpiresIn));
  return res;
}

export const config = {
  /**
   * Bỏ qua tài nguyên tĩnh: chạy proxy cho từng file ảnh/JS vừa vô nghĩa vừa
   * có thể kéo theo một lượt gọi refresh thừa.
   */
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
