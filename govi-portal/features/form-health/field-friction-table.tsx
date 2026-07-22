"use client";

import { Table, Tag, Typography, type TableColumnsType } from "@/components/ui";
import { formatDuration, formatNumber } from "@/lib/format";
import { brand } from "@/lib/theme";

import { errorLabel, procedureLabel } from "./labels";
import type { FieldFriction } from "./types";

const columns: TableColumnsType<FieldFriction> = [
  {
    title: "Ô nhập",
    dataIndex: "fieldId",
    key: "fieldId",
    render: (fieldId: string, row) => (
      <div>
        <Typography.Text strong>{fieldId}</Typography.Text>
        <br />
        <Typography.Text style={{ fontSize: 12, color: brand.inkMuted }}>
          {procedureLabel(row.procedureId)}
        </Typography.Text>
      </div>
    ),
  },
  {
    title: "Lỗi hay gặp",
    dataIndex: "topErrorCode",
    key: "topErrorCode",
    render: (code: string | null) =>
      code ? <Tag color="volcano">{errorLabel(code)}</Tag> : <span>-</span>,
  },
  {
    title: "Số lỗi",
    dataIndex: "errors",
    key: "errors",
    align: "right",
    sorter: (a, b) => a.errors - b.errors,
    render: (n: number) => formatNumber(n),
  },
  {
    title: "Bỏ dở",
    dataIndex: "abandons",
    key: "abandons",
    align: "right",
    sorter: (a, b) => a.abandons - b.abandons,
    render: (n: number) => formatNumber(n),
  },
  {
    title: "TB dừng lại",
    dataIndex: "avgDwellMs",
    key: "avgDwellMs",
    align: "right",
    render: (ms: number | null) => (ms === null ? "-" : formatDuration(ms)),
  },
];

/** Bảng "ô nhập gây rối nhất" — nơi cán bộ nhìn ra chỗ cần sửa label/hướng dẫn. */
export function FieldFrictionTable({ rows }: { rows: FieldFriction[] }) {
  return (
    <Table<FieldFriction>
      rowKey={(r) => `${r.procedureId}:${r.fieldId}`}
      columns={columns}
      dataSource={rows}
      pagination={false}
      size="middle"
      locale={{ emptyText: "Chưa có dữ liệu trong khoảng thời gian này" }}
    />
  );
}
