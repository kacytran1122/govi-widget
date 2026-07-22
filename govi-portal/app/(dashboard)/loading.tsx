import { Card, Col, Row, Skeleton } from "@/components/ui";

/** Khung xương khi trang đang chờ dữ liệu — giữ đúng bố cục để không nhảy layout. */
export default function Loading() {
  return (
    <Row gutter={[20, 20]}>
      <Col span={24}>
        <Skeleton active paragraph={{ rows: 1 }} title={{ width: 200 }} />
      </Col>
      {[0, 1, 2, 3].map((i) => (
        <Col key={i} xs={24} sm={12} xl={6}>
          <Card variant="borderless">
            <Skeleton active paragraph={{ rows: 1 }} title={{ width: "60%" }} />
          </Card>
        </Col>
      ))}
      <Col span={24}>
        <Card variant="borderless">
          <Skeleton active paragraph={{ rows: 6 }} />
        </Card>
      </Col>
    </Row>
  );
}
