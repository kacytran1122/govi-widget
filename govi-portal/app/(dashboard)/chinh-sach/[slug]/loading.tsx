import { Card, Col, Row, Skeleton } from "@/components/ui";

/**
 * Khung xương RIÊNG cho trang chi tiết chính sách.
 *
 * Vì sao cần cái này khi `(dashboard)/loading.tsx` đã có: khung xương chung
 * dựng theo dáng trang DANH SÁCH — một hàng bốn ô số liệu rồi một bảng dài.
 * Trang chi tiết không có ô số liệu nào và chia hai cột 15/9, nên bấm vào một
 * chính sách sẽ thấy loé lên bốn ô số liệu rồi bố cục nhảy hẳn sang dáng khác.
 *
 * Đặt `loading.tsx` ngay tại `[slug]` khiến nó thành ranh giới Suspense GẦN
 * NHẤT, thắng cái ở `(dashboard)`. Thêm nữa: route này động (`force-dynamic` ở
 * layout) nên Next không prefetch được nội dung — nhưng CÓ prefetch được khung
 * xương này, tức là chuyển trang hiện ra ngay lúc bấm thay vì đứng im chờ DB.
 *
 * Giữ đúng dáng thật: tiêu đề → hai cột (biểu mẫu | văn bản gốc) → khối duyệt.
 */
export default function Loading() {
  return (
    <Row gutter={[20, 20]}>
      <Col span={24}>
        <Skeleton active paragraph={{ rows: 1, width: ["40%"] }} title={{ width: 320 }} />
      </Col>

      {/* Biểu mẫu — cột trái, cao nhất trang. */}
      <Col xs={24} xl={15}>
        <Row gutter={[20, 20]}>
          {[6, 4, 5].map((rows, i) => (
            <Col span={24} key={i}>
              <Card variant="borderless">
                <Skeleton active paragraph={{ rows }} title={{ width: "35%" }} />
              </Card>
            </Col>
          ))}
        </Row>
      </Col>

      {/* Văn bản gốc — cột phải, dính theo khi cuộn. */}
      <Col xs={24} xl={9}>
        <Card variant="borderless">
          <Skeleton active paragraph={{ rows: 12 }} title={{ width: "50%" }} />
        </Card>
      </Col>

      {/* Khối duyệt — cuối trang. */}
      <Col span={24}>
        <Card variant="borderless">
          <Skeleton active paragraph={{ rows: 3 }} title={{ width: "25%" }} />
        </Card>
      </Col>
    </Row>
  );
}
