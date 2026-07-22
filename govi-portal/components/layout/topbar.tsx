"use client";

import { useTransition } from "react";

import {
  Avatar,
  Button,
  Dropdown,
  Flex,
  Layout,
  SearchField,
  Tooltip,
  Typography,
} from "@/components/ui";
import { IconBell, IconChevronDown, IconMenu } from "@/components/ui/icons";
import { logout } from "@/features/auth/actions";
import type { SessionUser } from "@/lib/session";
import { brand, radius, typo } from "@/lib/theme";

export type TopbarProps = {
  /** Bỏ trống thì không hiện nút — màn hẹp vốn đã ép thu gọn, bấm cũng vô nghĩa. */
  onToggleSidebar?: () => void;
  user: SessionUser;
};

/** "nguyen.van.a" → "NA"; "admin" → "AD". Chỉ để lấp ô avatar, không cần thông minh. */
function initials(username: string): string {
  const parts = username.split(/[.\-_@\s]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return username.slice(0, 2).toUpperCase();
}

function roleLabel(roles: string[]): string {
  // Realm Govi hiện chỉ có đúng một vai trò (xem terraform/keycloak/users.tf).
  return roles.includes("admin") ? "Quản trị viên" : "Người dùng";
}

/**
 * Thanh trên — theo Figma node 785:16749. Cao 76, lề ngang 32, viền dưới.
 * Trái: nút thu/mở sidebar rồi ô tìm kiếm bo tròn 290×46.
 * Phải: chuông 45px rồi hồ sơ người dùng (bấm ra menu đăng xuất).
 */
export function Topbar({ onToggleSidebar, user }: TopbarProps) {
  const [pending, startTransition] = useTransition();
  return (
    <Layout.Header
      style={{
        position: "sticky",
        top: 0,
        zIndex: 10,
        borderBottom: `1px solid ${brand.border}`,
      }}
    >
      <Flex align="center" justify="space-between" gap={16} style={{ height: "100%" }}>
        <Flex align="center" gap={12}>
          {/* Icon giữ nguyên ở cả hai trạng thái — nút pill ở cạnh sidebar mới
              là chỗ báo hướng thu/mở; ở đây đổi icon qua lại chỉ thêm nhiễu. */}
          {onToggleSidebar ? (
            <Tooltip title="Thu gọn / mở rộng menu" placement="bottom">
              <Button
                type="text"
                aria-label="Thu gọn hoặc mở rộng menu"
                onClick={onToggleSidebar}
                icon={<IconMenu style={{ fontSize: 18 }} />}
                style={{ width: 44, height: 44, color: brand.inkBody }}
              />
            </Tooltip>
          ) : null}
          <SearchField placeholder="Tìm thủ tục, hồ sơ…" style={{ width: 290 }} />
        </Flex>

        <Flex align="center" gap={14}>
          <Flex
            align="center"
            justify="center"
            style={{
              position: "relative",
              width: 45,
              height: 45,
              flexShrink: 0,
              borderRadius: radius.pill,
              border: `1px solid ${brand.border}`,
              color: brand.inkBody,
              fontSize: 24,
            }}
          >
            <IconBell />
            {/* Chấm báo — Figma đặt đè lên góc trên phải của icon, không phải mép ô. */}
            <span
              style={{
                position: "absolute",
                top: 13.5,
                left: 23,
                width: 6,
                height: 6,
                borderRadius: radius.pill,
                background: brand.danger,
              }}
            />
          </Flex>

          <Dropdown
            trigger={["click"]}
            disabled={pending}
            menu={{
              items: [
                {
                  key: "logout",
                  label: pending ? "Đang đăng xuất…" : "Đăng xuất",
                  danger: true,
                },
              ],
              onClick: ({ key }) => {
                if (key !== "logout") return;
                // Server action: thu hồi phiên ở Keycloak rồi mới xoá cookie và
                // chuyển hướng. Bọc transition để nút biết trạng thái chờ.
                startTransition(() => {
                  void logout();
                });
              },
            }}
          >
            <Flex align="center" gap={10} style={{ cursor: "pointer" }}>
              <Avatar size={45} style={{ background: brand.accentSoft, color: brand.accent }}>
                {initials(user.username)}
              </Avatar>
              <Flex vertical>
                <Typography.Text style={{ ...typo.bodyMedium }}>{user.username}</Typography.Text>
                <Typography.Text style={{ ...typo.caption, color: brand.inkMuted }}>
                  {roleLabel(user.roles)}
                </Typography.Text>
              </Flex>
              <IconChevronDown style={{ fontSize: 14, color: brand.inkBody }} />
            </Flex>
          </Dropdown>
        </Flex>
      </Flex>
    </Layout.Header>
  );
}
