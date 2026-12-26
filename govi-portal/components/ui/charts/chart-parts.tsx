import { useState } from "react";

import { brand, typo } from "@/lib/theme";

/**
 * Mảnh ghép quanh biểu đồ: chú giải và "bảng số liệu song sinh". Bản thân biểu
 * đồ do ApexCharts vẽ (xem `apex-base.tsx`) — tooltip/hover là của Apex.
 *
 * CỐ Ý KHÔNG khai `"use client"` ở đây (và ở các file biểu đồ khác). Cửa ngõ
 * client duy nhất là `apex-base.tsx`; file nào khai directive sẽ bị Next coi là
 * *client entry* và cấm nhận prop hàm (`formatValue`, `onSelect`), trong khi
 * biểu đồ thì đương nhiên cần callback.
 *
 * Vì sao có bảng số liệu: tooltip CHỈ được bổ trợ, không bao giờ là đường duy
 * nhất đọc được số. Ngoài ra bảng màu categorical có 3 slot dưới 3:1 tương phản
 * (xem `lib/chart-tokens.ts`) — kênh bù bắt buộc chính là nhãn trực tiếp + bảng
 * này. Bỏ bảng đi là biểu đồ không còn hợp lệ về khả năng tiếp cận.
 */

/* ─────────────────────────── Chú giải ─────────────────────────── */

export type LegendItem = { label: string; color: string; value?: string };

/**
 * Chú giải LUÔN hiện khi có từ 2 series — danh tính không bao giờ chỉ dựa vào
 * màu. Một series thì không cần hộp chú giải (tiêu đề đã nói rõ đang vẽ gì).
 */
export function ChartLegend({ items }: { items: LegendItem[] }) {
  if (items.length < 2) return null;
  return (
    <ul
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: "6px 18px",
        margin: "0 0 12px",
        padding: 0,
        listStyle: "none",
      }}
    >
      {items.map((it) => (
        <li key={it.label} style={{ display: "flex", alignItems: "center", gap: 7 }}>
          <span
            aria-hidden
            style={{
              width: 10,
              height: 10,
              borderRadius: 3,
              background: it.color,
              flex: "0 0 auto",
            }}
          />
          {/* Chữ mặc màu chữ, KHÔNG mặc màu dữ liệu — chấm màu bên cạnh mới là kênh danh tính. */}
          <span style={{ ...typo.caption, color: brand.inkBody }}>{it.label}</span>
          {it.value ? (
            <span style={{ ...typo.caption, color: brand.inkMuted }}>{it.value}</span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/* ──────────────────── Bảng số liệu song sinh ──────────────────── */

export type ChartTableProps = {
  columns: string[];
  rows: (string | number)[][];
  /** Nhãn nút mở/đóng. */
  label?: string;
};

/**
 * Bản WCAG-sạch của biểu đồ: mọi giá trị đọc được không cần màu, không cần hover.
 * Mặc định thu gọn để không lấn biểu đồ, nhưng luôn có mặt.
 */
export function ChartTable({ columns, rows, label = "Xem số liệu" }: ChartTableProps) {
  const [open, setOpen] = useState(false);

  return (
    <div style={{ marginTop: 12 }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        style={{
          appearance: "none",
          border: 0,
          background: "transparent",
          padding: "4px 0",
          cursor: "pointer",
          color: brand.inkMuted,
          ...typo.caption,
          textDecoration: "underline",
          textUnderlineOffset: 3,
        }}
      >
        {open ? "Ẩn số liệu" : label}
      </button>

      {open ? (
        <div style={{ overflowX: "auto", marginTop: 8 }}>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              ...typo.caption,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            <thead>
              <tr>
                {columns.map((c, i) => (
                  <th
                    key={c}
                    scope="col"
                    style={{
                      textAlign: i === 0 ? "left" : "right",
                      padding: "6px 10px",
                      color: brand.inkMuted,
                      fontWeight: 500,
                      borderBottom: `1px solid ${brand.border}`,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, ri) => (
                <tr key={ri}>
                  {row.map((cell, ci) => (
                    <td
                      key={ci}
                      style={{
                        textAlign: ci === 0 ? "left" : "right",
                        padding: "6px 10px",
                        color: ci === 0 ? brand.inkBody : brand.ink,
                        borderBottom: `1px solid ${brand.borderFaint}`,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}

/** Trạng thái rỗng dùng chung — biểu đồ không có dữ liệu thì nói thẳng. */
export function ChartEmpty({ note = "Chưa có dữ liệu trong khoảng thời gian này" }) {
  return (
    <div
      style={{
        display: "grid",
        placeItems: "center",
        minHeight: 140,
        color: brand.inkMuted,
        ...typo.body,
      }}
    >
      {note}
    </div>
  );
}
