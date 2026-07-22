"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Flex, Layout, Tooltip, Typography } from "@/components/ui";
import { startTour } from "@/features/tour/start-tour";
import { brand, frame, motion, radius, shadow, sidebarBackground, typo } from "@/lib/theme";

import { NAV, findNavItem, type NavItem } from "./nav";
import { NavIcon } from "./nav-icon";


/**
 * Cột trái — dựng sát Figma node 785:16771, thêm chế độ thu gọn còn icon.
 *
 * Cố ý KHÔNG dùng `Menu` của antd: Figma đánh dấu mục đang chọn bằng nền trắng
 * + đổ bóng toả đều (mục nổi lên khỏi nền xám), còn `Menu` chỉ cho tô nền phẳng.
 * Danh sách nav vốn chỉ là link tĩnh nên chẳng mất gì khi tự dựng.
 *
 * Trạng thái đóng/mở do `AppShell` giữ (vì phần nội dung cũng phải dịch theo).
 */
export function Sidebar({
  collapsed,
  badges,
}: {
  collapsed: boolean;
  /** Số liệu sống ghép vào `NAV` theo `key`. `NAV` là hằng số tĩnh nên không tự
   *  đi hỏi được — layout (server) đọc rồi truyền xuống. */
  badges?: Record<string, number>;
}) {
  const pathname = usePathname();
  const selected = findNavItem(pathname)?.key;

  return (
    <Layout.Sider
      width={frame.siderWidth}
      collapsed={collapsed}
      collapsedWidth={frame.siderCollapsedWidth}
      trigger={null}
      style={{
        position: "fixed",
        insetInlineStart: 0,
        top: 0,
        bottom: 0,
        // Figma: viền phải dùng Black 50 (nhạt hơn viền card), nền là #FAFAFA
        // phủ vài vệt sáng.
        borderInlineEnd: `1px solid ${brand.borderFaint}`,
        background: sidebarBackground,
        overflowY: "auto",
        // Trong lúc co lại, chữ dài hơn khung — cắt đi thay vì đẩy ra thanh cuộn.
        overflowX: "hidden",
      }}
    >
      {/* Logo — Figma đặt tại (18, 22), ô 42px. Linh vật Govi nền trong suốt nên
          đặt thẳng lên nền sidebar, không bọc ô màu như bản Figma.
          gap nhỏ hơn Figma vì bản thân file ảnh đã có lề trong suốt hai bên. */}
      <Tooltip title="Xem lại phần giới thiệu Govi" placement="right">
        {/* Bấm linh vật = mở lại tour. Là `button` thật chứ không phải `div
            onClick`: phải bấm được bằng bàn phím và đọc màn hình phải gọi đúng
            tên nó. Dùng thẻ thường thay vì `Flex component="button"` để giữ
            được kiểu của `type`/`onClick`. */}
        <button
          type="button"
          onClick={startTour}
          aria-label="Xem lại phần giới thiệu Govi"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 4,
            width: "100%",
            border: "none",
            background: "transparent",
            cursor: "pointer",
            textAlign: "start",
            // Thu gọn: lề ngang 6 để linh vật 64px nằm giữa cột 76.
            padding: collapsed ? "16px 6px" : "16px 18px 16px 12px",
            transition: `padding ${motion.collapse}`,
          }}
        >
          <Image
            src="/govi.png"
            alt=""
            width={64}
            height={64}
            priority
            style={{ flexShrink: 0, objectFit: "contain" }}
          />
          <Fade visible={!collapsed}>
            <Typography.Text style={{ fontSize: 26, fontWeight: 600 }}>Govi</Typography.Text>
          </Fade>
        </button>
      </Tooltip>

      {/* Khối nav: Figma đặt tại x=17, rộng 204, các nhóm cách nhau 25. */}
      <Flex
        vertical
        gap={collapsed ? 16 : 25}
        style={{
          padding: collapsed ? "12px 14px 24px" : "12px 17px 24px",
          // `gap` cũng phải nằm trong transition, không thì các nhóm dồn lại
          // một nhịp trước khi sidebar co xong.
          transition: `padding ${motion.collapse}, gap ${motion.collapse}`,
        }}
      >
        {/* Figma có thêm khối "Workspace" ở đây — bỏ, portal chỉ phục vụ một
            phạm vi duy nhất nên không có gì để chọn. */}
        {NAV.map((group) => (
          <Flex key={group.key} vertical gap={8}>
            {/* Nhãn nhóm co chiều cao thay vì bị gỡ khỏi cây: gỡ hẳn thì các
                dòng bên dưới nhảy lên tức thì, lệch nhịp với sidebar. */}
            <div
              style={{
                height: collapsed ? 0 : 26, // 16px × lineHeight 1.6
                opacity: collapsed ? 0 : 1,
                overflow: "hidden",
                transition: `height ${motion.collapse}, opacity ${motion.collapse}`,
              }}
            >
              <Typography.Text style={{ ...typo.subtitle, color: brand.inkSubtle }}>
                {group.label}
              </Typography.Text>
            </div>
            {group.items.map((item) => (
              <NavRow
                key={item.key}
                // Badge 0 thì KHÔNG gắn: `NavRow` chỉ vẽ khi có số dương, còn
                // một vòng tròn "0" bên cạnh "Gợi ý trong form" đọc như là hỏng.
                item={badges?.[item.key] ? { ...item, badge: badges[item.key] } : item}
                active={item.key === selected}
                collapsed={collapsed}
              />
            ))}
          </Flex>
        ))}
      </Flex>
    </Layout.Sider>
  );
}

