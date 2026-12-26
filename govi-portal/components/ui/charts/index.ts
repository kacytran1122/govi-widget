/**
 * Barrel của lớp biểu đồ.
 *
 * CỐ Ý tách khỏi `components/ui/index.ts`: barrel kia khai `"use client"` nên mọi
 * thứ đi qua nó thành *client entry* và bị cấm nhận prop hàm — trong khi biểu đồ
 * thì cần `formatValue`, `onSelect`. Ở đây không khai directive; ranh giới client
 * nằm ở component feature nhập các thứ này (xem `features/form-health/*`).
 *
 * Biểu đồ vẽ bằng **ApexCharts** (`apex-base.tsx` nạp động với `ssr: false` vì
 * Apex đụng `window`). Không import "antd" nên không phạm `no-restricted-imports`.
 * Màu lấy từ `lib/chart-tokens.ts` — bảng đã qua bộ 6 kiểm tra, đừng hardcode.
 */

export { ChartEmpty, ChartLegend, ChartTable } from "./chart-parts";
export type { ChartTableProps, LegendItem } from "./chart-parts";

export { ApexChart } from "./apex-base";
export type { ApexChartProps, ApexChartType } from "./apex-base";

export { TimeSeriesChart } from "./time-series-chart";
export type { TimeSeries, TimeSeriesChartProps } from "./time-series-chart";

export { BarList } from "./bar-list";
export type { BarDatum, BarListProps } from "./bar-list";

export { FunnelChart } from "./funnel-chart";
export type { FunnelChartProps, FunnelStage } from "./funnel-chart";

export { DonutChart } from "./donut-chart";
export type { DonutChartProps, DonutSlice } from "./donut-chart";

export { Heatmap } from "./heatmap";
export type { HeatmapCell, HeatmapProps } from "./heatmap";
