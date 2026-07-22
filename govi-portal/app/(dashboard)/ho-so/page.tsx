import { Col, PageHeader, Row, SectionCard } from "@/components/ui";
import { listSubmissions } from "@/features/submissions/queries";
import { SubmissionsTable } from "@/features/submissions/submissions-table";

export default async function SubmissionsPage() {
  const rows = await listSubmissions();

  return (
    <Row gutter={[20, 20]}>
      <Col span={24}>
        <PageHeader
          title="Hồ sơ kê khai"
          description="Hồ sơ người dân soạn qua trợ lý Govi trên Cổng Dịch vụ công."
        />
      </Col>
      <Col span={24}>
        <SectionCard title="Danh sách hồ sơ" description="50 hồ sơ cập nhật gần nhất." flush>
          <SubmissionsTable rows={rows} />
        </SectionCard>
      </Col>
    </Row>
  );
}
