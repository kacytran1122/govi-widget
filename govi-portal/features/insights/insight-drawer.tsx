"use client";

import { useState, useTransition } from "react";

import { App, Button, DeltaPill, Drawer, Flex, Input, Pill, Space } from "@/components/ui";
import { errorLabel } from "@/features/form-health/labels";
import { formatDateTime, formatDuration, formatPercent } from "@/lib/format";
import { brand, radius, typo } from "@/lib/theme";

import { approveInsight, rejectInsight, retireInsight } from "./actions";
import { InsightPreview } from "./insight-preview";
import {
  STATUS_LABELS,
  STATUS_TONES,
  type Effectiveness,
  type Evidence,
  type Insight,
} from "./types";

/**
 * Drawer duyệt một gợi ý.
 *
 * Bố cục theo đúng thứ tự cán bộ cần để quyết: (1) thấy người dân sẽ thấy gì,
 * (2) thấy bằng chứng vì sao AI đề xuất, (3) sửa chữ nếu cần, (4) quyết.
 *
 * Sửa-rồi-duyệt là MỘT thao tác: gợi ý AI hiếm khi đúng chữ ngay lần đầu, bắt
 * sửa ở màn khác rồi quay lại duyệt là thiết kế tồi.
 *
 * Người gọi PHẢI truyền `key={insight.id}` — state ô sửa khởi tạo thẳng từ prop,
 * nên đổi gợi ý thì remount. Cách này thay cho việc đồng bộ state trong
 * `useEffect` (gây cascading render, và ESLint chặn).
 */
