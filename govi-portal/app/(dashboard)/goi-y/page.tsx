import { Alert, Col, PageHeader, Row, SectionCard, StatCard } from "@/components/ui";
import { AnalyzeButton } from "@/features/insights/analyze-button";
import { InsightsTable } from "@/features/insights/insights-table";
import {
  PAGE_SIZE,
  getInsightStats,
  listEffectiveness,
  listInsights,
} from "@/features/insights/queries";
import { parsePage, parseStatus } from "@/features/insights/params";
import { StatusTabs } from "@/features/insights/status-tabs";
import { STATUS_LABELS } from "@/features/insights/types";

/**
 * Màn duyệt gợi ý tại chỗ. Xem docs/insight-spec.md §4.3.
 *
 * Không khai `dynamic` — `app/(dashboard)/layout.tsx` đã `force-dynamic` cho cả
 * route group.
 */
export default async function InsightsPage({ searchParams }: PageProps<"/goi-y">) {
  const params = await searchParams;
  const status = parseStatus(params.status);
  const current = parsePage(params.page);

  // Ba truy vấn độc lập → chạy song song, không xếp hàng chờ nhau.
  const [stats, page, effectiveness] = await Promise.all([
    getInsightStats(),
    listInsights(status, { page: current }),
    listEffectiveness(),
  ]);

  return (
    <Row gutter={[20, 20]}>
      <Col span={24}>
        <PageHeader
          title="Gợi ý trong form"
          description="Govi đọc dữ liệu tương tác, đề xuất câu gợi ý hiện cho người dân ngay tại ô họ hay bối rối. Chỉ gợi ý đã duyệt mới tới tay người dân."
          actions={<AnalyzeButton />}
        />
      </Col>

      <Col span={24}>
        <Alert
          type="warning"
          showIcon
          // antd v6: `message` đã deprecate, dùng `title`.
          title="Duyệt là công bố"
          description="Gợi ý được duyệt sẽ hiện trực tiếp cho người dân trên Cổng Dịch vụ công. Đọc kỹ phần xem trước và bằng chứng trước khi duyệt; không chắc về căn cứ pháp lý thì từ chối."
        />
      </Col>

      {/* Đủ BỐN trạng thái, khớp `StatusTabs`. Trước đây thiếu ô "Đã gỡ" nên bấm
          sang tab thứ tư thì hàng số liệu không nói gì về thứ đang xem.

          Breakpoint theo đúng khuôn `suc-khoe-form` và `chinh-sach`: nguyên hàng
          trên điện thoại, 2 ô trên tablet, 4 ô trên màn rộng. Con số dùng cỡ 42px
          (`typo.stat`) nên nhét 2 ô vào bề ngang điện thoại là vỡ. */}
      <Col xs={24} sm={12} xl={6}>
        <StatCard label={STATUS_LABELS.draft} value={stats.draft} />
      </Col>
      <Col xs={24} sm={12} xl={6}>
        <StatCard label={STATUS_LABELS.approved} value={stats.approved} />
      </Col>
      <Col xs={24} sm={12} xl={6}>
        <StatCard label={STATUS_LABELS.rejected} value={stats.rejected} />
      </Col>
      <Col xs={24} sm={12} xl={6}>
        <StatCard label={STATUS_LABELS.retired} value={stats.retired} />
      </Col>

      <Col span={24}>
        <SectionCard
          title="Danh sách gợi ý"
          description="Bấm vào một dòng để xem trước callout, đọc bằng chứng và quyết định. Chọn nhiều dòng để duyệt hàng loạt."
          flush
        >
          <StatusTabs value={status} />
          <InsightsTable
            rows={page.items}
            effectiveness={effectiveness}
            total={page.total}
            current={current}
            pageSize={PAGE_SIZE}
          />
        </SectionCard>
      </Col>
    </Row>
  );
}
