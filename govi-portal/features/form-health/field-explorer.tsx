"use client";

import { useCallback, useState, useTransition } from "react";

import {
  Drawer,
  Empty,
  Skeleton,
  Table,
  Tag,
  Typography,
  type TableColumnsType,
} from "@/components/ui";
import { BarList, Heatmap, TimeSeriesChart } from "@/components/ui/charts";
import { CATEGORICAL } from "@/lib/chart-tokens";
import { formatDuration, formatNumber, formatPercent } from "@/lib/format";
import { brand, typo } from "@/lib/theme";

import { fetchFieldDetail } from "./actions";
import { errorLabel, errorShortLabel, eventLabel, procedureLabel } from "./labels";
import type { FieldDetail, FieldErrorMatrix, FieldFriction, RangeKey } from "./types";

type Selection = { procedureId: string; fieldId: string };

/**
 * Khối "đi sâu vào ô nhập": lưới lỗi + bảng xếp hạng, bấm vào bất kỳ đâu cũng
 * mở cùng một drawer chi tiết.
 *
 * Cả hai lối vào (ô heatmap và dòng bảng) dùng CHUNG một state lựa chọn — để
 * cán bộ không phải học hai cách tương tác cho cùng một việc.
 */
export function FieldExplorer({
  matrix,
  friction,
  range,
}: {
  matrix: FieldErrorMatrix;
  friction: FieldFriction[];
  range: RangeKey;
}) {
  const [selection, setSelection] = useState<Selection | null>(null);
  const [detail, setDetail] = useState<FieldDetail | null>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const open = useCallback(
    (next: Selection) => {
      setSelection(next);
      setDetail(null);
      setError(null);
      startTransition(async () => {
        const result = await fetchFieldDetail({ ...next, range });
        if (result.ok) setDetail(result.data);
        else setError(result.error);
      });
    },
    [range],
  );

  const columns: TableColumnsType<FieldFriction> = [
    {
      title: "Ô nhập",
      dataIndex: "fieldId",
      key: "fieldId",
      render: (fieldId: string, row) => (
        <div>
          <Typography.Text strong>{fieldId}</Typography.Text>
          <br />
          <Typography.Text style={{ fontSize: 12, color: brand.inkMuted }}>
            {procedureLabel(row.procedureId)}
          </Typography.Text>
        </div>
      ),
    },
    {
      title: "Lỗi hay gặp",
      dataIndex: "topErrorCode",
      key: "topErrorCode",
      render: (code: string | null) =>
        code ? <Tag color="volcano">{errorLabel(code)}</Tag> : <span>-</span>,
    },
    {
      title: "Số lỗi",
      dataIndex: "errors",
      key: "errors",
      align: "right",
      sorter: (a, b) => a.errors - b.errors,
      render: (n: number) => formatNumber(n),
    },
    {
      title: "Bỏ dở",
      dataIndex: "abandons",
      key: "abandons",
      align: "right",
      sorter: (a, b) => a.abandons - b.abandons,
      render: (n: number) => formatNumber(n),
    },
    {
      title: "TB dừng lại",
      dataIndex: "avgDwellMs",
      key: "avgDwellMs",
      align: "right",
      render: (ms: number | null) => (ms === null ? "-" : formatDuration(ms)),
    },
  ];

  return (
    <>
      <Heatmap
        rows={matrix.fields.map((f) => ({
          key: f.key,
          label: f.fieldId,
          hint: procedureLabel(f.procedureId),
        }))}
        // Tiêu đề cột dùng nhãn NGẮN để cả 5 cột đều còn tiêu đề.
        columns={matrix.errorCodes.map((code) => ({ key: code, label: errorShortLabel(code) }))}
        cells={matrix.cells.map((c) => ({ row: c.field, column: c.errorCode, value: c.count }))}
        formatValue={formatNumber}
        onSelect={(cell) => {
          const field = matrix.fields.find((f) => f.key === cell.row);
          if (field) open({ procedureId: field.procedureId, fieldId: field.fieldId });
        }}
      />

      <div style={{ marginTop: 24 }}>
        <Table<FieldFriction>
          rowKey={(r) => `${r.procedureId}:${r.fieldId}`}
          columns={columns}
          dataSource={friction}
          pagination={false}
          size="middle"
          onRow={(row) => ({
            onClick: () => open({ procedureId: row.procedureId, fieldId: row.fieldId }),
            style: { cursor: "pointer" },
          })}
          locale={{ emptyText: "Chưa có dữ liệu trong khoảng thời gian này" }}
        />
      </div>

      <Drawer
        open={Boolean(selection)}
        onClose={() => setSelection(null)}
        // antd v6: `width` đã deprecate, `size` nhận cả số lẫn "default"/"large".
        size={560}
        destroyOnHidden
        title={
          selection ? (
            <div>
              <div style={{ ...typo.cardTitle, color: brand.ink }}>{selection.fieldId}</div>
              <div style={{ ...typo.caption, color: brand.inkMuted }}>
                {procedureLabel(selection.procedureId)}
              </div>
            </div>
          ) : null
        }
      >
        {pending && !detail ? <Skeleton active paragraph={{ rows: 8 }} /> : null}
        {error ? <Empty description={error} /> : null}
        {detail ? <FieldDetailBody detail={detail} /> : null}
      </Drawer>
    </>
  );
}

