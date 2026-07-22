"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";

import { App, Button, Flex, Pill, Table, type TableColumnsType } from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import { brand, radius, typo } from "@/lib/theme";
import { procedureLabel } from "@/features/form-health/labels";

import { approveInsights } from "./actions";
import { InsightDrawer } from "./insight-drawer";
import { STATUS_LABELS, STATUS_TONES, type Effectiveness, type Insight } from "./types";

/**
 * Bảng gợi ý + drawer duyệt. Bấm bất kỳ đâu trên dòng cũng mở drawer — cán bộ
 * không phải nhắm vào một nút nhỏ.
 *
 * Cố ý KHÔNG có nút Duyệt ngay trên dòng: duyệt mà chưa xem trước callout và
 * bằng chứng là đúng thứ tính năng này phải ngăn. Muốn nhanh thì chọn nhiều
 * dòng rồi duyệt hàng loạt — thao tác đó vẫn là một quyết định có chủ đích, chỉ
 * là không bắt mở từng cái một.
 *
 * Phân trang chạy ở SERVER, điều khiển qua `?page=` trên URL (cùng khuôn
 * `status-tabs.tsx`): link chia sẻ được, F5 không mất chỗ đang xem.
 */
export function InsightsTable({
  rows,
  effectiveness,
  total,
  current,
  pageSize,
}: {
  rows: Insight[];
  /** Khoá là id gợi ý. Chỉ gợi ý đang phát sóng mới có mặt. */
  effectiveness: Record<string, Effectiveness>;
  total: number;
  current: number;
  pageSize: number;
}) {
  const { message } = App.useApp();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  const [selected, setSelected] = useState<Insight | null>(null);
  const [checked, setChecked] = useState<string[]>([]);

  function goToPage(page: number) {
    const params = new URLSearchParams(searchParams);
    params.set("page", String(page));
    // Đổi trang thì bỏ lựa chọn: giữ lại id của những dòng không còn trên màn
    // hình rồi duyệt hàng loạt là cách chắc chắn nhất để duyệt nhầm thứ mình
    // không nhìn thấy.
    setChecked([]);
    startTransition(() => router.replace(`${pathname}?${params}`, { scroll: false }));
  }

  function approveChecked() {
    startTransition(async () => {
      const result = await approveInsights({ ids: checked });
      if (!result.ok) {
        message.error(result.error);
        return;
      }
      const { approved, skipped } = result.data;
      setChecked([]);
      // `skipped` KHÔNG được im lặng: gợi ý đã bị từ chối hoặc đã duyệt rồi sẽ
      // rơi vào đây, và "đã duyệt 3" khi chọn 5 mà không nói gì đọc như là hỏng.
      message.success(
        skipped > 0
          ? `Đã duyệt ${approved} gợi ý, bỏ qua ${skipped} (đã duyệt hoặc đã từ chối trước đó).`
          : `Đã duyệt ${approved} gợi ý - bắt đầu hiện cho người dân.`,
      );
    });
  }

  const columns: TableColumnsType<Insight> = [
    {
      title: "Ô nhập",
      dataIndex: "fieldId",
      render: (fieldId: string, row) => (
        <div>
          <div style={{ ...typo.bodyStrong, color: brand.ink }}>{fieldId}</div>
          <div style={{ ...typo.caption, color: brand.inkMuted }}>
            {procedureLabel(row.procedureId)}
          </div>
        </div>
      ),
    },
    {
      title: "Gợi ý",
      dataIndex: "body",
      render: (body: string) => (
        <span style={{ color: brand.inkBody, display: "block", maxWidth: 420 }}>{body}</span>
      ),
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      width: 140,
      render: (status: Insight["status"]) => (
        <Pill tone={STATUS_TONES[status]} dot>
          {STATUS_LABELS[status]}
        </Pill>
      ),
    },
    {
      title: "Số phiên",
      dataIndex: "evidence",
      width: 100,
      align: "right",
      render: (evidence: Insight["evidence"]) => evidence?.sessionsAnalyzed ?? "-",
    },
    {
      title: "Sinh lúc",
      dataIndex: "generatedAt",
      width: 160,
      render: (value: string | null) => (
        <span style={{ ...typo.caption, color: brand.inkMuted }}>
          {value ? formatDateTime(value) : "-"}
        </span>
      ),
    },
  ];

  return (
    <>
      {checked.length > 0 && (
        <Flex
          align="center"
          gap={12}
          style={{
            // Lề ngang 20 khớp `StatusTabs` ngay phía trên — cùng nằm trong
            // `SectionCard flush` nên phải thẳng mép với nhau.
            margin: "0 20px 12px",
            padding: "10px 14px",
            borderRadius: radius.control,
            background: brand.sunken,
            border: `1px solid ${brand.border}`,
          }}
        >
          <span style={{ ...typo.subtitle, color: brand.ink }}>
            Đã chọn {checked.length} gợi ý
          </span>
          <Button type="primary" size="small" loading={pending} onClick={approveChecked}>
            Duyệt &amp; phát sóng
          </Button>
          <Button size="small" onClick={() => setChecked([])} disabled={pending}>
            Bỏ chọn
          </Button>
        </Flex>
      )}

      <Table<Insight>
        rowKey="id"
        columns={columns}
        dataSource={rows}
        loading={pending}
        size="middle"
        rowSelection={{
          selectedRowKeys: checked,
          onChange: (keys) => setChecked(keys as string[]),
          // Chỉ chọn được thứ đang chờ duyệt. Cho tick cả dòng "đã gỡ" rồi để
          // backend lặng lẽ bỏ qua là hứa một thao tác không hề xảy ra.
          getCheckboxProps: (row) => ({
            disabled: row.status !== "draft",
            name: row.fieldId,
          }),
        }}
        pagination={{
          current,
          pageSize,
          total,
          showSizeChanger: false,
          hideOnSinglePage: true,
          onChange: goToPage,
          showTotal: (n) => `${n} gợi ý`,
        }}
        onRow={(row) => ({
          // Bấm vào ô tick KHÔNG được mở drawer: antd để sự kiện của checkbox
          // nổi bọt lên `<tr>`, nên chọn một dòng sẽ vừa tick vừa bật drawer
          // che mất bảng — đúng thứ làm thao tác chọn nhiều dòng không dùng được.
          onClick: (event) => {
            const target = event.target as HTMLElement;
            if (target.closest(".ant-table-selection-column")) return;
            setSelected(row);
          },
          style: { cursor: "pointer" },
        })}
        locale={{
          emptyText:
            "Chưa có gợi ý nào. Bấm “Phân tích ngay” nếu telemetry đã đủ dữ liệu.",
        }}
      />
      {/* `key` bắt buộc: drawer khởi tạo state ô sửa từ prop, đổi gợi ý phải remount. */}
      {selected && (
        <InsightDrawer
          key={selected.id}
          insight={selected}
          effect={effectiveness[selected.id] ?? null}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  );
}
