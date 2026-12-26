import type { ApexOptions } from "apexcharts";

import { CATEGORICAL, MARK } from "@/lib/chart-tokens";
import { brand, typo } from "@/lib/theme";

import { ApexChart } from "./apex-base";
import { ChartEmpty, ChartTable } from "./chart-parts";

export type BarDatum = {
  key: string;
  label: string;
  value: number;
  /** Dòng phụ cạnh nhãn (vd tỉ trọng, tên thủ tục). */
  hint?: string;
};

export type BarListProps = {
  data: BarDatum[];
  formatValue?: (n: number) => string;
  /** Bấm vào một thanh — mở drawer chi tiết. */
  onSelect?: (datum: BarDatum) => void;
  valueColumnLabel?: string;
  height?: number;
};

/**
 * Thanh ngang cho danh mục ĐỊNH DANH (mã lỗi, tên ô nhập).
 *
 * Mọi thanh dùng CHUNG một màu (slot 1), cố ý không tô đậm-nhạt theo giá trị:
 * độ dài thanh đã nói lên độ lớn, tô thêm màu theo giá trị là đốt kênh danh
 * tính để lặp lại thông tin sẵn có. Thang đậm dần chỉ dành cho danh mục CÓ THỨ TỰ.
 */
export function BarList({
  data,
  formatValue = (n) => String(n),
  onSelect,
  valueColumnLabel = "Số lượng",
  height,
}: BarListProps) {
  if (!data.length) return <ChartEmpty />;

  // Mỗi thanh một hàng ~44px + đệm — đủ chỗ chạm và không bị bóp dẹt.
  const chartHeight = height ?? Math.max(160, data.length * 46 + 20);

  const options: ApexOptions = {
    chart: {
      type: "bar",
      // CHỈ thêm khoá `events` khi thật sự có handler. Apex 6 bail lặng lẽ
      // (không throw, không vẽ gì) nếu `events` tồn tại mà bằng undefined.
      ...(onSelect
        ? {
            events: {
              // Apex 6 khai `options` là optional → đọc phòng thủ.
              dataPointSelection: (_event: unknown, _chart: unknown, opts?: { dataPointIndex: number }) => {
                const picked = opts ? data[opts.dataPointIndex] : undefined;
                if (picked) onSelect(picked);
              },
            },
          }
        : {}),
    },
    // Một series → một màu cho tất cả các thanh.
    colors: [CATEGORICAL[0]],
    plotOptions: {
      bar: {
        horizontal: true,
        borderRadius: MARK.barEndRadius,
        // Bo đầu-dữ liệu, chân bám trục giữ vuông.
        borderRadiusApplication: "end",
        barHeight: "62%", // chừa khoảng thở, không lấp đầy ô
        dataLabels: { position: "top" },
      },
    },
    // Nhãn trực tiếp ở đầu thanh: giá trị đọc được không cần hover.
    dataLabels: {
      enabled: true,
      textAnchor: "start",
      offsetX: 8,
      formatter: (val: number) => formatValue(val),
      style: { fontSize: `${typo.caption.fontSize}px`, fontWeight: 500, colors: [brand.ink] },
      background: { enabled: false },
    },
    xaxis: {
      categories: data.map((d) => d.label),
      labels: { show: false },
    },
    yaxis: {
      labels: { style: { fontSize: `${typo.body.fontSize}px`, colors: brand.inkBody } },
    },
    grid: { show: false },
    tooltip: {
      y: { formatter: (v: number) => formatValue(v), title: { formatter: () => "" } },
    },
    states: { active: { filter: { type: "none" } } },
  };

  return (
    <>
      <ApexChart
        type="bar"
        height={chartHeight}
        options={options}
        series={[{ name: valueColumnLabel, data: data.map((d) => d.value) }]}
      />

      <ChartTable
        columns={["Hạng mục", valueColumnLabel]}
        rows={data.map((d) => [d.hint ? `${d.label} - ${d.hint}` : d.label, formatValue(d.value)])}
      />
    </>
  );
}
