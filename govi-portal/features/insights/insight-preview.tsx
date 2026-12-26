"use client";

import type { Insight } from "./types";

/**
 * Xem trước callout ĐÚNG NHƯ người dân sẽ thấy trên cổng.
 *
 * Đây là thứ quyết định màn duyệt có dùng được không: cán bộ không duyệt được
 * một object JSON — họ cần thấy đúng khung, đúng chữ, đúng thứ tự.
 *
 * ⚠️ TRÙNG LẶP CÓ CHỦ Ý — markup này là bản sao của `.gv-nudge` trong
 * `govi-widget/apps/extension/ui.js` (hàm `renderNudge`). Extension là buildless,
 * không chia sẻ code với portal được. SỬA MỘT BÊN THÌ SỬA CẢ BÊN KIA.
 *
 * Màu lấy nguyên của extension (accent `#ce7a58`) chứ KHÔNG dùng `brand.accent`
 * của portal — mục đích là tái hiện trung thực, không phải hoà vào giao diện portal.
 */
export function InsightPreview({ insight }: { insight: Insight }) {
  const examples = insight.examples ?? [];
  return (
    <div
      style={{
        position: "relative",
        padding: "11px 13px",
        borderRadius: 9,
        fontSize: 12.5,
        lineHeight: 1.55,
        border: "1px solid #ecd5ca",
        background: "#fbf4f1",
        color: "#7a4a34",
      }}
    >
      <span
        aria-hidden
        style={{
          position: "absolute",
          top: 7,
          right: 8,
          opacity: 0.5,
          fontSize: 15,
          lineHeight: "20px",
        }}
      >
        ×
      </span>
      <span
        style={{
          display: "block",
          fontWeight: 600,
          marginBottom: 3,
          paddingRight: 20,
        }}
      >
        {insight.statPrefix}
      </span>
      <span>{insight.body}</span>
      {examples.length > 0 && (
        <span style={{ display: "block", marginTop: 6, fontSize: 12, opacity: 0.85 }}>
          Hay gặp: {examples.join(" · ")}
        </span>
      )}
      {insight.warning && (
        <span
          style={{
            display: "block",
            marginTop: 7,
            paddingTop: 7,
            borderTop: "1px solid #ecd5ca",
            fontWeight: 500,
          }}
        >
          {insight.warning}
        </span>
      )}
      {insight.citation?.text && (
        <cite
          style={{
            display: "block",
            marginTop: 5,
            fontStyle: "normal",
            fontSize: 11.5,
            opacity: 0.7,
          }}
        >
          {insight.citation.text}
        </cite>
      )}
    </div>
  );
}
