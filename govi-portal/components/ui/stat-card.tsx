"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { Card, Flex, Typography } from "antd";

import { IconChevronRight } from "@/components/ui/icons";
import { brand, radius, typo } from "@/lib/theme";

import { DeltaPill, type DeltaTone } from "./delta-pill";

export type StatCardProps = {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  /** Biến động so với kỳ trước, vd `{ value: "2,2%", tone: "up" }`. */
  delta?: { value: string; tone: DeltaTone };
  /** Dòng chân card. `emphasis` in đậm (con số), `text` là phần diễn giải. */
  footer?: { emphasis?: string; text: string };
  /** Có link thì chân card hiện mũi tên và bấm được. */
  href?: string;
};

/**
 * Ô số liệu — Figma node 434:16356 ("Card/task"), đo từng khoảng:
 * thân cao 118 (padding 14/16/10), hàng đầu chip icon 36 + nhãn cách 11,
 * pill biến động dồn phải, số 42px cách hàng đầu đúng 4, chân card nền #FAFAFA.
 */
export function StatCard({ label, value, icon, delta, footer, href }: StatCardProps) {
  const footerContent = footer ? (
    <Flex align="center" justify="space-between" gap={8}>
      <Typography.Text style={{ ...typo.body, color: brand.inkMuted }}>
        {footer.emphasis ? (
          <Typography.Text style={{ ...typo.bodyStrong, color: brand.inkBody }}>
            {footer.emphasis}{" "}
          </Typography.Text>
        ) : null}
        {footer.text}
      </Typography.Text>
      {href ? (
        <IconChevronRight style={{ fontSize: 20, color: brand.inkFaint, flexShrink: 0 }} />
      ) : null}
    </Flex>
  ) : null;

  return (
    <Card
      variant="outlined"
      // `overflow: hidden` để chân card ăn theo bo góc 14 của thẻ — Figma bo
      // riêng hai góc dưới, cắt bằng overflow gọn hơn và không lệch 1px.
      style={{ height: "100%", borderColor: brand.border, overflow: "hidden" }}
      styles={{
        // Body là cột co giãn để chân card của 4 ô luôn thẳng hàng, dù nhãn dài
        // ngắn khác nhau.
        body: { padding: 0, height: "100%", display: "flex", flexDirection: "column" },
      }}
    >
      <Flex vertical gap={4} style={{ minHeight: 118, padding: "14px 16px 10px", flex: 1 }}>
        <Flex align="center" justify="space-between" gap={12}>
          <Flex align="center" gap={11} style={{ minWidth: 0 }}>
            {icon ? (
              <Flex
                align="center"
                justify="center"
                style={{
                  width: 36,
                  height: 36,
                  flexShrink: 0,
                  borderRadius: radius.control,
                  background: brand.accentSoft,
                  color: brand.accent,
                  fontSize: 20,
                }}
              >
                {icon}
              </Flex>
            ) : null}
            <Typography.Text style={{ ...typo.cardTitle, color: brand.inkBody }}>
              {label}
            </Typography.Text>
          </Flex>
          {delta ? <DeltaPill value={delta.value} tone={delta.tone} /> : null}
        </Flex>

        <Typography.Text style={{ ...typo.stat }}>{value}</Typography.Text>
      </Flex>

      {footerContent ? (
        <div
          style={{
            background: brand.canvas,
            borderTop: `1px solid ${brand.border}`,
            padding: "12px 16px",
          }}
        >
          {href ? (
            <Link href={href} style={{ display: "block" }}>
              {footerContent}
            </Link>
          ) : (
            footerContent
          )}
        </div>
      ) : null}
    </Card>
  );
}
