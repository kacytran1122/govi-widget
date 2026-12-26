"use client";

import type { ReactNode } from "react";

import { brand, radius, typo } from "@/lib/theme";

export type PillTone = "neutral" | "success" | "warning" | "danger" | "info";

const TONES: Record<PillTone, { bg: string; fg: string }> = {
  neutral: { bg: brand.sunken, fg: brand.inkBody },
  success: { bg: brand.successSoft, fg: brand.success },
  warning: { bg: brand.warningSoft, fg: brand.warning },
  danger: { bg: brand.dangerSoft, fg: brand.danger },
  info: { bg: brand.infoSoft, fg: brand.info },
};

export type PillProps = {
  tone?: PillTone;
  /** Chấm tròn cùng màu chữ ở đầu — dùng cho nhãn trạng thái. */
  dot?: boolean;
  children: ReactNode;
};

/**
 * Nhãn mềm — Figma node 237:2628, cột "Priority" (High / Medium / Low).
 *
 * KHÁC `Tag` mặc định của antd ở chỗ KHÔNG VIỀN và nền nhạt: trong một bảng
 * nhiều dòng, tag có viền tạo thêm một lưới đường kẻ thứ hai chồng lên lưới của
 * bảng, nhìn rối và nặng. Nền nhạt + chữ đậm màu đọc nhanh hơn mà im hơn.
 *
 * Cặp màu lấy từ `brand.*Soft` / `brand.*` — vốn đã trích sẵn từ chính file
 * Figma này.
 */
export function Pill({ tone = "neutral", dot = false, children }: PillProps) {
  const { bg, fg } = TONES[tone];

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        background: bg,
        color: fg,
        ...typo.caption,
        fontWeight: 500,
        lineHeight: 1.5,
        padding: "3px 10px",
        borderRadius: radius.pill,
        whiteSpace: "nowrap",
      }}
    >
      {dot && (
        <span
          style={{
            width: 6,
            height: 6,
            borderRadius: radius.pill,
            background: fg,
            flexShrink: 0,
          }}
        />
      )}
      {children}
    </span>
  );
}