export function InsightDrawer({
  insight,
  effect,
  onClose,
}: {
  insight: Insight;
  /** Kết quả đo holdout. `null` khi gợi ý chưa từng phát sóng (spec §5). */
  effect: Effectiveness | null;
  onClose: () => void;
}) {
  const { message } = App.useApp();
  const [pending, startTransition] = useTransition();

  const [note, setNote] = useState("");
  const [body, setBody] = useState(insight.body);
  const [warning, setWarning] = useState(insight.warning ?? "");
  // `examples` sửa dưới dạng một dòng ngăn bởi dấu phẩy — mảng ≤5 chuỗi ngắn
  // không đáng dựng một trình soạn thẻ riêng.
  const [examples, setExamples] = useState((insight.examples ?? []).join(", "));

  const parsedExamples = examples
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 5);

  const dirty =
    body !== insight.body ||
    warning !== (insight.warning ?? "") ||
    parsedExamples.join("\0") !== (insight.examples ?? []).join("\0");

  const patch = dirty
    ? { body, warning: warning || undefined, examples: parsedExamples }
    : undefined;

  function run(
    label: string,
    fn: () => Promise<{ ok: boolean; error?: string }>,
  ) {
    startTransition(async () => {
      const result = await fn();
      if (result.ok) {
        message.success(label);
        onClose();
      } else {
        message.error(result.error ?? "Có lỗi xảy ra.");
      }
    });
  }

  return (
    <Drawer
      open
      onClose={onClose}
      // antd v6: `width` đã deprecate, `size` nhận cả số lẫn "default"/"large".
      size={640}
      destroyOnHidden
      title={
        <div>
          <div style={{ ...typo.cardTitle, color: brand.ink }}>{insight.fieldId}</div>
          <div style={{ ...typo.caption, color: brand.inkMuted }}>
            {insight.procedureId} ·{" "}
            <Pill tone={STATUS_TONES[insight.status]} dot>
              {STATUS_LABELS[insight.status]}
            </Pill>
          </div>
        </div>
      }
    >
      <Section title="Người dân sẽ thấy" hint="Đúng khung callout hiện trên cổng.">
        <InsightPreview
          insight={{
            ...insight,
            body: body || insight.body,
            warning: warning || null,
            examples: parsedExamples,
          }}
        />
        <div style={{ ...typo.caption, color: brand.inkMuted, marginTop: 8 }}>
          Hiện sau khi người dân ngập ngừng {formatDuration(insight.triggerIdleMs)} ở ô này
          {insight.relatedFieldId ? ` · nối tới ô “${insight.relatedFieldId}”` : ""}
        </div>
      </Section>

      {insight.status === "approved" && (
        <Section
          title="Từ khi phát sóng"
          hint="So nhóm thấy callout với nhóm bị nín ngẫu nhiên 10% - cùng điều kiện, khác đúng một thứ."
        >
          <EffectPanel effect={effect} />
        </Section>
      )}

      <Section
        title="Bằng chứng"
        hint="Số do SQL tính từ telemetry - AI không sinh ra con số nào."
      >
        <EvidenceGrid evidence={insight.evidence} />
        <div style={{ ...typo.caption, color: brand.inkMuted, marginTop: 10 }}>
          {insight.model || "-"}
          {insight.generatedAt ? ` · sinh lúc ${formatDateTime(insight.generatedAt)}` : ""}
        </div>
      </Section>

      <Section title="Sửa câu chữ" hint="Bỏ trống phần cảnh báo nếu không cần.">
        <Input.TextArea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={3}
          maxLength={300}
          showCount
          placeholder="Câu gợi ý chính"
        />
        <div style={{ height: 10 }} />
        {/* Có ô này vì `examples` hiện NGAY trong callout ("Hay gặp: …") mà trước
            đây cán bộ chỉ xem được chứ không sửa được — trong khi đó chính là
            chỗ AI hay đưa ví dụ lệch ngữ cảnh địa phương nhất. */}
        <Input
          value={examples}
          onChange={(e) => setExamples(e.target.value)}
          placeholder="Ví dụ hay gặp, cách nhau bởi dấu phẩy (tối đa 5)"
          maxLength={220}
        />
        <div style={{ height: 10 }} />
        <Input.TextArea
          value={warning}
          onChange={(e) => setWarning(e.target.value)}
          rows={2}
          maxLength={300}
          showCount
          placeholder="Cảnh báo ràng buộc chéo (không bắt buộc)"
        />
      </Section>

      {/* Không còn ô "tên người duyệt": danh tính lấy từ phiên đăng nhập, backend
          tự ghi. Bắt cán bộ gõ lại tên mình vừa thừa vừa bịa được. */}
      <Section title="Ghi chú duyệt">
        <Input.TextArea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          maxLength={500}
          placeholder="Ghi chú (bắt buộc khi từ chối)"
        />
      </Section>

      <Space wrap>
        {insight.status !== "approved" && (
          <Button
            type="primary"
            loading={pending}
            onClick={() =>
              run("Đã duyệt - gợi ý bắt đầu hiện cho người dân.", () =>
                approveInsight({
                  id: insight.id,
                  reviewNote: note || undefined,
                  patch,
                }),
              )
            }
          >
            Duyệt &amp; phát sóng
          </Button>
        )}
        {insight.status === "approved" && (
          <Button
            danger
            loading={pending}
            onClick={() =>
              run("Đã gỡ khỏi cổng.", () =>
                retireInsight({ id: insight.id, reviewNote: note || undefined }),
              )
            }
          >
            Gỡ khỏi cổng
          </Button>
        )}
        {insight.status === "draft" && (
          <Button
            danger
            loading={pending}
            onClick={() => {
              if (!note.trim()) {
                message.warning("Từ chối phải kèm lý do - người sau cần biết vì sao.");
                return;
              }
              run("Đã từ chối. Ô này sẽ không được đề xuất lại.", () =>
                rejectInsight({ id: insight.id, reviewNote: note }),
              );
            }}
          >
            Từ chối
          </Button>
        )}
        <Button onClick={onClose}>Đóng</Button>
      </Space>

      {insight.reviewedBy && (
        <div style={{ ...typo.caption, color: brand.inkMuted, marginTop: 14 }}>
          {STATUS_LABELS[insight.status]} bởi {insight.reviewedBy}
          {insight.reviewedAt ? ` lúc ${formatDateTime(insight.reviewedAt)}` : ""}
          {insight.reviewNote ? ` - “${insight.reviewNote}”` : ""}
        </div>
      )}
    </Drawer>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div style={{ marginBottom: 22 }}>
      <div style={{ ...typo.cardTitle, color: brand.ink, marginBottom: 2 }}>{title}</div>
      {hint && (
        <div style={{ ...typo.caption, color: brand.inkMuted, marginBottom: 8 }}>{hint}</div>
      )}
      {children}
    </div>
  );
}

/** Hai nhánh của phép so, viết một lần vì cả ba trạng thái đều cần. */
function ArmLine({ effect }: { effect: Effectiveness }) {
  return (
    <div style={{ ...typo.caption, color: brand.inkMuted }}>
      {effect.shown.sessions} phiên thấy callout (lỗi {formatPercent(effect.shown.errorRate)}, bỏ
      dở {formatPercent(effect.shown.abandonRate)}) · {effect.held.sessions} phiên đối chứng (lỗi{" "}
      {formatPercent(effect.held.errorRate)}, bỏ dở {formatPercent(effect.held.abandonRate)})
    </div>
  );
}

/**
 * Gợi ý này có cứu được ai không (spec §5).
 *
 * BA trạng thái, không phải hai. Trước đây chỉ có "chưa đủ mẫu" và "kết luận",
 * nên một gợi ý đủ mẫu là lập tức được diễn giải — kể cả khi chênh lệch thuần
 * tuý là nhiễu. Đã gặp thật: 220 phiên thấy callout / 25 phiên đối chứng cho ra
 * delta +64.8%, trông như gợi ý phản tác dụng, nhưng p=0.26 — tức khoảng một
 * phần tư khả năng xảy ra ngay cả khi gợi ý chẳng ảnh hưởng gì. Cán bộ đọc con
 * số đó sẽ gỡ một gợi ý không có vấn đề gì.
 *
 * LUẬT CỨNG: `significant === false` thì KHÔNG vẽ `DeltaPill` và KHÔNG diễn giải
 * dấu của delta. Con số vẫn hiện để cán bộ tự nhìn, nhưng không kèm kết luận.
 */
