"use client";

import type { ApexOptions } from "apexcharts";
import dynamic from "next/dynamic";

import { MARK } from "@/lib/chart-tokens";
import { brand, radius, typo } from "@/lib/theme";

/**
 * ─── NỀN CHUNG CHO MỌI BIỂU ĐỒ APEX ─────────────────────────────────────────
 *
 * ApexCharts đụng `window` lúc dựng nên phải nạp động với `ssr: false` — đây là
 * lý do file này (và chỉ file này) khai `"use client"`: nó là cửa ngõ.
 *
 * Mọi biểu đồ đi qua `<ApexChart>` để dùng CHUNG một bộ mặc định: cùng phông,
 * lưới hairline đặc (không nét đứt), không thanh công cụ, tooltip cùng tông.
 * Không component nào tự khai lại mấy thứ này — lệch một chút là cả trang trông
 * như ghép từ hai thư viện khác nhau.
 */
/** Chỉ những dạng biểu đồ portal thực sự dùng. */
export type ApexChartType = "line" | "area" | "bar" | "donut" | "heatmap" | "funnel";

type ChartComponentProps = {
  type: ApexChartType;
  series: ApexOptions["series"];
  options: ApexOptions;
  height: number | string;
};

/**
 * MỘT chỗ ép kiểu duy nhất trong cả lớp biểu đồ.
 *
 * `react-apexcharts@2.1.1` khai union `type` CŨ hơn `apexcharts@6` — thiếu
 * `funnel`/`pyramid`/`gauge`. Runtime hoàn toàn ổn (nó chuyển thẳng giá trị vào
 * `chart.type`, và apexcharts 6 coi `funnel` là dạng hạng nhất); chỉ phần khai
 * báo kiểu là lạc hậu. Ép ở đây rồi khai lại prop cho đúng, để mọi nơi gọi vẫn
 * được kiểm kiểu đầy đủ thay vì rắc `any` khắp nơi.
 */
const ReactApexChart = dynamic(() => import("react-apexcharts"), {
  ssr: false,
  // Giữ đúng chiều cao khi chưa nạp xong để không giật layout.
  loading: () => <div style={{ height: "100%", minHeight: 160 }} />,
}) as unknown as React.ComponentType<ChartComponentProps>;

export type ApexChartProps = {
  type: ApexChartType;
  series: ApexOptions["series"];
  options?: ApexOptions;
  height?: number | string;
};

/** Mặc định dùng chung. Component con chỉ khai phần KHÁC biệt. */
function baseOptions(height: number | string): ApexOptions {
  return {
    chart: {
      height,
      toolbar: { show: false },
      zoom: { enabled: false },
      fontFamily: "var(--font-sans), system-ui, sans-serif",
      foreColor: brand.inkMuted,
      animations: { enabled: true, speed: 260 },
      parentHeightOffset: 0,
    },
    grid: {
      borderColor: brand.border,
      // Lưới là hairline ĐẶC. Nét đứt đọc thành "ngưỡng"/"dự báo" trong khi nó
      // chỉ là lưới — thêm nhiễu thị giác vô cớ.
      strokeDashArray: 0,
      xaxis: { lines: { show: false } },
      padding: { left: 4, right: 8, top: 0, bottom: 0 },
    },
    // Không rắc số lên mọi điểm — nhãn phải CHỌN LỌC, còn lại để trục + tooltip lo.
    dataLabels: { enabled: false },
    stroke: { width: MARK.lineWidth, lineCap: "round" },
    legend: {
      show: false, // chú giải tự dựng ở `ChartLegend` để đồng bộ với phần còn lại
    },
    tooltip: {
      theme: "dark",
      style: { fontSize: `${typo.caption.fontSize}px` },
    },
    xaxis: {
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: { style: { fontSize: `${typo.caption.fontSize}px`, colors: brand.inkMuted } },
      tooltip: { enabled: false },
    },
    yaxis: {
      labels: { style: { fontSize: `${typo.caption.fontSize}px`, colors: brand.inkMuted } },
    },
    states: {
      hover: { filter: { type: "lighten" } },
      active: { filter: { type: "none" } },
    },
  };
}

/** Gộp nông 2 cấp — đủ cho hình dạng option của Apex, không cần deep-merge. */
function merge(base: ApexOptions, extra: ApexOptions): ApexOptions {
  const out: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(extra)) {
    const prev = out[key];
    out[key] =
      prev && value && typeof prev === "object" && typeof value === "object" &&
      !Array.isArray(prev) && !Array.isArray(value)
        ? { ...prev, ...value }
        : value;
  }
  return out as ApexOptions;
}

export function ApexChart({ type, series, options = {}, height = 260 }: ApexChartProps) {
  const merged = merge(baseOptions(height), options);
  return (
    <div style={{ borderRadius: radius.chip }}>
      <ReactApexChart type={type} series={series} options={merged} height={height} />
    </div>
  );
}
