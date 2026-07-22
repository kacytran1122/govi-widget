import Link from "next/link";

import { Button, Col, PageHeader, Row, SectionCard, StatCard } from "@/components/ui";
import { IconAdd, IconCompleted, IconPolicy, IconWarning } from "@/components/ui/icons";
import { PoliciesTable } from "@/features/policies/policies-table";
import { listPolicies } from "@/features/policies/queries";

/**
 * Danh sách chính sách.
 *
 * Mở đầu bằng hàng ô số liệu như mọi trang danh sách khác của portal, và ba ô
 * này trả lời đúng ba câu hỏi cán bộ hỏi khi vừa mở màn:
 *   1. Đang có bao nhiêu chính sách thật sự tới tay dân?  → Đang áp dụng
 *   2. Còn gì chờ tôi duyệt?                              → Chờ duyệt
 *   3. Có gì cần hai người ký không?                      → Nhạy cảm
 */
export default async function PoliciesPage() {
  const rows = await listPolicies();

  const published = rows.filter((r) => r.status === "published").length;
  const pending = rows.filter((r) => r.status === "draft" || r.status === "approved").length;
  const sensitive = rows.filter((r) => r.sensitivity === "elevated").length;

  return (
    <Row gutter={[20, 20]}>
      <Col span={24}>
        <PageHeader
          title="Chính sách"
          description="Chính sách mới được chưng cất thành thẻ để Govi nhắc đúng người thuộc diện thụ hưởng. Chỉ bản đã xuất bản mới tới tay công dân."
          actions={
            <Link href="/chinh-sach/moi">
              <Button type="primary" icon={<IconAdd />}>
                Tạo chính sách
              </Button>
            </Link>
          }
        />
      </Col>

      <Col xs={24} sm={12} xl={8}>
        <StatCard
          label="Đang áp dụng"
          value={published}
          icon={<IconCompleted />}
          footer={{ text: "đang tới tay công dân thuộc diện" }}
        />
      </Col>
      <Col xs={24} sm={12} xl={8}>
        <StatCard
          label="Chờ duyệt"
          value={pending}
          icon={<IconPolicy />}
          footer={{ text: "bản nháp và bản đã duyệt chưa xuất bản" }}
        />
      </Col>
      <Col xs={24} sm={12} xl={8}>
        <StatCard
          label="Nhạy cảm"
          value={sensitive}
          icon={<IconWarning />}
          footer={{ text: "cần hai người duyệt khác nhau" }}
        />
      </Col>

      <Col span={24}>
        <SectionCard
          title="Danh sách chính sách"
          description="Sắp theo lần cập nhật gần nhất."
          flush
        >
          <PoliciesTable rows={rows} />
        </SectionCard>
      </Col>
    </Row>
  );
}