/** Nội dung drawer — tách riêng cho dễ đọc, không tái dùng ở đâu khác. */
function FieldDetailBody({ detail }: { detail: FieldDetail }) {
  const stats = [
    { label: "Phiên chạm ô này", value: formatNumber(detail.sessions) },
    {
      label: "TB thời gian dừng",
      value: detail.avgDwellMs === null ? "-" : formatDuration(detail.avgDwellMs),
    },
    {
      label: "TB số lần sửa",
      value:
        detail.avgEditCount === null ? "-" : formatNumber(Math.round(detail.avgEditCount * 10) / 10),
    },
    { label: "Lần bỏ dở tại đây", value: formatNumber(detail.abandons) },
  ];

  const hasErrors = detail.errors.length > 0;
  const hasErrorTrend = detail.daily.some((d) => d.errors > 0);

  return (
    <div style={{ display: "grid", gap: 28 }}>
      {/* Bốn số liệu nền — trả lời "ô này khó tới mức nào" trước khi đi vào chi tiết. */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        {stats.map((s) => (
          <div
            key={s.label}
            style={{ background: brand.sunken, borderRadius: 10, padding: "12px 14px" }}
          >
            <div style={{ ...typo.caption, color: brand.inkMuted }}>{s.label}</div>
            <div
              style={{ ...typo.cardTitle, color: brand.ink, fontVariantNumeric: "tabular-nums" }}
            >
              {s.value}
            </div>
          </div>
        ))}
      </div>

      <section>
        <h3 style={{ ...typo.bodyStrong, color: brand.ink, margin: "0 0 12px" }}>
          Lỗi tại ô này
        </h3>
        {hasErrors ? (
          <BarList
            data={detail.errors.map((e) => ({
              key: e.errorCode,
              label: errorLabel(e.errorCode),
              value: e.count,
              hint: formatPercent(e.share),
            }))}
            formatValue={formatNumber}
            valueColumnLabel="Số lỗi"
          />
        ) : (
          <Empty description="Không có lỗi nào ở ô này" image={Empty.PRESENTED_IMAGE_SIMPLE} />
        )}
      </section>

      <section>
        <h3 style={{ ...typo.bodyStrong, color: brand.ink, margin: "0 0 12px" }}>
          Diễn biến lỗi theo ngày
        </h3>
        {hasErrorTrend ? (
          <TimeSeriesChart
            labels={detail.daily.map((d) => `${d.day.slice(8, 10)}/${d.day.slice(5, 7)}`)}
            series={[
              {
                key: "errors",
                label: "Lỗi",
                color: CATEGORICAL[5],
                points: detail.daily.map((d) => d.errors),
                area: true,
              },
            ]}
            height={180}
            formatValue={formatNumber}
          />
        ) : (
          <Empty description="Chưa đủ dữ liệu để vẽ" image={Empty.PRESENTED_IMAGE_SIMPLE} />
        )}
      </section>

      <section>
        <h3 style={{ ...typo.bodyStrong, color: brand.ink, margin: "0 0 12px" }}>
          Người dân đã làm gì ở ô này
        </h3>
        <BarList
          data={detail.eventCounts.map((e) => ({
            key: e.type,
            label: eventLabel(e.type),
            value: e.count,
          }))}
          formatValue={formatNumber}
          valueColumnLabel="Số sự kiện"
        />
      </section>
    </div>
  );
}
