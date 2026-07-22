"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

import { Empty, Flex, Pill, Table, Tooltip, Typography, type TableColumnsType } from "@/components/ui";
import { IconChevronDown, IconChevronRight, IconDeadline } from "@/components/ui/icons";
import { brand, radius, typo } from "@/lib/theme";

import type { PolicyRow as Row } from "./queries";
import { STATUS_LABELS, STATUS_TONES, type Status } from "./schema";

const { Text } = Typography;

// `dateStyle: "short"` của vi-VN ra "18/7/26" — năm hai chữ số dễ đọc nhầm và
// ngày một chữ số làm cột so le. Ghi đủ: "18/07/2026".
const dateFmt = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

/** Số ngày còn lại tới hạn, tính theo NGÀY (bỏ phần giờ để không lệch ±1). */
function daysUntil(iso: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(iso);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

/** Thứ tự đọc: việc cần làm trước, việc đã xong sau. */
const GROUP_ORDER: Status[] = ["draft", "approved", "published", "retracted"];

/**
 * ─── BẢNG CHÍNH SÁCH ────────────────────────────────────────────────────────
 *
 * GOM NHÓM THEO TRẠNG THÁI thay vì một hàng nút lọc — theo Figma node 237:2628
 * (các khối "Backlog" / "To Do" / "On Progress").
 *
 * Vì sao gom nhóm hơn lọc: bộ lọc bắt chọn MỘT trạng thái rồi giấu phần còn
 * lại, trong khi câu hỏi thật của cán bộ là so sánh — "còn 3 bản nháp mà chỉ 1
 * bản đang áp dụng?". Gom nhóm cho thấy cả bức tranh trong một màn, và bỏ được
 * hàng nút lọc rộng chiếm chỗ phía trên.
 *
 * Nhóm rỗng thì KHÔNG hiện. Danh sách chính sách vốn ngắn; bày ra bốn tiêu đề
 * trong đó ba cái trống chỉ tổ làm màn hình trông bận rộn hơn thực tế.
 */
export function PoliciesTable({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const [collapsed, setCollapsed] = useState<Set<Status>>(new Set());

  // Trang chi tiết là route động: bấm xong vẫn phải chờ server dựng. `[slug]/loading.tsx`
  // lo phần khung xương, còn đây lo phần phản hồi TẠI CHỖ — tô sáng đúng dòng vừa bấm để
  // người dùng biết cú bấm đã ăn, thay vì bấm rồi ngồi nhìn bảng đứng im.
  const [, startTransition] = useTransition();
  const [pendingSlug, setPendingSlug] = useState<string | null>(null);

  const groups = useMemo(
    () =>
      GROUP_ORDER.map((status) => ({
        status,
        rows: rows.filter((r) => r.status === status),
      })).filter((g) => g.rows.length > 0),
    [rows],
  );

  const columns: TableColumnsType<Row> = [
    {
      title: "Chính sách",
      dataIndex: "title",
      render: (title: string, row) => (
        <Flex vertical gap={2}>
          <Flex align="center" gap={8} wrap>
            {/* Chữ ĐEN chứ không phải link xanh: cả dòng đã bấm được rồi, tô màu
                thêm một link nữa chỉ làm bảng lốm đốm. Vẫn là `<Link>` để mở
                được tab mới và đi được bằng bàn phím. */}
            <Link
              href={`/chinh-sach/${row.slug}`}
              style={{ ...typo.bodyMedium, color: brand.ink }}
            >
              {title}
            </Link>
            {/* Nhãn nhạy cảm nằm CẠNH TÊN chứ không thành cột riêng: chuyện này
                hiếm, để riêng một cột thì gần như cả cột chỉ toàn dấu gạch. */}
            {row.sensitivity === "elevated" && (
              <Tooltip title="Điều kiện chạm thuộc tính nhạy cảm - cần hai người duyệt khác nhau">
                <span>
                  <Pill tone="danger">Nhạy cảm</Pill>
                </span>
              </Tooltip>
            )}
          </Flex>
          <Text style={{ ...typo.caption, color: brand.inkMuted }}>
            {row.docNo} · {row.issuer}
            {row.version > 1 && ` · bản ${row.version}`}
          </Text>
        </Flex>
      ),
    },
    {
      title: "Hạn nộp",
      dataIndex: "deadline",
      width: 160,
      render: (d: string | null, row) => {
        if (!d) return <Text style={{ color: brand.inkFaint }}>-</Text>;

        const left = daysUntil(d);
        // Chỉ cảnh báo hạn cho bản ĐANG áp dụng — hạn của bản nháp chưa có hệ quả gì.
        const live = row.status === "published";
        const urgent = live && left <= 30;

        return (
          <Flex vertical gap={3} align="flex-start">
            <Text style={{ ...typo.body, color: brand.inkBody }}>
              {dateFmt.format(new Date(d))}
            </Text>
            {urgent && (
              <Pill tone={left < 0 ? "danger" : "warning"}>
                <IconDeadline style={{ fontSize: 11 }} />
                {left < 0 ? "đã quá hạn" : left === 0 ? "hết hạn hôm nay" : `còn ${left} ngày`}
              </Pill>
            )}
          </Flex>
        );
      },
    },
    {
      title: "Người duyệt",
      dataIndex: "reviewedBy",
      width: 180,
      render: (v: string | null) =>
        v ? (
          <Text style={{ ...typo.body, color: brand.inkBody }}>{v}</Text>
        ) : (
          <Text style={{ color: brand.inkFaint }}>chưa duyệt</Text>
        ),
    },
    {
      title: "Cập nhật",
      dataIndex: "updatedAt",
      width: 120,
      // Chuỗi ISO từ API, không phải `Date` — phải dựng lại trước khi format.
      render: (d: string) => (
        <Text style={{ ...typo.body, color: brand.inkMuted }}>
          {dateFmt.format(new Date(d))}
        </Text>
      ),
    },
  ];

  if (!rows.length) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description="Chưa có chính sách nào. Bấm “Tạo chính sách” để chưng cất văn bản đầu tiên."
      />
    );
  }

  return (
    <Flex vertical gap={20}>
      {groups.map(({ status, rows: groupRows }) => {
        const isCollapsed = collapsed.has(status);
        const tone = STATUS_TONES[status];

        return (
          <Flex vertical gap={0} key={status}>
            {/* Thanh tiêu đề nhóm — nền nhạt theo tông trạng thái, giống các
                khối Backlog / To Do / On Progress trong Figma. */}
            <button
              type="button"
              aria-expanded={!isCollapsed}
              onClick={() =>
                setCollapsed((prev) => {
                  const next = new Set(prev);
                  if (!next.delete(status)) next.add(status);
                  return next;
                })
              }
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                width: "100%",
                background: TONE_BG[tone],
                border: "none",
                borderRadius: radius.chip,
                padding: "10px 14px",
                cursor: "pointer",
                textAlign: "left",
              }}
            >
              {isCollapsed ? (
                <IconChevronRight style={{ fontSize: 12, color: brand.inkMuted }} />
              ) : (
                <IconChevronDown style={{ fontSize: 12, color: brand.inkMuted }} />
              )}
              <Pill tone={tone} dot>
                {STATUS_LABELS[status]}
              </Pill>
              <Pill>{groupRows.length}</Pill>
            </button>

            {!isCollapsed && (
              <Table<Row>
                rowKey="slug"
                dataSource={groupRows}
                columns={columns}
                pagination={false}
                size="middle"
                tableLayout="fixed"
                scroll={{ x: 860 }}
                // Cả dòng bấm được: mục tiêu bấm rộng bằng cả hàng thay vì chỉ
                // mấy chữ tiêu đề. `<Link>` vẫn giữ để mở tab mới / dùng bàn phím.
                onRow={(row) => ({
                  onClick: (e) => {
                    setPendingSlug(row.slug);
                    // Bấm trúng chính chữ tiêu đề thì để `<Link>` tự đi. Gọi thêm
                    // `router.push` ở đây là điều hướng HAI LẦN cùng một URL.
                    if ((e.target as HTMLElement).closest("a")) return;
                    startTransition(() => router.push(`/chinh-sach/${row.slug}`));
                  },
                  style: {
                    cursor: "pointer",
                    background: pendingSlug === row.slug ? brand.canvas : undefined,
                    transition: "background 120ms ease",
                  },
                })}
              />
            )}
          </Flex>
        );
      })}
    </Flex>
  );
}

/** Nền thanh tiêu đề nhóm — nhạt hơn `Pill` một bậc để pill nổi lên trên nó. */
const TONE_BG: Record<string, string> = {
  neutral: brand.canvas,
  success: "rgba(0, 191, 30, 0.06)",
  warning: "rgba(244, 152, 0, 0.08)",
  danger: "rgba(227, 48, 48, 0.05)",
  info: "rgba(154, 127, 255, 0.07)",
};
