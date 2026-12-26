"use client";

import { useMemo, useState } from "react";

import {
  Flex,
  Input,
  Pill,
  Segmented,
  Table,
  Tooltip,
  Typography,
  type TableColumnsType,
} from "@/components/ui";
import { formatNumber } from "@/lib/format";
import { brand, typo } from "@/lib/theme";

import { portalUrl, type Procedure } from "./types";

/** Ba mức phủ — đúng ba câu hỏi cán bộ hay hỏi về danh mục. */
const COVERAGE = ["all", "smart", "form-only"] as const;
type Coverage = (typeof COVERAGE)[number];

const COVERAGE_LABELS: Record<Coverage, string> = {
  all: "Tất cả",
  smart: "Có tra cứu thông minh",
  "form-only": "Chỉ có biểu mẫu",
};

const columns: TableColumnsType<Procedure> = [
  {
    title: "Thủ tục",
    dataIndex: "title",
    key: "title",
    // Cột chữ dài nhất — cho nó co giãn, các cột số bên phải giữ bề rộng cố định.
    render: (title: string | null, row) => (
      <div>
        {/* Link ra CHÍNH trang mà extension chèn biểu mẫu vào: cán bộ bấm một
            cái là thấy đúng thứ người dân thấy, không phải bản mô phỏng. */}
        <a href={portalUrl(row.maThuTuc)} target="_blank" rel="noreferrer noopener">
          <Typography.Text strong>{title ?? row.maThuTuc}</Typography.Text>
        </a>
        <br />
        <Typography.Text style={{ fontSize: 12, color: brand.inkMuted }}>
          {row.maThuTuc}
        </Typography.Text>
      </div>
    ),
  },
  {
    title: "Phần",
    dataIndex: "sections",
    key: "sections",
    align: "right",
    width: 90,
    sorter: (a, b) => a.sections - b.sections,
    render: (n: number) => formatNumber(n),
  },
  {
    title: "Ô nhập",
    dataIndex: "fields",
    key: "fields",
    align: "right",
    width: 100,
    sorter: (a, b) => a.fields - b.fields,
    render: (n: number) => formatNumber(n),
  },
  {
    title: "Bắt buộc",
    dataIndex: "requiredFields",
    key: "requiredFields",
    align: "right",
    width: 110,
    sorter: (a, b) => a.requiredFields - b.requiredFields,
    // Kèm mẫu số: "8" một mình không nói lên gì, "8/14" thì thấy ngay biểu mẫu
    // này bắt buộc gần hết hay chỉ vài ô.
    render: (n: number, row) => (
      <Typography.Text>
        {formatNumber(n)}
        <span style={{ color: brand.inkFaint }}>/{formatNumber(row.fields)}</span>
      </Typography.Text>
    ),
  },
  {
    title: "Giấy tờ",
    dataIndex: "uploads",
    key: "uploads",
    align: "right",
    width: 100,
    sorter: (a, b) => a.uploads - b.uploads,
    render: (n: number) => formatNumber(n),
  },
  {
    title: "Tra cứu thông minh",
    dataIndex: "smartSearch",
    key: "smartSearch",
    width: 190,
    sorter: (a, b) => Number(a.smartSearch) - Number(b.smartSearch),
    render: (on: boolean) =>
      on ? (
        <Tooltip title="Thuộc 25 dịch vụ công thiết yếu Đề án 06 - dữ liệu pháp lý đã thẩm định, câu trả lời có trích dẫn điều khoản.">
          <span>
            <Pill tone="success" dot>
              Có trích dẫn
            </Pill>
          </span>
        </Tooltip>
      ) : (
        <Tooltip title="Chưa thẩm định dữ liệu pháp lý nên Govi cố ý KHÔNG trả lời tra cứu cho thủ tục này. Biểu mẫu kê khai và soát lỗi vẫn hoạt động bình thường.">
          <span>
            <Pill tone="neutral">Chỉ biểu mẫu</Pill>
          </span>
        </Tooltip>
      ),
  },
];

/**
 * Danh mục thủ tục có biểu mẫu.
 *
 * Lọc chạy TẠI CHỖ chứ không đẩy lên URL như `range-picker`/`status-tabs`: cả
 * 135 dòng đã nằm sẵn trong tay, gõ một ký tự mà đi một vòng server thì chỉ tổ
 * giật. Đánh đổi là ô tìm kiếm không chia sẻ được qua link — chấp nhận được, vì
 * đây là thao tác tra nhanh chứ không phải một "khung nhìn" cần gửi cho đồng nghiệp.
 */
export function ProcedureTable({ rows }: { rows: Procedure[] }) {
  const [keyword, setKeyword] = useState("");
  const [coverage, setCoverage] = useState<Coverage>("all");

  const filtered = useMemo(() => {
    const needle = keyword.trim().toLowerCase();
    return rows.filter((r) => {
      if (coverage === "smart" && !r.smartSearch) return false;
      if (coverage === "form-only" && r.smartSearch) return false;
      if (!needle) return true;
      return (
        (r.title ?? "").toLowerCase().includes(needle) || r.maThuTuc.toLowerCase().includes(needle)
      );
    });
  }, [rows, keyword, coverage]);

  return (
    <Flex vertical gap={16}>
      <Flex gap={12} wrap align="center" justify="space-between">
        <Input
          allowClear
          placeholder="Tìm theo tên hoặc mã thủ tục…"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          style={{ maxWidth: 340 }}
          aria-label="Tìm thủ tục"
        />
        <Segmented
          value={coverage}
          options={COVERAGE.map((value) => ({ value, label: COVERAGE_LABELS[value] }))}
          onChange={(v) => setCoverage(v as Coverage)}
          aria-label="Mức độ phủ"
        />
      </Flex>

      <Typography.Text style={{ ...typo.caption, color: brand.inkMuted }}>
        {formatNumber(filtered.length)} / {formatNumber(rows.length)} thủ tục
      </Typography.Text>

      <Table<Procedure>
        rowKey="maThuTuc"
        columns={columns}
        dataSource={filtered}
        size="middle"
        // 135 dòng — phân trang để bảng không kéo dài vô tận, nhưng để cỡ trang
        // lớn vì cán bộ thường quét mắt tìm một cái tên chứ không lật từng trang.
        pagination={{ pageSize: 20, showSizeChanger: true, hideOnSinglePage: false }}
        scroll={{ x: 900 }}
        locale={{ emptyText: "Không có thủ tục nào khớp" }}
      />
    </Flex>
  );
}
