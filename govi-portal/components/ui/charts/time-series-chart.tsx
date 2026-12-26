import type { ApexOptions } from "apexcharts";

import { MARK } from "@/lib/chart-tokens";
import { brand } from "@/lib/theme";

import { ApexChart } from "./apex-base";
import { ChartEmpty, ChartLegend, ChartTable } from "./chart-parts";

export type TimeSeries = {
  key: string;
  label: string;
  color: string;
  points: number[];
  /** Tô nền wash dưới đường. Chỉ bật cho series chủ đạo, không bật cho tất cả. */
  area?: boolean;
};

export type TimeSeriesChartProps = {
  /** Nhãn trục X, cùng độ dài với `points` của mỗi series. */
  labels: string[];
  series: TimeSeries[];
  height?: number;
  formatValue?: (n: number) => string;
};

/**
 * Đường/vùng theo thời gian.
 *
 * MỘT trục Y duy nhất cho mọi series — không bao giờ hai thang. Dual-axis bịa
 * ra tương quan không có trong dữ liệu; muốn so hai đại lượng khác đơn vị thì
 * tách thành hai biểu đồ (xem `features/form-health/charts.tsx`).
 */
export function TimeSeriesChart({
  labels,
  series,
  height = 260,
  formatValue = (n) => String(n),
}: TimeSeriesChartProps) {
  if (!labels.length || !series.length) return <ChartEmpty />;

  // Nhãn trục X thưa dần khi nhiều mốc — nhãn chồng nhau còn tệ hơn không nhãn.
  const tickAmount = Math.min(labels.length, 7);

  const options: ApexOptions = {
    chart: { type: "area", sparkline: { enabled: false } },
    colors: series.map((s) => s.color),
    stroke: { width: MARK.lineWidth, curve: "straight", lineCap: "round" },
    fill: {
      type: "solid",
      // Wash nhạt, không phải khối đặc. Series không bật `area` thì trong suốt.
      opacity: series.map((s) => (s.area ? MARK.areaOpacity : 0)),
    },
    // Điểm chỉ hiện khi trỏ vào — chấm ở mọi mốc sẽ làm đường rối.
    markers: {
      size: 0,
      strokeColors: brand.surface,
      strokeWidth: MARK.ringWidth,
      hover: { size: MARK.dotRadius + 1 },
    },
    xaxis: {
      categories: labels,
      tickAmount,
      // Nhãn ngang, tự ẩn bớt khi chật — xoay chéo đọc mệt hơn là bỏ bớt mốc.
      labels: { rotate: 0, rotateAlways: false, hideOverlappingLabels: true },
    },
    yaxis: {
      min: 0,
      forceNiceScale: true,
      labels: { formatter: (v: number) => formatValue(Math.round(v)) },
    },
    tooltip: { shared: true, intersect: false, y: { formatter: (v: number) => formatValue(v) } },
  };

  return (
    <>
      <ChartLegend items={series.map((s) => ({ label: s.label, color: s.color }))} />

      <ApexChart
        type="area"
        height={height}
        options={options}
        series={series.map((s) => ({ name: s.label, data: s.points }))}
      />

      <ChartTable
        columns={["Mốc", ...series.map((s) => s.label)]}
        rows={labels.map((label, i) => [label, ...series.map((s) => formatValue(s.points[i]))])}
      />
    </>
  );
}
