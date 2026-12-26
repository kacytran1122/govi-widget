"use client";

import {
  BarList,
  DonutChart,
  FunnelChart,
  TimeSeriesChart,
  type DonutSlice,
  type FunnelStage,
} from "@/components/ui/charts";
import { CATEGORICAL } from "@/lib/chart-tokens";
import { formatNumber, formatPercent } from "@/lib/format";

import { errorLabel, EVENT_LABELS } from "./labels";
import type { DailyPoint, ErrorBreakdown, EventMix, FunnelStep } from "./types";

/**
 * Ranh giới client của lớp biểu đồ.
 *
 * Trang là Server Component: nó truy vấn DB rồi truyền XUỐNG đây dữ liệu thuần
 * (mảng số, chuỗi) — đúng yêu cầu prop phải tuần tự hoá được. Mọi tương tác
 * (hover, bấm) sống từ file này trở xuống.
 */

/** Nhãn trục X gọn: "18/07" — năm không cần thiết trong cửa sổ ≤ 90 ngày. */
const dayLabel = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/**
 * Diễn biến PHIÊN theo ngày: mở biểu mẫu vs nộp sang hệ chuyên ngành.
 *
 * Hai series này cùng đơn vị (phiên) nên dùng chung một trục là hợp lệ. Số LỖI
 * cố ý KHÔNG vẽ chung ở đây — khác đơn vị, và ghép vào sẽ phải dựng trục thứ
 * hai, thứ bịa ra tương quan không có trong dữ liệu. Nó có biểu đồ riêng bên dưới.
 */
export function SessionTrendChart({ daily }: { daily: DailyPoint[] }) {
  return (
    <TimeSeriesChart
      labels={daily.map((d) => dayLabel(d.day))}
      series={[
        {
          key: "sessions",
          label: "Phiên kê khai",
          color: CATEGORICAL[0],
          points: daily.map((d) => d.sessions),
          area: true,
        },
        {
          key: "handoffs",
          label: "Nộp thành công",
          color: CATEGORICAL[1],
          points: daily.map((d) => d.handoffs),
        },
      ]}
      formatValue={formatNumber}
    />
  );
}

/** Diễn biến số LỖI. Một series → không cần hộp chú giải, tiêu đề đã nói rõ. */
export function ErrorTrendChart({ daily }: { daily: DailyPoint[] }) {
  return (
    <TimeSeriesChart
      labels={daily.map((d) => dayLabel(d.day))}
      series={[
        {
          key: "errors",
          label: "Lỗi ghi nhận",
          color: CATEGORICAL[5],
          points: daily.map((d) => d.errors),
          area: true,
        },
      ]}
      // Cao hơn mặc định để card này cân với card vòng khuyên nằm cùng hàng —
      // biểu đồ thấp bị kéo dãn theo hàng sẽ chừa một mảng trống chết bên dưới.
      height={320}
      formatValue={formatNumber}
    />
  );
}

const FUNNEL_LABELS: Record<FunnelStep["key"], { label: string; note: string }> = {
  form_open: { label: "Mở biểu mẫu", note: "bắt đầu kê khai" },
  validate_run: { label: "Bấm soát", note: "nhờ Govi kiểm tra" },
  form_handoff: { label: "Nộp sang hệ chuyên ngành", note: "hoàn tất" },
};

/** Phễu chuyển đổi — chỗ rơi rớt nhiều nhất là chỗ đáng sửa nhất. */
export function ConversionFunnel({ steps }: { steps: FunnelStep[] }) {
  const stages: FunnelStage[] = steps.map((s) => ({
    key: s.key,
    label: FUNNEL_LABELS[s.key].label,
    note: FUNNEL_LABELS[s.key].note,
    value: s.sessions,
  }));

  return <FunnelChart stages={stages} formatValue={formatNumber} formatPercent={formatPercent} />;
}

/** Cơ cấu loại sự kiện — cho thấy người dân thực sự làm gì trên biểu mẫu. */
export function EventMixDonut({ mix }: { mix: EventMix[] }) {
  const slices: DonutSlice[] = mix.map((m) => ({
    key: m.type,
    label: EVENT_LABELS[m.type] ?? m.type,
    value: m.count,
  }));

  return (
    <DonutChart
      slices={slices}
      centerNote="sự kiện ghi nhận"
      formatValue={formatNumber}
      formatPercent={formatPercent}
    />
  );
}

/**
 * Lỗi phổ biến toàn hệ thống. Danh mục ĐỊNH DANH → mọi thanh cùng một màu;
 * độ dài thanh đã nói lên độ lớn, không tô đậm-nhạt theo giá trị.
 */
export function ErrorBreakdownChart({ rows }: { rows: ErrorBreakdown[] }) {
  return (
    <BarList
      data={rows.map((r) => ({
        key: r.errorCode,
        label: errorLabel(r.errorCode),
        value: r.count,
        hint: formatPercent(r.share),
      }))}
      formatValue={formatNumber}
      valueColumnLabel="Số lỗi"
    />
  );
}
