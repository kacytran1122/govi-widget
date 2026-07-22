import type { ApexOptions } from "apexcharts";

import { MARK, ORDINAL } from "@/lib/chart-tokens";
import { brand, typo } from "@/lib/theme";

import { ApexChart } from "./apex-base";
import { ChartEmpty, ChartTable } from "./chart-parts";

export type FunnelStage = {
  key: string;
  label: string;
  value: number;
  /** Giải thích bậc này nghĩa là gì — hiện dưới danh sách rơi rớt. */
  note?: string;
};

export type FunnelChartProps = {
  stages: FunnelStage[];
  formatValue?: (n: number) => string;
  formatPercent?: (ratio: number) => string;
};

/**
 * Phễu chuyển đổi: mở biểu mẫu → soát → nộp.
 *
 * Đây là danh mục CÓ THỨ TỰ (đổi chỗ hai bậc là sai nghĩa) nên dùng thang thứ
 * bậc một sắc đậm dần — người đọc thấy được thứ tự ngay trong màu. Khác hẳn
 * danh mục định danh (mã lỗi) vốn dùng chung một màu.
 */
export function FunnelChart({
  stages,
  formatValue = (n) => String(n),
  formatPercent = (r) => `${Math.round(r * 100)}%`,
}: FunnelChartProps) {
  if (!stages.length) return <ChartEmpty />;

  const first = stages[0]?.value || 0;

  const options: ApexOptions = {
    chart: { type: "funnel" },
    // Đậm dần theo bậc — màu chính là kênh thể hiện thứ tự.
    colors: stages.map((_, i) => ORDINAL[Math.min(i, ORDINAL.length - 1)]),
    plotOptions: {
      bar: {
        horizontal: true,
        isFunnel: true,
        borderRadius: MARK.barEndRadius,
        distributed: true,
        barHeight: "78%",
      },
    },
    dataLabels: {
      enabled: true,
      // Chữ nằm TRONG mảng màu — Apex tự đảo trắng/mực theo độ sáng nền.
      formatter: (val: number) =>
        `${formatValue(val)} · ${formatPercent(first ? val / first : 0)}`,
      style: { fontSize: `${typo.caption.fontSize}px`, fontWeight: 500 },
      dropShadow: { enabled: false },
    },
    xaxis: { categories: stages.map((s) => s.label), labels: { show: false } },
    yaxis: {
      labels: { style: { fontSize: `${typo.body.fontSize}px`, colors: brand.inkBody } },
    },
    grid: { show: false },
    tooltip: { enabled: false }, // giá trị đã nằm sẵn trên từng bậc
  };

  return (
    <>
      <ApexChart
        type="funnel"
        height={Math.max(200, stages.length * 62 + 30)}
        options={options}
        series={[{ name: "Phiên", data: stages.map((s) => s.value) }]}
      />

      {/* Rơi rớt so với bậc LIỀN TRƯỚC — đó mới là chỗ đáng sửa, và phễu không
          tự nói ra được con số này. */}
      <ul style={{ listStyle: "none", margin: "4px 0 0", padding: 0, display: "grid", gap: 6 }}>
        {stages.map((stage, i) => {
          const previous = i > 0 ? stages[i - 1].value : null;
          const dropOff = previous && previous > 0 ? 1 - stage.value / previous : null;
          if (dropOff === null || dropOff <= 0) return null;
          return (
            <li key={stage.key} style={{ ...typo.caption, color: brand.inkBody }}>
              <span style={{ color: brand.danger, fontWeight: 600 }}>
                −{formatPercent(dropOff)}
              </span>{" "}
              rơi rớt ở bước “{stage.label}”
              {stage.note ? ` (${stage.note})` : ""}
            </li>
          );
        })}
      </ul>

      <ChartTable
        columns={["Bậc", "Số phiên", "So với bậc đầu"]}
        rows={stages.map((s) => [
          s.label,
          formatValue(s.value),
          formatPercent(first ? s.value / first : 0),
        ])}
      />
    </>
  );
}
