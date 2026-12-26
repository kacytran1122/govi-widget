"use client";

import { Flex, Progress, Typography } from "@/components/ui";
import { formatNumber, formatPercent } from "@/lib/format";
import { brand } from "@/lib/theme";

import { errorLabel } from "./labels";
import type { ErrorBreakdown } from "./types";

/** Danh sách lỗi phổ biến toàn hệ thống. */
export function ErrorBreakdownList({ rows }: { rows: ErrorBreakdown[] }) {
  if (rows.length === 0) {
    return (
      <Typography.Text style={{ color: brand.inkMuted }}>
        Chưa ghi nhận lỗi nào trong khoảng thời gian này.
      </Typography.Text>
    );
  }

  return (
    <Flex vertical gap={16}>
      {rows.map((row) => (
        <Flex key={row.errorCode} vertical gap={6}>
          <Flex align="center" justify="space-between" gap={12}>
            <Typography.Text>{errorLabel(row.errorCode)}</Typography.Text>
            <Typography.Text style={{ color: brand.inkMuted, fontSize: 12 }}>
              {formatNumber(row.count)} · {formatPercent(row.share)}
            </Typography.Text>
          </Flex>
          <Progress
            percent={Math.round(row.share * 100)}
            showInfo={false}
            size="small"
            strokeColor={brand.accent}
          />
        </Flex>
      ))}
    </Flex>
  );
}
