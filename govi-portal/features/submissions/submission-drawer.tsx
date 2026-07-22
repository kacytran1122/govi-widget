"use client";

import { useEffect, useState, useTransition } from "react";

import { App, Button, Drawer, Empty, Space, Spin, Tag, Typography } from "@/components/ui";
import { TextArea } from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import { brand, typo } from "@/lib/theme";

import { loadSubmission, reviewSubmission } from "./actions";
import type { Issue, SubmissionDetail } from "./queries";
import { STATUS_LABELS } from "./schema";

/**
 * Drawer duyệt một hồ sơ.
 *
 * Bố cục theo đúng thứ tự cán bộ cần để quyết — cùng nguyên tắc với
 * `features/insights/insight-drawer.tsx`:
 *   1. AI cảnh báo gì (thứ dễ bỏ sót nhất, nên đặt trên cùng)
 *   2. Người dân khai gì
 *   3. Giấy tờ kèm theo
 *   4. Quyết
 *
 * AI CHỈ LÀ GỢI Ý: nút Duyệt không bao giờ bị khoá vì còn cảnh báo. Nhưng nếu
 * duyệt trong khi còn lỗi mức `error` thì backend ghi `overrodeAiIssues` — và
 * chỗ này nói trước cho cán bộ biết điều đó, thay vì ghi lén sau lưng.
 */

const SEVERITY_TONE: Record<Issue["severity"], { color: string; label: string }> = {
  error: { color: "red", label: "Lỗi" },
  warning: { color: "gold", label: "Cảnh báo" },
  info: { color: "blue", label: "Lưu ý" },
};

export function SubmissionDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const { message } = App.useApp();
  const [pending, startTransition] = useTransition();
  const [data, setData] = useState<SubmissionDetail | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [note, setNote] = useState("");

  useEffect(() => {
    let alive = true;
    loadSubmission({ id }).then((res) => {
      if (!alive) return;
      if (res.ok) setData(res.data);
      else setFailed(res.error);
    });
    // Hồ sơ khác thì bỏ kết quả của lần nạp trước — người gọi truyền `key={id}`
    // nên thường là remount, nhưng đóng cờ ở đây để không set state sau unmount.
    return () => {
      alive = false;
    };
  }, [id]);

  function decide(decision: "approved" | "rejected") {
    startTransition(async () => {
      const res = await reviewSubmission({ id, decision, note: note.trim() || undefined });
      if (res.ok) {
        message.success(decision === "approved" ? "Đã duyệt hồ sơ" : "Đã từ chối hồ sơ");
        onClose();
      } else {
        message.error(res.error);
      }
    });
  }

  const issues = data?.aiIssues ?? [];
  const errorCount = issues.filter((i) => i.severity === "error").length;
  const decided = data?.status === "approved" || data?.status === "rejected";

  return (
    <Drawer
      open
      onClose={onClose}
      size={720}
      destroyOnHidden
      title={
        <div>
          <div style={{ ...typo.cardTitle, color: brand.ink }}>
            {data?.citizenName ?? "Hồ sơ kê khai"}
          </div>
          <div style={{ ...typo.caption, color: brand.inkMuted }}>
            {data?.procedureId ?? "…"}
            {data ? (
              <>
                {" · "}
                <Tag>{STATUS_LABELS[data.status] ?? data.status}</Tag>
              </>
            ) : null}
          </div>
        </div>
      }
      footer={
        data && !decided ? (
          <Space>
            <Button type="primary" loading={pending} onClick={() => decide("approved")}>
              Duyệt hồ sơ
            </Button>
            <Button danger loading={pending} onClick={() => decide("rejected")}>
              Từ chối
            </Button>
            {errorCount > 0 ? (
              <Typography.Text style={{ ...typo.caption, color: brand.inkMuted }}>
                Còn {errorCount} lỗi AI nêu - vẫn duyệt được, nhưng hệ thống sẽ ghi lại.
              </Typography.Text>
            ) : null}
          </Space>
        ) : null
      }
    >
      {failed ? <Empty description={failed} /> : null}
      {!data && !failed ? <Spin /> : null}

      {data ? (
        <>
          <Section
            title="AI soát trước"
            hint={
              !data.aiScanned
                ? "AI KHÔNG đọc được hồ sơ này - cần soát thủ công toàn bộ."
                : issues.length === 0
                  ? "AI không thấy lỗi nào."
                  : `AI nêu ${issues.length} điểm, soát lúc ${formatDateTime(data.aiScannedAt!)}.`
            }
          >
            {/* Phân biệt rõ "đã soát, sạch" với "chưa ai soát" — hai thứ trông
                giống nhau (đều không có cảnh báo) nhưng ý nghĩa ngược nhau. */}
            {!data.aiScanned ? (
              <Tag color="orange">Chưa soát được bằng AI</Tag>
            ) : issues.length === 0 ? (
              <Tag color="green">Không có cảnh báo</Tag>
            ) : (
              <Space direction="vertical" style={{ width: "100%" }} size={10}>
                {issues.map((issue, idx) => (
                  <IssueCard key={`${issue.fieldId ?? "form"}-${idx}`} issue={issue} />
                ))}
              </Space>
            )}
          </Section>

          <Section title="Người dân đã khai">
            {Object.keys(data.values).length === 0 ? (
              <Empty description="Không có dữ liệu" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            ) : (
              <dl style={{ margin: 0 }}>
                {Object.entries(data.values).map(([key, value]) => (
                  <div
                    key={key}
                    style={{
                      display: "flex",
                      gap: 12,
                      padding: "7px 0",
                      borderBottom: `1px solid ${brand.border}`,
                    }}
                  >
                    <dt style={{ ...typo.caption, color: brand.inkMuted, width: 190, flex: "0 0 auto" }}>
                      {key}
                    </dt>
                    <dd style={{ margin: 0, color: brand.ink }}>{value || "-"}</dd>
                  </div>
                ))}
              </dl>
            )}
          </Section>

          <Section
            title="Giấy tờ đính kèm"
            hint="Mở trong tab mới - backend kiểm phiên rồi mới trả file."
          >
            {data.documents.length === 0 ? (
              <Empty description="Không có giấy tờ" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            ) : (
              <Space direction="vertical" size={6} style={{ width: "100%" }}>
                {data.documents.map((doc) => (
                  <div key={doc.id}>
                    <a href={`/api/ho-so/${data.id}/giay-to/${doc.id}`} target="_blank" rel="noreferrer">
                      {doc.fileName}
                    </a>
                    <Typography.Text style={{ ...typo.caption, color: brand.inkMuted, marginLeft: 8 }}>
                      {doc.fieldId} · {Math.round(doc.size / 1024)} KB
                    </Typography.Text>
                  </div>
                ))}
              </Space>
            )}
          </Section>

          {decided ? (
            <Section title="Đã quyết">
              <Typography.Paragraph style={{ margin: 0 }}>
                {STATUS_LABELS[data.status]} bởi <b>{data.reviewedBy ?? "-"}</b>
                {data.reviewedAt ? ` lúc ${formatDateTime(data.reviewedAt)}` : ""}.
                {data.overrodeAiIssues ? " Cán bộ duyệt dù AI còn nêu lỗi." : ""}
              </Typography.Paragraph>
              {data.reviewNote ? (
                <Typography.Paragraph style={{ margin: "6px 0 0", color: brand.inkMuted }}>
                  Ghi chú: {data.reviewNote}
                </Typography.Paragraph>
              ) : null}
            </Section>
          ) : (
            <Section title="Ghi chú khi duyệt" hint="Lưu cùng quyết định, không bắt buộc.">
              <TextArea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ví dụ: đã đối chiếu bản gốc tại quầy."
              />
            </Section>
          )}
        </>
      ) : null}
    </Drawer>
  );
}

