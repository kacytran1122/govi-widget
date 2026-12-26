import { AppShell } from "@/components/layout/app-shell";
import { getDraftCount } from "@/features/insights/queries";
import { requireSession } from "@/lib/session";

/**
 * Mọi trang quản trị nằm trong route group `(dashboard)` để dùng chung khung này.
 * Trang con chỉ trả nội dung — không tự dựng lại sidebar/topbar.
 *
 * ĐÂY LÀ CHỐT CHẶN THẬT của portal. `proxy.ts` chỉ liếc xem có cookie hay
 * không (nhanh, nhưng cookie tự chế cũng qua được); còn `requireSession()` gọi
 * `/auth/me` để backend kiểm chữ ký RS256 của token bằng khoá công khai Keycloak.
 *
 * Đặt ở layout chứ không ở từng trang là cố ý: thêm trang mới vào `(dashboard)`
 * thì nó được bảo vệ sẵn, không có đường quên.
 */
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireSession();

  // Số gợi ý chờ duyệt cho badge sidebar. Đọc Ở ĐÂY chứ không trong `Sidebar`:
  // sidebar là client component, còn `NAV` là hằng số tĩnh nên không tự đi hỏi
  // được. Lấy sau `requireSession()` — chưa đăng nhập thì không gọi API thừa.
  //
  // KHÔNG `Promise.all` với `requireSession()`: phiên hỏng thì phải đá về trang
  // đăng nhập, không phải vẫn đi lấy số liệu quản trị bằng một token đã chết.
  const draftCount = await getDraftCount();

  return (
    <AppShell user={user} badges={{ insights: draftCount }}>
      {children}
    </AppShell>
  );
}

/**
 * Toàn bộ portal đọc số liệu SỐNG từ Postgres → render theo từng request, không
 * prerender lúc build. Khai ở layout nên áp cho mọi trang con, khỏi phải nhớ
 * lặp lại ở từng trang (thiếu một chỗ là build đổ vì lúc đó không có DB).
 *
 * Khi nào có trang chịu được dữ liệu cũ vài phút, dùng `revalidate` riêng cho
 * trang đó thay vì bỏ dòng này.
 */
export const dynamic = "force-dynamic";
