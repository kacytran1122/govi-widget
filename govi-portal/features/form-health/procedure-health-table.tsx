"use client";

import { Progress, Table, Typography, type TableColumnsType } from "@/components/ui";
import { formatNumber, formatPercent } from "@/lib/format";
import { brand } from "@/lib/theme";

import { procedureLabel } from "./labels";
import type { ProcedureHealth } from "./types";

/** Càng cao càng rắc rối → đỏ. Ngưỡng đặt thô, chỉ để mắt nhìn ra ngay. */
function scoreColor(score: number): string {
  if (score >= 60) return brand.danger;
  if (score >= 30) return brand.warning;
  return brand.success;
}

const columns: TableColumnsType<ProcedureHealth> = [
  {
    title: "Thủ tục",
    dataIndex: "procedureId",
    key: "procedureId",
    render: (id: string) => (
      <div>
        <Typography.Text strong>{procedureLabel(id)}</Typography.Text>
        <br />
        <Typography.Text style={{ fontSize: 12, color: brand.inkMuted }}>{id}</Typography.Text>
      </div>
    ),
  },
  {
    title: "Phiên",
    dataIndex: "sessions",
    key: "sessions",
    align: "right",
    sorter: (a, b) => a.sessions - b.sessions,
    render: (n: number) => formatNumber(n),
  },
  {
    title: "Hoàn tất",
    dataIndex: "completionRate",
    key: "completionRate",
    align: "right",
    sorter: (a, b) => a.completionRate - b.completionRate,
    render: (rate: number) => formatPercent(rate),
  },
  {
    title: "Điểm rắc rối",
    dataIndex: "frictionScore",
    key: "frictionScore",
    width: 180,
    defaultSortOrder: "descend",
    sorter: (a, b) => a.frictionScore - b.frictionScore,
    render: (score: number) => (
      <Progress
        percent={score}
        size="small"
        strokeColor={scoreColor(score)}
        format={(p) => `${p}`}
      />
    ),
  },
];

/** Xếp hạng thủ tục theo Friction Score (spec Phụ lục A). */
export function ProcedureHealthTable({ rows }: { rows: ProcedureHealth[] }) {
  return (
    <Table<ProcedureHealth>
      rowKey="procedureId"
      columns={columns}
      dataSource={rows}
      pagination={false}
      size="middle"
      locale={{ emptyText: "Chưa có dữ liệu trong khoảng thời gian này" }}
    />
  );
}
