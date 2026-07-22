import type { ApexOptions } from "apexcharts";

import { SEQUENTIAL } from "@/lib/chart-tokens";
import { brand, typo } from "@/lib/theme";

import { ApexChart } from "./apex-base";
import { ChartEmpty, ChartTable } from "./chart-parts";

export type HeatmapCell = { row: string; column: string; value: number };

export type HeatmapProps = {
  /** Nhãn hàng, theo đúng thứ tự muốn hiển thị. */
  rows: { key: string; label: string; hint?: string }[];
  columns: { key: string; label: string }[];
  cells: HeatmapCell[];
  formatValue?: (n: number) => string;
  onSelect?: (cell: HeatmapCell) => void;
};

/**
 * Lưới độ lớn: hàng × cột, đậm dần theo giá trị.
 *
 * Thang MỘT sắc (nhạt → đậm), không cầu vồng: đây là *độ lớn* chứ không phải
 * *danh tính*. Ô bằng 0 để nền chìm chứ không tô bậc nhạt nhất — "không có"
 * khác "ít".
 */
export function Heatmap({
  rows,
  columns,
  cells,
  formatValue = (n) => String(n),
  onSelect,
}: HeatmapProps) {
  if (!rows.length || !columns.length) return <ChartEmpty />;

  const lookup = new Map(cells.map((c) => [`${c.row}::${c.column}`, c.value]));
  const max = Math.max(...cells.map((c) => c.value), 1);

  // Apex vẽ series đầu tiên ở ĐÁY — đảo lại để hàng đầu danh sách nằm trên cùng.
  const ordered = [...rows].reverse();

  const step = max / SEQUENTIAL.length;
  const options: ApexOptions = {
    chart: {
      type: "heatmap",
      // CHỈ thêm khoá `events` khi thật sự có handler. Apex 6 bail lặng lẽ
      // (không throw, không vẽ gì) nếu `events` tồn tại mà bằng undefined.
      ...(onSelect
        ? {
            events: {
              dataPointSelection: (
                _event: unknown,
                _chart: unknown,
                opts?: { seriesIndex: number; dataPointIndex: number },
              ) => {
                if (!opts) return;
                const row = ordered[opts.seriesIndex];
                const column = columns[opts.dataPointIndex];
                if (!row || !column) return;
                const value = lookup.get(`${row.key}::${column.key}`) ?? 0;
                if (value > 0) onSelect({ row: row.key, column: column.key, value });
              },
            },
          }
        : {}),
    },
    plotOptions: {
      heatmap: {
        radius: 6,
        enableShades: false, // dùng bậc màu tự khai, không để Apex tự pha
        colorScale: {
          ranges: [
            // Ô rỗng: nền chìm, KHÔNG phải bậc nhạt nhất của thang.
            { from: 0, to: 0, color: brand.sunken, name: "không có" },
            ...SEQUENTIAL.map((color, i) => ({
              from: i * step + (i === 0 ? 0.0001 : 0),
              to: (i + 1) * step,
              color,
            })),
          ],
        },
      },
    },
    dataLabels: {
      enabled: true,
      formatter: (val: number) => (val > 0 ? formatValue(val) : "-"),
      style: { fontSize: `${typo.caption.fontSize}px`, fontWeight: 500 },
    },
    stroke: { width: 2, colors: [brand.surface] },
    xaxis: {
      type: "category",
      categories: columns.map((c) => c.label),
      labels: { style: { fontSize: `${typo.caption.fontSize}px`, colors: brand.inkMuted } },
    },
    yaxis: {
      labels: { style: { fontSize: `${typo.body.fontSize}px`, colors: brand.inkBody } },
    },
    grid: { show: false },
    legend: { show: false },
    tooltip: {
      y: { formatter: (v: number) => formatValue(v) },
    },
  };

  const series = ordered.map((row) => ({
    name: row.label,
    data: columns.map((col) => ({
      x: col.label,
      y: lookup.get(`${row.key}::${col.key}`) ?? 0,
    })),
  }));

  return (
    <>
      <ApexChart
        type="heatmap"
        height={Math.max(220, rows.length * 52 + 60)}
        options={options}
        series={series}
      />

      {/* Chú giải thang — bắt buộc với thang liên tục. */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
        <span style={{ ...typo.caption, color: brand.inkMuted }}>Ít</span>
        <div style={{ display: "flex", gap: 2 }}>
          {SEQUENTIAL.map((c) => (
            <span
              key={c}
              aria-hidden
              style={{ width: 26, height: 8, borderRadius: 2, background: c }}
            />
          ))}
        </div>
        <span style={{ ...typo.caption, color: brand.inkMuted }}>
          Nhiều ({formatValue(max)})
        </span>
      </div>

      <ChartTable
        columns={["Ô nhập", ...columns.map((c) => c.label)]}
        rows={rows.map((row) => [
          row.label,
          ...columns.map((col) => formatValue(lookup.get(`${row.key}::${col.key}`) ?? 0)),
        ])}
      />
    </>
  );
}
