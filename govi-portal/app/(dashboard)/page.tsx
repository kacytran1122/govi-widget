
import { IconCompleted, IconProcedure, IconSessions, IconWarning } from "@/components/ui/icons";
import { Col, PageHeader, Row, SectionCard, StatCard } from "@/components/ui";
import {
  ConversionFunnel,
  ErrorBreakdownChart,
  SessionTrendChart,
} from "@/features/form-health/charts";
import { FieldFrictionTable } from "@/features/form-health/field-friction-table";
import { parseRange } from "@/features/form-health/params";
import { ProcedureHealthTable } from "@/features/form-health/procedure-health-table";
import {
  getDailySeries,
  getErrorBreakdown,
  getFieldFriction,
  getFunnel,
  getOverviewStats,
  getProcedureHealth,
} from "@/features/form-health/queries";
import { RangePicker } from "@/features/form-health/range-picker";
import { toDelta } from "@/features/form-health/delta";
import { formatNumber, formatPercent } from "@/lib/format";

/**
 * Trang tổng quan — bố cục theo Figma node 165-292: hàng tiêu đề, 4 ô số liệu,
 * rồi hai khối lớn 2/3 – 1/3, cuối cùng là bảng rộng hết chiều ngang.
 *
 * Câu hỏi trang này trả lời: *thủ tục nào đang làm khó dân, và ở ô nhập nào?*
 *
 * Đọc DB thẳng trong server component (không qua API nội bộ): ít tầng, nhanh,
 * và dữ liệu thô không bao giờ xuống tới client.
 */
export default async function OverviewPage({ searchParams }: PageProps<"/">) {
  const range = parseRange((await searchParams).range);

  // Truy vấn độc lập → chạy song song, không xếp hàng chờ nhau.
  const [stats, procedures, fields, errors, daily, funnel] = await Promise.all([
    getOverviewStats(range),
    getProcedureHealth(range),
    getFieldFriction(range),
    getErrorBreakdown(range),
    getDailySeries(range),
    getFunnel(range),
  ]);

  return (
    <Row gutter={[20, 20]}>
      <Col span={24}>
        <PageHeader
          title="Xin chào, cán bộ Govi!"
          description="Theo dõi sức khoẻ biểu mẫu dịch vụ công tại đây."
          actions={<RangePicker value={range} />}
        />
      </Col>

      <Col xs={24} sm={12} xl={6}>
        <StatCard
          label="Phiên kê khai"
          value={formatNumber(stats.sessions.value)}
          icon={<IconSessions />}
          delta={toDelta(stats.sessions)}
          footer={{ text: "lượt mở biểu mẫu" }}
          href="/ho-so"
        />
      </Col>
      <Col xs={24} sm={12} xl={6}>
        <StatCard
          label="Tỉ lệ hoàn tất"
          value={formatPercent(stats.completionRate.value)}
          icon={<IconCompleted />}
          delta={toDelta(stats.completionRate)}
          footer={{ text: "nộp sang hệ chuyên ngành" }}
          href="/suc-khoe-form"
        />
      </Col>
      <Col xs={24} sm={12} xl={6}>
        <StatCard
          label="Lỗi ghi nhận"
          value={formatNumber(stats.errors.value)}
          icon={<IconWarning />}
          // Lỗi tăng là tin xấu → đảo chiều màu pill.
          delta={toDelta(stats.errors, false)}
          footer={{ text: "cảnh báo khi soát biểu mẫu" }}
          href="/suc-khoe-form"
        />
      </Col>
      <Col xs={24} sm={12} xl={6}>
        <StatCard
          label="Thủ tục hoạt động"
          value={formatNumber(stats.procedures.value)}
          icon={<IconProcedure />}
          delta={toDelta(stats.procedures)}
          footer={{ text: "thủ tục có người kê khai" }}
          href="/thu-tuc"
        />
      </Col>

      {/* Hàng biểu đồ: xu hướng trả lời "đang tốt lên hay xấu đi", phễu trả lời
          "người dân rơi rớt ở khúc nào" — hai câu hỏi đầu tiên cán bộ cần biết. */}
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

      {/* Figma chia hàng hai khối theo 699/416 → xấp xỉ 15/9 trên lưới 24 cột. */}
      <Col xs={24} xl={15}>
        <SectionCard
          title="Thủ tục cần xem lại"
          description="Điểm rắc rối càng cao càng nhiều người mắc kẹt."
          flush
        >
          <ProcedureHealthTable rows={procedures} />
        </SectionCard>
      </Col>

      <Col xs={24} xl={9}>
        <SectionCard
          title="Lỗi phổ biến"
          description="Sửa mẫu hay hướng dẫn ở đây giảm được nhiều nhất."
        >
          <ErrorBreakdownChart rows={errors} />
        </SectionCard>
      </Col>

      <Col span={24}>
        <SectionCard
          title="Ô nhập gây rối nhất"
          description="Ô nhiều lỗi hoặc nhiều người bỏ dở - ứng viên viết lại nhãn và gợi ý."
          flush
        >
          <FieldFrictionTable rows={fields} />
        </SectionCard>
      </Col>
    </Row>
  );
}
