"use client";

import { useSyncExternalStore } from "react";

import { Grid, Layout, Tooltip } from "@/components/ui";
import { IconChevronLeft, IconChevronRight } from "@/components/ui/icons";
import { ProductTour } from "@/features/tour/product-tour";
import type { SessionUser } from "@/lib/session";
import { brand, frame, motion, radius, shadow } from "@/lib/theme";

import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";

const STORAGE_KEY = "govi-portal:sidebar-collapsed";

/**
 * Trạng thái thu gọn nằm ngoài React, trong `localStorage`, để giữ được qua các
 * lần tải trang.
 *
 * Đọc bằng `useSyncExternalStore` chứ không phải `useState` + `useEffect`:
 * server không có `localStorage` nên `getServerSnapshot` luôn trả `false`, React
 * tự đồng bộ lại sau khi hydrate — không lệch HTML, không setState trong effect.
 */
let listeners: Array<() => void> = [];

function subscribe(onChange: () => void) {
  listeners = [...listeners, onChange];
  return () => {
    listeners = listeners.filter((l) => l !== onChange);
  };
}

const readCollapsed = () => window.localStorage.getItem(STORAGE_KEY) === "1";
const serverCollapsed = () => false;

function writeCollapsed(value: boolean) {
  window.localStorage.setItem(STORAGE_KEY, value ? "1" : "0");
  listeners.forEach((notify) => notify());
}

/**
 * Khung quản trị: sidebar cố định (thu gọn được) + topbar dính trên.
 *
 * Là client component vì giữ trạng thái đóng/mở của sidebar và phải biết
 * breakpoint — dưới `lg` màn hình không đủ chỗ cho cột 241px nên ép thu gọn.
 */
export function AppShell({
  children,
  user,
  badges,
}: {
  children: React.ReactNode;
  /** Phiên đọc ở layout (server) rồi truyền xuống — client không tự hỏi lại. */
  user: SessionUser;
  /** `{ [nav key]: số }` — số liệu sống, đọc ở layout. Xem `nav.ts`. */
  badges?: Record<string, number>;
}) {
  const screens = Grid.useBreakpoint();
  const wide = screens.lg ?? true;

  const userCollapsed = useSyncExternalStore(subscribe, readCollapsed, serverCollapsed);

  // Màn hẹp thì luôn thu gọn, nhưng KHÔNG ghi đè lựa chọn của người dùng —
  // phóng to cửa sổ lại là sidebar trở về đúng trạng thái họ đã chọn.
  const collapsed = userCollapsed || !wide;
  const width = collapsed ? frame.siderCollapsedWidth : frame.siderWidth;
  const toggle = () => writeCollapsed(!userCollapsed);

  return (
    <Layout style={{ minHeight: "100vh" }}>
      {/* Tour giới thiệu — tự chạy đúng một lần cho mỗi trình duyệt. Đặt ở shell
          nên mốc neo trong sidebar luôn có mặt, dù đang đứng ở trang nào. */}
      <ProductTour />
      <Sidebar collapsed={collapsed} badges={badges} />
      {/* Nút pill bám mép sidebar. Đặt ở đây chứ không lồng trong Sidebar vì
          Sidebar phải `overflow: hidden` (cắt chữ lúc co) — nút sẽ bị xén mất. */}
      {wide ? <CollapseHandle collapsed={collapsed} left={width} onToggle={toggle} /> : null}
      <Layout
        style={{
          marginInlineStart: width,
          transition: `margin-inline-start ${motion.collapse}`,
        }}
      >
        <Topbar user={user} onToggleSidebar={wide ? toggle : undefined} />
        {/* Figma: lề ngang 32, còn khoảng cách từ topbar xuống tiêu đề là 24. */}
        <Layout.Content
          style={{
            padding: `24px ${frame.contentPadding}px ${frame.contentPadding}px`,
          }}
        >
          {children}
        </Layout.Content>
      </Layout>
    </Layout>
  );
}

/**
 * Nút hình viên thuốc nằm đè lên viền phải sidebar — chỗ tay hay tìm tới nhất
 * khi muốn thu/mở. Trượt theo sidebar bằng đúng nhịp `motion.collapse`.
 */
function CollapseHandle({
  collapsed,
  left,
  onToggle,
}: {
  collapsed: boolean;
  left: number;
  onToggle: () => void;
}) {
  const label = collapsed ? "Mở rộng menu" : "Thu gọn menu";

  return (
    <Tooltip title={label} placement="right">
      <button
        type="button"
        aria-label={label}
        onClick={onToggle}
        style={{
          position: "fixed",
          top: "50%",
          // Trừ nửa bề rộng nút để nó nằm cưỡi lên đúng đường viền.
          left: left - 11,
          transform: "translateY(-50%)",
          zIndex: 20,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: 22,
          height: 44,
          padding: 0,
          borderRadius: radius.pill,
          border: `1px solid ${brand.border}`,
          background: brand.surface,
          boxShadow: shadow.navActive,
          color: brand.inkMuted,
          fontSize: 11,
          cursor: "pointer",
          transition: `left ${motion.collapse}`,
        }}
      >
        {collapsed ? <IconChevronRight /> : <IconChevronLeft />}
      </button>
    </Tooltip>
  );
}
