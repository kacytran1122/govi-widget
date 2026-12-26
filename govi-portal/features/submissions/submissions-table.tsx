"use client";

import { useState, useTransition } from "react";

import { App, Select, Space, Table, Tag, Typography, type TableColumnsType } from "@/components/ui";
import { procedureLabel } from "@/features/form-health/labels";
import { formatDateTime } from "@/lib/format";
import { brand } from "@/lib/theme";

import { updateSubmissionStatus } from "./actions";
import { SubmissionDrawer } from "./submission-drawer";
import { EDITABLE_STATUSES, STATUS_LABELS, type Status } from "./schema";
import type { SubmissionRow } from "./queries";

const STATUS_COLOR: Record<Status, string> = {
  draft: "default",
  validated: "gold",
  submitted: "blue",
  approved: "green",
  rejected: "red",
};

// CHỈ trạng thái của luồng người dân. Duyệt/từ chối đi qua drawer vì chúng để
// lại dấu vết pháp lý (ai duyệt, lúc nào, có bỏ qua cảnh báo AI không) — không
// thể là một lần đổi ô Select như mọi lần đổi khác.
const STATUS_OPTIONS = EDITABLE_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] }));

/**
 * Bảng hồ sơ + ví dụ gọi server action từ client.
 * Đây là chỗ để copy khi làm màn hình có thao tác ghi.
 */
export function SubmissionsTable({ rows }: { rows: SubmissionRow[] }) {
  const { message } = App.useApp();
  const [pending, startTransition] = useTransition();
  const [openId, setOpenId] = useState<string | null>(null);

  function onChangeStatus(id: string, status: Status) {
    startTransition(async () => {
      const result = await updateSubmissionStatus({ id, status });
      if (result.ok) {
        message.success(`Đã chuyển sang "${STATUS_LABELS[status]}"`);
      } else {
        message.error(result.error);
      }
    });
  }

  const columns: TableColumnsType<SubmissionRow> = [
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
      title: "Người kê khai",
      dataIndex: "citizenName",
      key: "citizenName",
      render: (name: string | null) => name ?? "-",
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      key: "status",
      render: (status: Status) => <Tag color={STATUS_COLOR[status]}>{STATUS_LABELS[status]}</Tag>,
    },
    {
      title: "AI soát",
      key: "ai",
      width: 150,
      // Cột này tồn tại để cán bộ nhìn danh sách là biết hồ sơ nào cần soi kỹ.
      // Ba trạng thái KHÁC NHAU, đừng gộp: chưa soát được / đã soát và sạch /
      // đã soát và có vấn đề. Gộp hai cái đầu là nói dối cán bộ.
      render: (_, row) => {
        if (!row.aiScanned) return <Tag color="orange">Chưa soát được</Tag>;
        if (row.aiErrorCount === 0 && row.aiWarningCount === 0) {
          return <Tag color="green">Sạch</Tag>;
        }
        return (
          <Space size={4}>
            {row.aiErrorCount > 0 ? <Tag color="red">{row.aiErrorCount} lỗi</Tag> : null}
            {row.aiWarningCount > 0 ? <Tag color="gold">{row.aiWarningCount} cảnh báo</Tag> : null}
          </Space>
        );
      },
    },
    {
      title: "Cập nhật",
      dataIndex: "updatedAt",
      key: "updatedAt",
      // Chuỗi ISO từ API. `formatDateTime` nhận cả hai, nhưng sorter thì phải
      // tự parse — so sánh chuỗi ISO "đúng tình cờ" chỉ khi cùng múi giờ.
      render: (d: string) => formatDateTime(d),
      sorter: (a, b) => new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime(),
      defaultSortOrder: "descend",
    },
    {
      title: "Chuyển trạng thái",
      key: "action",
      width: 170,
      // Hồ sơ đã duyệt/từ chối thì khoá: quay ngược một quyết định đã có dấu vết
      // bằng ô Select là xoá dấu vết đó mà không ghi lại gì.
      render: (_, row) =>
        row.status === "approved" || row.status === "rejected" ? (
          <Typography.Text style={{ fontSize: 12, color: brand.inkMuted }}>
            Đã quyết
          </Typography.Text>
        ) : (
          <Select<Status>
            value={row.status}
            options={STATUS_OPTIONS}
            disabled={pending}
            style={{ width: "100%" }}
            onChange={(status) => onChangeStatus(row.id, status)}
          />
        ),
    },
  ];

  return (
    <>
      <Table<SubmissionRow>
        rowKey="id"
        columns={columns}
        dataSource={rows}
        size="middle"
        pagination={{ pageSize: 10, hideOnSinglePage: true }}
        onRow={(row) => ({
          // Bấm vào ô Select KHÔNG được mở drawer: antd để sự kiện nổi bọt lên
          // `<tr>`, nên đổi trạng thái sẽ vừa đổi vừa bật drawer che mất bảng.
          onClick: (event) => {
            const target = event.target as HTMLElement;
            if (target.closest(".ant-select")) return;
            setOpenId(row.id);
          },
          style: { cursor: "pointer" },
        })}
        locale={{ emptyText: "Chưa có hồ sơ nào" }}
      />
      {/* `key` bắt buộc: drawer nạp dữ liệu theo `id` trong useEffect, đổi hồ sơ
          phải remount để không hiện dữ liệu của hồ sơ trước trong lúc chờ. */}
      {openId && (
        <SubmissionDrawer key={openId} id={openId} onClose={() => setOpenId(null)} />
      )}
    </>
  );
}