function IssueCard({ issue }: { issue: Issue }) {
  const tone = SEVERITY_TONE[issue.severity] ?? SEVERITY_TONE.info;
  return (
    <div
      style={{
        border: `1px solid ${brand.border}`,
        borderRadius: 10,
        padding: "11px 13px",
      }}
    >
      <Space size={8} style={{ marginBottom: 4 }}>
        <Tag color={tone.color}>{tone.label}</Tag>
        {issue.fieldId ? (
          <Typography.Text style={{ ...typo.caption, color: brand.inkMuted }}>
            {issue.fieldId}
          </Typography.Text>
        ) : null}
      </Space>
      <Typography.Paragraph style={{ margin: 0, color: brand.ink }}>
        {issue.message}
      </Typography.Paragraph>
      {issue.fix ? (
        <Typography.Paragraph style={{ margin: "4px 0 0", color: brand.inkMuted }}>
          {issue.fix}
        </Typography.Paragraph>
      ) : null}
      {issue.citation ? (
        <Typography.Text style={{ ...typo.caption, color: brand.inkMuted }}>
          Căn cứ:{" "}
          {issue.citation.url ? (
            <a href={issue.citation.url} target="_blank" rel="noreferrer">
              {issue.citation.text}
            </a>
          ) : (
            issue.citation.text
          )}
        </Typography.Text>
      ) : null}
    </div>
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
    <section style={{ marginBottom: 24 }}>
      <div style={{ ...typo.cardTitle, color: brand.ink, marginBottom: 2 }}>{title}</div>
      {hint ? (
        <div style={{ ...typo.caption, color: brand.inkMuted, marginBottom: 10 }}>{hint}</div>
      ) : (
        <div style={{ height: 8 }} />
      )}
      {children}
    </section>
  );
}