/**
 * Chữ chỉ mờ đi, KHÔNG đổi bề rộng.
 *
 * Bản trước co `width` về 0 và chính chỗ đó gây giật: `width` nhảy 0 → auto tức
 * thì (không transition được), nên lúc mở ra chữ chiếm chỗ ngay trong khi
 * sidebar còn đang giãn, đẩy icon một nhịp rồi mới về đúng vị trí. Giờ chữ luôn
 * giữ nguyên chỗ, phần thừa để `overflow: hidden` của sidebar cắt.
 */
function Fade({
  visible,
  style,
  children,
}: {
  visible: boolean;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  return (
    <span
      style={{
        opacity: visible ? 1 : 0,
        whiteSpace: "nowrap",
        pointerEvents: visible ? undefined : "none",
        transition: `opacity ${motion.collapse}`,
        ...style,
      }}
    >
      {children}
    </span>
  );
}

/** Một dòng nav. Figma: cao 46, bo 8, padding 8/10, icon 20 cách chữ 12. */
function NavRow({
  item,
  active,
  collapsed,
}: {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
}) {
  const row = (
    <Link
      href={item.href}
      // Mốc neo cho tour giới thiệu (`features/tour/steps.ts`). Đặt theo `key`
      // của nav nên đổi nhãn hay đổi route đều không làm tour trỏ trượt.
      data-tour={`nav-${item.key}`}
      style={{
        display: "flex",
        alignItems: "center",
        // Layout BÊN TRONG dòng giữ nguyên ở cả hai trạng thái (luôn xếp từ
        // trái, luôn cách 12). Icon vào giữa cột thu gọn là nhờ padding trái
        // 14 — đúng bằng (48 − 20) / 2. Đổi `justifyContent`/`gap` giữa chừng
        // là icon nhảy một nhịp, vì hai thuộc tính đó áp dụng tức thì.
        gap: 12,
        height: 46,
        padding: collapsed ? "10px 14px" : "10px 8px",
        borderRadius: radius.chip,
        background: active ? brand.surface : "transparent",
        boxShadow: active ? shadow.navActive : "none",
        // Figma dùng Blue 700 cho mục đang chọn, đậm hơn accent một bậc.
        color: active ? brand.accentStrong : brand.inkSubtle,
        ...(active ? typo.subtitleMedium : typo.subtitle),
        transition: `padding ${motion.collapse}, background ${motion.collapse}, box-shadow ${motion.collapse}`,
      }}
    >
      <span style={{ display: "flex", fontSize: 20, flexShrink: 0 }}>
        <NavIcon name={item.icon} />
      </span>
      <Fade visible={!collapsed}>{item.label}</Fade>
      {item.badge ? (
        <Fade visible={!collapsed} style={{ marginInlineStart: "auto" }}>
          <Flex
            align="center"
            justify="center"
            style={{
              width: 18,
              height: 18,
              flexShrink: 0,
              borderRadius: radius.pill,
              background: brand.inkSubtle,
              color: brand.surface,
              ...typo.caption,
            }}
          >
            {item.badge}
          </Flex>
        </Fade>
      ) : null}
    </Link>
  );

  // Thu gọn thì chỉ còn icon — không có tooltip là mất hẳn tên trang.
  return collapsed ? (
    <Tooltip title={item.label} placement="right">
      {row}
    </Tooltip>
  ) : (
    row
  );
}
