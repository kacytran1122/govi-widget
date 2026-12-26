import { Col, PageHeader, Row, SectionCard, StatCard } from "@/components/ui";
import { IconCompleted, IconSessions, IconWarning } from "@/components/ui/icons";
import {
  ConversionFunnel,
  ErrorTrendChart,
  EventMixDonut,
  SessionTrendChart,
} from "@/features/form-health/charts";
import { FieldExplorer } from "@/features/form-health/field-explorer";
import { parseRange } from "@/features/form-health/params";
import {
  getDailySeries,
  getEventMix,
  getFieldErrorMatrix,
  getFieldFriction,
  getFunnel,
  getOverviewStats,
} from "@/features/form-health/queries";
import { RangePicker } from "@/features/form-health/range-picker";
import { toDelta } from "@/features/form-health/delta";
import { formatNumber, formatPercent } from "@/lib/format";

/**
 * Sức khoẻ biểu mẫu — trang đi SÂU, khác trang tổng quan vốn chỉ xếp hạng.
 *
 * Câu hỏi trang này trả lời, theo đúng thứ tự đọc từ trên xuống:
 *   1. Xu hướng đang tốt lên hay xấu đi?   → hai biểu đồ đường
 *   2. Người dân rơi rớt ở khúc nào?       → phễu chuyển đổi
 *   3. Họ thực sự làm gì trên biểu mẫu?    → vòng khuyên cơ cấu
 *   4. Ô nào hỏng, hỏng kiểu gì?           → lưới ô-nhập × mã-lỗi
 *   5. Cụ thể một ô thì sao?               → bấm vào, drawer mở ra
 *
 * MỘT hàng bộ lọc duy nhất (RangePicker ở đầu trang) chi phối toàn bộ biểu đồ
 * bên dưới — không có bộ lọc riêng nằm trong từng card.
 */
export default async function FormHealthPage({ searchParams }: PageProps<"/suc-khoe-form">) {
  const range = parseRange((await searchParams).range);

  // Sáu truy vấn độc lập → chạy song song, không xếp hàng chờ nhau.
  const [stats, daily, funnel, mix, matrix, friction] = await Promise.all([
    getOverviewStats(range),
    getDailySeries(range),
    getFunnel(range),
    getEventMix(range),
    getFieldErrorMatrix(range),
    getFieldFriction(range, 12),
  ]);

  const errorsPerSession = stats.sessions.value ? stats.errors.value / stats.sessions.value : 0;

  return (
    <Row gutter={[20, 20]}>
      <Col span={24}>
        <PageHeader
          title="Sức khoẻ biểu mẫu"
          description="Phân tích sâu theo từng ô nhập và từng thủ tục."
          actions={<RangePicker value={range} />}
        />
      </Col>

      <Col xs={24} sm={12} xl={8}>
        <StatCard
          label="Phiên kê khai"
          value={formatNumber(stats.sessions.value)}
          icon={<IconSessions />}
          delta={toDelta(stats.sessions)}
          footer={{ text: "lượt mở biểu mẫu" }}
        />
      </Col>
      <Col xs={24} sm={12} xl={8}>
        <StatCard
          label="Tỉ lệ hoàn tất"
          value={formatPercent(stats.completionRate.value)}
          icon={<IconCompleted />}
          delta={toDelta(stats.completionRate)}
          footer={{ text: "nộp sang hệ chuyên ngành" }}
        />
      </Col>
      <Col xs={24} sm={12} xl={8}>
        <StatCard
          label="Lỗi mỗi phiên"
          value={formatNumber(Math.round(errorsPerSession * 10) / 10)}
          icon={<IconWarning />}
          // Lỗi tăng là tin xấu → đảo chiều màu pill.
          delta={toDelta(stats.errors, false)}
          footer={{ text: "trung bình mỗi lượt kê khai" }}
        />
      </Col>

      <Col xs={24} xl={15}>
        <SectionCard
          title="Diễn biến theo ngày"
          description="Số phiên mở biểu mẫu và số phiên nộp được sang hệ chuyên ngành."
        >
          <SessionTrendChart daily={daily} />
        </SectionCard>
      </Col>

      <Col xs={24} xl={9}>
        <SectionCard
          title="Phễu chuyển đổi"
          description="Bậc nào rơi rớt nhiều nhất là bậc đáng sửa nhất."
        >
          <ConversionFunnel steps={funnel} />
        </SectionCard>
      </Col>

      <Col xs={24} xl={15}>
        <SectionCard
          title="Lỗi ghi nhận theo ngày"
          description="Sửa nhãn hay luật soát xong thì đường này phải đi xuống."
        >
          <ErrorTrendChart daily={daily} />
        </SectionCard>
      </Col>

      <Col xs={24} xl={9}>
        <SectionCard
          title="Người dân làm gì trên biểu mẫu"
          description="Cơ cấu theo loại tương tác ghi nhận được."
        >
          <EventMixDonut mix={mix} />
        </SectionCard>
      </Col>

      <Col span={24}>
        <SectionCard
          title="Ô nhập nào hỏng, hỏng kiểu gì"
          description="Ô càng đậm càng nhiều lỗi. Bấm vào một ô hoặc một dòng để xem chi tiết."
        >
          <FieldExplorer matrix={matrix} friction={friction} range={range} />
        </SectionCard>
      </Col>
    </Row>
  );
}
