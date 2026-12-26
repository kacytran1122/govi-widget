/**
 * Điều hướng của portal — nguồn sự thật DUY NHẤT cho sidebar và tiêu đề topbar.
 * Thêm trang mới: thêm 1 mục ở đây + tạo `app/(dashboard)/<href>/page.tsx`.
 *
 * Nhóm theo Figma node 165-292 (Workspace / Menu / Others), đổi nội dung sang
 * nghiệp vụ dịch vụ công.
 */
export type NavItem = {
  key: string;
  /** Trùng route trong `app/(dashboard)`. */
  href: string;
  label: string;
  /** Tên icon trong `components/layout/nav-icon.tsx`. */
  icon: string;
  /** Số hiển thị ở badge bên phải (vd hồ sơ chờ xử lý). */
  badge?: number;
};

export type NavGroup = {
  key: string;
  label: string;
  items: NavItem[];
};

export const NAV: NavGroup[] = [
  {
    key: "menu",
    label: "Chức năng",
    items: [
      { key: "overview", href: "/", label: "Tổng quan", icon: "home" },
      { key: "procedures", href: "/thu-tuc", label: "Thủ tục", icon: "folder" },
      { key: "form-health", href: "/suc-khoe-form", label: "Sức khoẻ biểu mẫu", icon: "chart" },
      // Đặt ngay sau form-health: cùng một câu chuyện — đo được rồi thì làm gì tiếp.
      { key: "insights", href: "/goi-y", label: "Gợi ý trong form", icon: "insight" },
      { key: "submissions", href: "/ho-so", label: "Hồ sơ kê khai", icon: "list" },
      { key: "policies", href: "/chinh-sach", label: "Chính sách", icon: "policy" },
    ],
  },
  {
    key: "others",
    label: "Khác",
    items: [
      { key: "settings", href: "/cai-dat", label: "Cài đặt", icon: "settings" },
      { key: "help", href: "/tro-giup", label: "Giới thiệu sản phẩm", icon: "help" },
    ],
  },
];

const ALL = NAV.flatMap((g) => g.items);

/** Khớp route hiện tại với mục nav (chọn đường dẫn khớp dài nhất). */
export function findNavItem(pathname: string): NavItem | undefined {
  return ALL.filter((i) => (i.href === "/" ? pathname === "/" : pathname.startsWith(i.href))).sort(
    (a, b) => b.href.length - a.href.length,
  )[0];
}
