"use client";

import type { ReactNode } from "react";

import { Card, Flex, Typography } from "antd";

import { brand, typo } from "@/lib/theme";

export type SectionCardProps = {
  title: ReactNode;
  /** Dòng phụ dưới tiêu đề — nói rõ số liệu này đọc thế nào. */
  description?: ReactNode;
  /** Góc phải: filter, nút, link "xem tất cả". */
  extra?: ReactNode;
  children: ReactNode;
  /**
   * Thu khoảng đệm DỌC của thân — dùng khi nhét `Table` vào, vì bản thân Table
   * đã có padding trong từng ô. Lề NGANG thì giữ nguyên 20 như mọi khối khác,
   * nếu không cột cuối sẽ dính sát mép card.
   */
  flush?: boolean;
};

/**
 * Khối nội dung có tiêu đề — theo Figma node 165-292 (khối "Task Performance",
 * "Today's Reminder"): tiêu đề đậm bên trái, điều khiển bên phải, không gạch ngang.
 */
export function SectionCard({
  title,
  description,
  extra,
  children,
  flush = false,
}: SectionCardProps) {
  return (
    <Card
      variant="outlined"
      style={{ height: "100%", borderColor: brand.border }}
      styles={{ body: { padding: 0 } }}
    >
      <Flex
        align="center"
        justify="space-between"
        gap={12}
        wrap
        style={{ padding: flush ? "20px 20px 4px" : "20px 20px 16px" }}
      >
        <Flex vertical gap={2}>
          <Typography.Text style={{ ...typo.cardTitle }}>{title}</Typography.Text>
          {description ? (
            <Typography.Text style={{ ...typo.body, color: brand.inkMuted }}>
              {description}
            </Typography.Text>
          ) : null}
        </Flex>
        {extra}
      </Flex>

      <div style={{ padding: flush ? "0 20px 8px" : "0 20px 20px" }}>{children}</div>
    </Card>
  );
}
