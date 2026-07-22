import type { ThemeConfig } from "antd";

/**
 * ─── TOKEN THIẾT KẾ ─────────────────────────────────────────────────────────
 *
 * Toàn bộ màu/typography lấy NGUYÊN từ Figma "Tazkee — Task Management
 * Dashboard" (node 165-292) — kể cả accent xanh Primary/Blue #3388FF.
 *
 * Đây là chỗ DUY NHẤT định nghĩa màu. Component trong `components/ui/*` đọc
 * từ đây; không hardcode mã màu ở bất kỳ đâu khác. Muốn đổi cả portal sang
 * nâu cam #CE7A58 của extension Govi thì chỉ sửa khối `accent*` bên dưới.
 */

/** Thang trung tính của design (Neutral/Black *). */
const black = {
  900: "#0D0D12",
  800: "#1A1A22",
  700: "#2A2A33",
  600: "#3D3D46",
  500: "#55555E",
  400: "#74747D",
  300: "#A0A0A8",
  100: "#E3E3E8",
  50: "#F4F4F6",
} as const;

/**
 * Cỡ chữ của design. Figma đặt tên theo thang; giữ nguyên tên để dò ngược được.
 * Toàn bộ dùng lineHeight 1.6, riêng số lớn (Heading 3) dùng 1.4.
 */
export const typo = {
  /** Heading 6/Medium — tiêu đề trang. */
  pageTitle: { fontSize: 24, fontWeight: 500, lineHeight: 1.6 },
  /** Heading 3/Medium — con số lớn trong ô số liệu. */
  stat: { fontSize: 42, fontWeight: 500, lineHeight: 1.4 },
  /** Subtitle/Semibold — tiêu đề card, nhãn ô số liệu. */
  cardTitle: { fontSize: 16, fontWeight: 600, lineHeight: 1.6 },
  /** Subtitle/Regular — nhãn nhóm sidebar, mô tả dưới tiêu đề trang. */
  subtitle: { fontSize: 16, fontWeight: 400, lineHeight: 1.6 },
  /** Subtitle/Medium — mục sidebar đang chọn, tên phạm vi. */
  subtitleMedium: { fontSize: 16, fontWeight: 500, lineHeight: 1.6 },
  /** Paragraph/Regular. */
  body: { fontSize: 14, fontWeight: 400, lineHeight: 1.6 },
  /** Paragraph/Medium. */
  bodyMedium: { fontSize: 14, fontWeight: 500, lineHeight: 1.6 },
  /** Paragraph/Semibold — phần nhấn ở chân ô số liệu. */
  bodyStrong: { fontSize: 14, fontWeight: 600, lineHeight: 1.6 },
  /** Caption/Regular — pill biến động, vai trò người dùng. */
  caption: { fontSize: 12, fontWeight: 400, lineHeight: 1.6 },
} as const;

export const brand = {
  /** Primary/Blue 500 — accent chính. */
  accent: "#3388FF",
  /** Primary/Blue 100 — nền nhạt (ô icon ở card số liệu). */
  accentSoft: "#E9F1FA",
  /** Primary/Blue 200 — viền/nhấn nhạt. */
  accentMuted: "#C2DCFF",
  /** Primary/Blue 700 — chữ mục sidebar đang chọn, trạng thái nhấn. */
  accentStrong: "#0057D0",

  /** Secondary/Purple 600 — ô chữ cái của phạm vi ở sidebar. */
  purple: "#8466F5",

  /** Chữ tiêu đề, con số lớn. */
  ink: black[900],
  /** Chữ thân, nhãn ô số liệu. */
  inkBody: black[600],
  /** Nhãn nhóm sidebar, mục nav chưa chọn, mô tả dưới tiêu đề trang. */
  inkSubtle: black[500],
  /** Chữ phụ — diễn giải ở chân card, placeholder. */
  inkMuted: black[400],
  /** Chữ mờ nhất — chevron, đơn vị. */
  inkFaint: black[300],

  surface: "#FFFFFF",
  /**
   * Neutral/White grey. KHÔNG phải nền trang — trong Figma nền sau các card là
   * trắng thuần, card chỉ tách ra nhờ viền `border`. Màu này chỉ dùng cho vài
   * mảng chìm có chủ đích: chân ô số liệu và nền gốc của sidebar.
   */
  canvas: "#FAFAFA",
  /** Nền chìm — thẻ phạm vi ở sidebar, chân ô số liệu, hàng bảng hover. */
  sunken: black[50],
  border: black[100],
  /** Viền phải sidebar — Figma dùng Black 50, nhạt hơn viền thường. */
  borderFaint: black[50],

  success: "#00BF1E",
  successSoft: "#E9FEEA",
  warning: "#F49800",
  warningSoft: "#FEEBC2",
  danger: "#E33030",
  dangerSoft: "#FFF0F0",
  info: "#9A7FFF",
  infoSoft: "#E0D4FF",

  black,
} as const;

/** Bo góc theo design: card 14, chip/mục nav 8, ô icon 10, pill 50. */
export const radius = { card: 14, chip: 8, control: 10, pill: 50 } as const;

export const shadow = {
  /** Mục sidebar đang chọn — Figma dùng drop-shadow toả đều, không lệch. */
  navActive: "0 0 15px rgba(0, 0, 0, 0.05)",
  raised: "0 8px 24px rgba(13, 13, 18, 0.08)",
} as const;

