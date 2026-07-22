import { notFound } from "next/navigation";

import { Alert, Col, PageHeader, Pill, Row } from "@/components/ui";
import { PolicyForm } from "@/features/policies/policy-form";
import { getPolicy, getVocabulary } from "@/features/policies/queries";
import { ReviewPanel } from "@/features/policies/review-panel";
import { STATUS_LABELS, STATUS_TONES, type Status } from "@/features/policies/schema";

/**
 * ĐÂY LÀ SERVER COMPONENT — không được destructure component con ra khỏi
 * `@/components/ui` (vd `const { Paragraph } = Typography`). Module đó có
 * `"use client"`, nên ở phía server nó chỉ là một *client reference*, không phải
 * object thật: `.Paragraph` sẽ là `undefined` và React ném "Element type is
 * invalid" lúc render.
 *
 * RENDER `<Tag>`, `<Alert>` thì được — chỉ TRUY CẬP THUỘC TÍNH mới hỏng. Cần
 * chữ có định dạng thì dùng thẻ HTML thường.
 *
 * ─── Thứ tự đọc của trang ───────────────────────────────────────────────────
 *   1. Đây là chính sách gì, đang ở trạng thái nào?  → PageHeader
 *   2. Có gì chặn không?                             → Alert điều kiện chưa ánh xạ
 *   3. Soạn / sửa nội dung                           → PolicyForm (văn bản gốc dính bên phải)
 *   4. Nó chạm tới ai, có nên công bố không?         → ReviewPanel
 *
 * Khối duyệt nằm CUỐI vì đó là bước cuối. Bản trước xếp nó song song với biểu
 * mẫu ở cột phải, thành ra vừa chen mất chỗ của văn bản gốc (thứ thực sự cần
 * nhìn cùng lúc với điều kiện), vừa bóp bảng chạy thử xuống còn ~400px.
 */
export default async function PolicyDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [policy, vocabulary] = await Promise.all([getPolicy(slug), getVocabulary()]);
  if (!policy) notFound();

  const status = policy.status as Status;

  return (
    <Row gutter={[20, 20]}>
      <Col span={24}>
        <PageHeader
          title={policy.title}
          description={`${policy.docNo} · ${policy.issuer} · bản ${policy.version}`}
          actions={
            <>
              <Pill tone={STATUS_TONES[status]} dot>
                {STATUS_LABELS[status]}
              </Pill>
              {policy.sensitivity === "elevated" && <Pill tone="danger">Nhạy cảm</Pill>}
            </>
          }
        />
      </Col>

      {policy.unmappedConditions.length > 0 && (
        <Col span={24}>
          <Alert
            type="warning"
            showIcon
            title="Còn điều kiện chưa ánh xạ được sang từ vựng"
            description={
              <>
                <p style={{ margin: "0 0 8px" }}>
                  Điều kiện thụ hưởng hiện CHƯA phản ánh đủ văn bản. Backend sẽ từ chối xuất bản
                  tới khi xử lý xong các mục dưới đây.
                </p>
                <ul style={{ margin: 0, paddingLeft: 20 }}>
                  {policy.unmappedConditions.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </>
            }
          />
        </Col>
      )}

      <Col span={24}>
        <PolicyForm
          vocabulary={vocabulary}
          editingSlug={policy.slug}
          isPublished={status === "published"}
          initial={{
            slug: policy.slug,
            title: policy.title,
            issuer: policy.issuer,
            docNo: policy.docNo,
            benefitPlain: policy.benefitPlain,
            summaryPlain: policy.summaryPlain,
            effectiveFrom: policy.effectiveFrom ?? undefined,
            deadline: policy.deadline ?? undefined,
            predicate: policy.predicate,
            citations: policy.citations as { text: string; url?: string }[],
            linkedProcedures: policy.linkedProcedures as {
              maThuTuc?: string;
              label: string;
              url: string;
            }[],
            sensitivity: policy.sensitivity as "normal" | "elevated",
            sourceUrl: policy.sourceUrl ?? undefined,
            sourceText: policy.sourceText ?? undefined,
          }}
        />
      </Col>

      <Col span={24}>
        <ReviewPanel
          slug={policy.slug}
          status={status}
          version={policy.version}
          reviewedBy={policy.reviewedBy}
          secondReviewedBy={policy.secondReviewedBy}
          retractReason={policy.retractReason}
        />
      </Col>
    </Row>
  );
}
