"use client";

import type { ReactNode } from "react";

import { Flex, Typography } from "antd";

import { brand, typo } from "@/lib/theme";

export type PageHeaderProps = {
  title: ReactNode;
  description?: ReactNode;
  /** Hành động chính bên phải (nút, chọn khoảng thời gian…). */
  actions?: ReactNode;
};

/**
 * Tiêu đề trang — Figma node 165:370 ("Welcome back, Michelle!" + dòng phụ,
 * hành động dồn sang phải). Hai dòng chữ dính liền nhau (không gap): 24px và
 * 16px cùng lineHeight 1.6 vừa đúng khối cao 64.
 *
 * Mọi trang trong `(dashboard)` mở đầu bằng component này.
 */
export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <Flex align="center" justify="space-between" gap={16} wrap>
      {/* `flex: 1 1 360px` + `minWidth: 0`: khối chữ co giãn được nên hành động
          bên phải ở lại CÙNG HÀNG với tiêu đề. Không có nó, mô tả dài đẩy khối
          chữ rộng hết cỡ, `wrap` đá nút xuống dòng dưới và nút nằm dồn về TRÁI —
          trông như bị lạc chỗ. */}
      <Flex vertical style={{ flex: "1 1 360px", minWidth: 0 }}>
        <Typography.Text style={{ ...typo.pageTitle }}>{title}</Typography.Text>
        {description ? (
          // Giới hạn bề ngang dòng mô tả: dòng chữ dài quá 90 ký tự thì mắt khó
          // bắt được đầu dòng kế tiếp.
          <Typography.Text style={{ ...typo.subtitle, color: brand.inkSubtle, maxWidth: 860 }}>
            {description}
          </Typography.Text>
        ) : null}
      </Flex>
      {actions ? (
        <Flex align="center" gap={14} style={{ flexShrink: 0 }}>
          {actions}
        </Flex>
      ) : null}
    </Flex>
  );
}