function EffectPanel({ effect }: { effect: Effectiveness | null }) {
  if (!effect || !effect.enoughSample) {
    const seen = effect?.shown.sessions ?? 0;
    const held = effect?.held.sessions ?? 0;
    const need = effect?.heldSessionsNeeded ?? null;
    return (
      <div style={{ ...typo.caption, color: brand.inkMuted }}>
        Chưa đủ dữ liệu để kết luận - mới {seen} phiên thấy callout và {held} phiên đối chứng.
        {need !== null && ` Cần thêm khoảng ${need} phiên đối chứng nữa.`} Con số hiệu quả chỉ
        hiện khi mẫu đủ lớn để không đánh lừa.
      </div>
    );
  }

  // Đủ mẫu nhưng chênh lệch không phân biệt được với dao động ngẫu nhiên.
  if (!effect.significant) {
    return (
      <div>
        <div style={{ ...typo.bodyStrong, color: brand.ink, marginBottom: 6 }}>
          Chưa kết luận được
        </div>
        <ArmLine effect={effect} />
        <div style={{ ...typo.caption, color: brand.inkMuted, marginTop: 6 }}>
          Chênh lệch giữa hai nhóm nằm trong khoảng dao động ngẫu nhiên
          {effect.pValue !== null && ` (p = ${effect.pValue.toFixed(2)})`} - chưa đủ cơ sở để nói
          gợi ý này có tác dụng hay không. Cứ để chạy thêm.
        </div>
      </div>
    );
  }

  // `errorDelta` âm = nhóm thấy callout ít lỗi hơn = đang có tác dụng.
  const delta = effect.errorDelta;
  const helping = delta !== null && delta < 0;

  return (
    <div>
      <Flex align="center" gap={10} style={{ marginBottom: 6 }}>
        {/* `DeltaPill` của hệ thiết kế: `up` xanh / `down` đỏ, ý nghĩa tốt-xấu do
            chỗ gọi quyết định. Ở đây LỖI GIẢM là tin mừng, nên delta âm → `up`.
            Đây đúng là chỗ pill đó sinh ra để dùng, không nên tự tô màu chữ. */}
        {delta !== null && (
          <DeltaPill value={formatPercent(Math.abs(delta))} tone={helping ? "up" : "down"} />
        )}
        <span style={{ ...typo.bodyStrong, color: brand.ink }}>
          {delta === null
            ? "Nhóm đối chứng không ai gặp lỗi ở ô này - chưa có gì để so."
            : helping
              ? "lỗi ở ô này ít hơn nhóm đối chứng"
              : "lỗi ở ô này KHÔNG ít hơn nhóm đối chứng"}
        </span>
      </Flex>
      <ArmLine effect={effect} />
      {effect.pValue !== null && (
        <div style={{ ...typo.caption, color: brand.inkMuted, marginTop: 6 }}>
          Chênh lệch này không phải do ngẫu nhiên (p = {effect.pValue.toFixed(2)}).
        </div>
      )}
      {!helping && delta !== null && (
        <div style={{ ...typo.caption, color: brand.inkMuted, marginTop: 6 }}>
          Chạy đủ lâu mà vẫn thế thì lượt phân tích sau sẽ tự gỡ gợi ý này khỏi cổng.
        </div>
      )}
    </div>
  );
}

function EvidenceGrid({ evidence }: { evidence: Evidence }) {
  const items: Array<[string, string]> = [
    ["Số phiên chạm ô", evidence.sessionsAnalyzed?.toString() ?? "-"],
    [
      "Dừng lâu (p90)",
      evidence.p90DwellMs ? formatDuration(evidence.p90DwellMs) : "-",
    ],
    [
      "Sửa lại ≥2 lần",
      evidence.repeatEditRate != null ? formatPercent(evidence.repeatEditRate) : "-",
    ],
    ["Tỉ lệ lỗi", evidence.errorRate != null ? formatPercent(evidence.errorRate) : "-"],
    [
      "Bỏ dở tại ô",
      evidence.abandonRate != null ? formatPercent(evidence.abandonRate) : "-",
    ],
    ["Lỗi hay gặp", evidence.topErrorCode ? errorLabel(evidence.topErrorCode) : "-"],
  ];

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
        gap: 10,
      }}
    >
      {items.map(([label, value]) => (
        <div
          key={label}
          style={{
            padding: "9px 11px",
            borderRadius: radius.control,
            background: brand.sunken,
            border: `1px solid ${brand.border}`,
          }}
        >
          <div style={{ ...typo.caption, color: brand.inkMuted }}>{label}</div>
          <div style={{ ...typo.bodyStrong, color: brand.ink }}>{value}</div>
        </div>
      ))}
    </div>
  );
}
