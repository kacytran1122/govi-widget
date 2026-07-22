"use client";

import { Flex } from "antd";

import { IconTrendDown, IconTrendUp } from "@/components/ui/icons";
import { brand, radius, typo } from "@/lib/theme";

/** `up` = tăng (xanh), `down` = giảm (đỏ). Ý nghĩa tốt/xấu do chỗ gọi quyết định. */
export type DeltaTone = "up" | "down";

const TONE = {
  up: { color: brand.success, bg: brand.successSoft, Icon: IconTrendUp },
  down: { color: brand.danger, bg: brand.dangerSoft, Icon: IconTrendDown },
} as const;

/**
 * Pill biến động ở góc phải ô số liệu (Figma node 434:16364 — cao 30, rộng 64,
 * bo tròn hẳn). Dùng `minWidth` chứ không `width` vì "12,5%" dài hơn "3.2%".
 */
export function DeltaPill({ value, tone }: { value: string; tone: DeltaTone }) {
  const { color, bg, Icon } = TONE[tone];

  return (
    <Flex
      align="center"
      justify="center"
      gap={4}
      style={{
        height: 30,
        minWidth: 64,
        flexShrink: 0,
        paddingInline: 8,
        borderRadius: radius.pill,
        background: bg,
        color,
        ...typo.caption,
        whiteSpace: "nowrap",
      }}
    >
      <Icon style={{ fontSize: 16 }} />
      {value}
    </Flex>
  );
}
