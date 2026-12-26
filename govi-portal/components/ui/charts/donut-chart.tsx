import type { ApexOptions } from "apexcharts";

import { CATEGORICAL, MARK } from "@/lib/chart-tokens";
import { brand, typo } from "@/lib/theme";

import { ApexChart } from "./apex-base";
import { ChartEmpty, ChartTable } from "./chart-parts";

export type DonutSlice = { key: string; label: string; value: number };

export type DonutChartProps = {
  slices: DonutSlice[];
  /** Chữ nhỏ dưới tổng ở tâm. */
  centerNote?: string;
  formatValue?: (n: number) => string;
  formatPercent?: (ratio: number) => string;
  onSelect?: (slice: DonutSlice) => void;
};

/**
 * Vòng khuyên phần-trên-tổng. Tối đa 6 lát — quá số đó các lát cạnh nhau nhoè
 * vào nhau, lúc ấy bảng số liệu mới là dạng đúng. Không dùng để so hai giá trị
 * gần nhau (mắt người đọc góc rất kém) — chỗ đó dùng thanh ngang.
 */
export function DonutChart({
  slices,
  centerNote,
  formatValue = (n) => String(n),
  formatPercent = (r) => `${Math.round(r * 100)}%`,
  onSelect,
}: DonutChartProps) {
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  if (!slices.length || total === 0) return <ChartEmpty />;

  const options: ApexOptions = {
    chart: {
      type: "donut",
      // CHỈ thêm khoá `events` khi thật sự có handler. Apex 6 bail lặng lẽ
      // (không throw, không vẽ gì) nếu `events` tồn tại mà bằng undefined.
      ...(onSelect
        ? {
            events: {
              dataPointSelection: (_event: unknown, _chart: unknown, opts?: { dataPointIndex: number }) => {
                const picked = opts ? slices[opts.dataPointIndex] : undefined;
                if (picked) onSelect(picked);
              },
            },
          }
        : {}),
    },
    labels: slices.map((s) => s.label),
    colors: slices.map((_, i) => CATEGORICAL[i % CATEGORICAL.length]),
    // Khoảng hở màu nền tách hai lát — tách bằng khoảng trắng, không vẽ viền.
    stroke: { width: MARK.surfaceGap, colors: [brand.surface] },
    plotOptions: {
      pie: {
        donut: {
          size: "70%",
          labels: {
            show: true,
            name: { fontSize: `${typo.caption.fontSize}px`, color: brand.inkMuted },
            value: {
              fontSize: "24px",
              fontWeight: 600,
              color: brand.ink,
              formatter: (val: string) => formatValue(Number(val)),
            },
            total: {
              show: true,
              label: centerNote ?? "Tổng",
              fontSize: `${typo.caption.fontSize}px`,
              color: brand.inkMuted,
              formatter: () => formatValue(total),
            },
          },
        },
      },
    },
    dataLabels: { enabled: false }, // số nằm ở chú giải bên cạnh, không rắc lên vòng
    tooltip: {
      y: { formatter: (v: number) => `${formatValue(v)} · ${formatPercent(v / total)}` },
    },
    legend: { show: false },
  };

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
      {/* Bề rộng cố định: Apex đo bề rộng từ phần tử cha, cha co về 0 thì nó không vẽ gì. */}
      <div style={{ flex: "0 0 240px", width: 240 }}>
        <ApexChart
          type="donut"
          height={240}
          options={options}
          series={slices.map((s) => s.value)}
        />
      </div>

      <div style={{ flex: 1, minWidth: 190 }}>
        {/* Chú giải tự dựng: có kèm SỐ, nên danh tính không bao giờ chỉ dựa vào màu. */}
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 9 }}>
          {slices.map((s, i) => (
            <li key={s.key} style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span
                aria-hidden
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 3,
                  background: CATEGORICAL[i % CATEGORICAL.length],
                  flex: "0 0 auto",
                }}
              />
              {/* Chữ mặc màu chữ, không mặc màu dữ liệu. */}
              <span style={{ ...typo.body, color: brand.inkBody, flex: 1, minWidth: 0 }}>
                {s.label}
              </span>
              <span
                style={{
                  ...typo.bodyMedium,
                  color: brand.ink,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {formatPercent(s.value / total)}
              </span>
            </li>
          ))}
        </ul>

        <ChartTable
          columns={["Hạng mục", "Số lượng", "Tỉ trọng"]}
          rows={slices.map((s) => [
            s.label,
            formatValue(s.value),
            formatPercent(s.value / total),
          ])}
        />
      </div>
    </div>
  );
}