/**
 * Nền sidebar — Figma phủ 3 vệt sáng radial lên nền #FAFAFA: một vùng trắng
 * hắt từ trên xuống, rồi cyan và tím toả lên từ đáy (đó là chỗ duy nhất trong
 * design dùng hai màu này).
 *
 * Số liệu quy từ `gradientTransform` của Figma sang % của khung 241×1024:
 * bán kính ngang/dọc = độ dài hai vector cột của ma trận × r(10).
 * Độ mờ của lớp đã nhân sẵn vào alpha từng stop.
 */
export const sidebarBackground = [
  "radial-gradient(214% 80% at 63% -29%, rgba(255, 255, 255, 1) 0%, rgba(255, 255, 255, 0) 100%)",
  "radial-gradient(214% 119% at -13% 133%, rgba(112, 234, 255, 0.3) 0%, rgba(183, 244, 255, 0.15) 50%, rgba(255, 255, 255, 0) 100%)",
  "radial-gradient(166% 132% at 100% 139%, rgba(191, 151, 255, 0.3) 0%, rgba(255, 255, 255, 0) 100%)",
  "linear-gradient(90deg, #FAFAFA 0%, #FAFAFA 100%)",
].join(", ");

/** Kích thước khung theo Figma: sidebar 241, topbar 76, lề nội dung 32. */
export const frame = {
  siderWidth: 241,
  /** Bề rộng sidebar khi thu gọn: vừa đủ icon 20 nằm giữa hàng 48. */
  siderCollapsedWidth: 76,
  headerHeight: 76,
  contentPadding: 32,
} as const;

/**
 * Nhịp chuyển động khi thu/mở sidebar. Sidebar, phần nội dung và nút pill ở
 * cạnh đều phải dùng CHUNG giá trị này, lệch một chút là thấy chúng rời nhau.
 * 0.2s là nhịp `Layout.Sider` của antd tự dùng cho chiều rộng.
 */
export const motion = { collapse: "0.2s cubic-bezier(0.2, 0, 0, 1)" } as const;

export const antdTheme: ThemeConfig = {
  token: {
    colorPrimary: brand.accent,
    colorSuccess: brand.success,
    colorWarning: brand.warning,
    colorError: brand.danger,
    colorInfo: brand.info,

    colorText: brand.ink,
    colorTextSecondary: brand.inkBody,
    colorTextTertiary: brand.inkMuted,
    colorTextQuaternary: brand.inkFaint,

    // Không đặt thì link ĂN MÀU MẶC ĐỊNH CỦA TRÌNH DUYỆT ở trạng thái đã ghé
    // (tím), nên bảng nào có link là lốm đốm xanh–tím tuỳ người dùng đã bấm gì.
    colorLink: brand.accent,
    colorLinkHover: brand.accentStrong,
    colorLinkActive: brand.accentStrong,

    colorBorder: brand.border,
    colorBorderSecondary: brand.border,
    colorBgLayout: brand.surface,
    colorBgContainer: brand.surface,

    borderRadius: radius.chip,
    borderRadiusLG: radius.card,

    // Figma dùng Inter cho toàn bộ. `--font-sans` khai ở app/layout.tsx.
    fontFamily: "var(--font-sans), system-ui, sans-serif",
    fontSize: 14, // Paragraph/Regular
    lineHeight: 1.6, // toàn bộ thang chữ của design dùng 1.6
    controlHeight: 40,
  },
  components: {
    Layout: {
      siderBg: "transparent", // nền thật vẽ bằng `sidebarBackground` trong Sidebar
      headerBg: brand.surface,
      bodyBg: brand.surface,
      headerHeight: frame.headerHeight,
      headerPadding: `0 ${frame.contentPadding}px`,
    },
    Card: {
      borderRadiusLG: radius.card,
      paddingLG: 20,
    },
    Button: {
      borderRadius: radius.chip,
      controlHeight: 40, // nút "Add Task" trong Figma cao 40
      fontWeight: 500,
      primaryShadow: "none",
    },
    Input: {
      // Bo góc Ô NHẬP TRONG BIỂU MẪU — bằng Button (8) để nút và ô cạnh nhau
      // trông cùng một họ.
      //
      // TRƯỚC ĐÂY chỗ này để `radius.pill` (50) và cao 46 vì lấy theo ô tìm kiếm
      // ở topbar. Nhưng token áp cho MỌI `Input` trong app: textarea 6 dòng bo
      // 50 thành viên thuốc, và ô nhập cao 46 lệch hẳn 6px so với Select/Button
      // (40) khi đứng cùng hàng. Ô tìm kiếm là NGOẠI LỆ, không phải mặc định —
      // nó dùng `SearchField` (components/ui/fields.tsx) để giữ dáng pill.
      borderRadius: radius.chip,
      colorBgContainer: brand.surface,
      activeBorderColor: brand.accent,
    },
    Table: {
      headerBg: "transparent",
      headerColor: brand.inkMuted,
      headerSplitColor: "transparent",
      borderColor: brand.border,
      rowHoverBg: brand.sunken,
      cellPaddingBlock: 14,
      // Mặc định antd tô xám cả cột đang sắp xếp — trông như lỗi render trên
      // nền card trắng. Tắt đi, mũi tên ở tiêu đề đã đủ báo cột nào đang sắp.
      bodySortBg: "transparent",
      headerSortActiveBg: "transparent",
      headerSortHoverBg: "transparent",
    },
    Segmented: {
      trackBg: brand.sunken,
      itemSelectedBg: brand.surface,
      itemSelectedColor: brand.accent,
      borderRadius: radius.control,
    },
    Tag: { borderRadiusSM: radius.pill },
    Progress: { defaultColor: brand.accent },
  },
};
