import { Alert, Col, PageHeader, Row, SectionCard, StatCard } from "@/components/ui";
import { IconList, IconProcedure, IconSearch } from "@/components/ui/icons";
import { ProcedureTable } from "@/features/procedures/procedure-table";
import { getProcedureCatalog } from "@/features/procedures/queries";
import { formatNumber } from "@/lib/format";

/**
 * Danh mục thủ tục Govi đã cấu hình biểu mẫu.
 *
 * Đây là đích của ô "Thủ tục hoạt động" ở trang tổng quan — ô đó đếm thủ tục CÓ
 * NGƯỜI KÊ KHAI (từ telemetry), còn trang này liệt kê thủ tục ĐÃ CẤU HÌNH (từ
 * `forms.json`). Hai con số khác nhau và không nên bằng nhau: cấu hình xong mà
 * chưa ai dùng là chuyện bình thường.
 *
 * ⚠️ TRUNG THỰC VỀ ĐỘ PHỦ là nội dung chính của trang, không phải đoạn trang
 * trí — xem `<Alert>` bên dưới.
 */
export default async function ProceduresPage() {
  const catalog = await getProcedureCatalog();

  return (
    <Row gutter={[20, 20]}>
      <Col span={24}>
        <PageHeader
          title="Thủ tục"
          description="Danh mục thủ tục Govi đã cấu hình biểu mẫu kê khai và soát lỗi trước khi nộp."
        />
      </Col>

      <Col xs={24} sm={12} xl={8}>
        <StatCard
          label="Có biểu mẫu"
          value={formatNumber(catalog.total)}
          icon={<IconList />}
          footer={{ text: "kê khai + soát lỗi trên cổng thật" }}
        />
      </Col>
      <Col xs={24} sm={12} xl={8}>
        <StatCard
          label="Có tra cứu thông minh"
          value={formatNumber(catalog.withSmartSearch)}
          icon={<IconSearch />}
          footer={{ text: "trong số thủ tục đã có biểu mẫu" }}
        />
      </Col>
      <Col xs={24} sm={12} xl={8}>
        <StatCard
          label="Thẻ đã thẩm định"
          value={formatNumber(catalog.smartSearchCards)}
          icon={<IconProcedure />}
          footer={{ text: "dịch vụ công thiết yếu Đề án 06" }}
        />
      </Col>

      {/* LẬP LUẬN AN TOÀN của sản phẩm, viết thẳng ra thay vì để người đọc tự
          phát hiện chỗ vênh giữa ba con số bên trên. Govi giúp điền đúng cho rất
          nhiều thủ tục, nhưng chỉ dám DẪN LUẬT cho phần đã thẩm định. */}
      <Col span={24}>
        <Alert
          type="info"
          showIcon
          // antd v6: `message` đã deprecate, dùng `title`.
          title="Hai mức độ phủ, cố ý khác nhau"
          description={
            <>
              <strong>{formatNumber(catalog.total)} thủ tục</strong> có biểu mẫu kê khai và soát
              lỗi - Govi chèn form vào đúng trang thủ tục trên Cổng Dịch vụ công và bắt lỗi tại chỗ
              trước khi người dân nộp. Nhưng chỉ{" "}
              <strong>{formatNumber(catalog.withSmartSearch)} trong số đó</strong> có tra cứu thông
              minh, vì tra cứu chỉ chạy trên{" "}
              <strong>
                {formatNumber(catalog.smartSearchCards)} dịch vụ công thiết yếu Đề án 06
              </strong>{" "}
              đã thẩm định dữ liệu pháp lý và có trích dẫn điều khoản.
              <br />
              <br />
              Phần còn lại Govi <strong>từ chối trả lời</strong> câu hỏi tra cứu chứ không đoán. Dẫn
              sai một điều khoản hại hơn không dẫn: người dân tin lời máy rồi nộp sai, mất thêm một
              lượt đi lại. Mở rộng tra cứu là việc thẩm định pháp lý, không phải việc thêm dữ liệu.
            </>
          }
        />
      </Col>

      <Col span={24}>
        <SectionCard
          title="Danh mục thủ tục"
          description="Bấm tên thủ tục để mở đúng trang trên Cổng Dịch vụ công - nơi extension Govi chèn biểu mẫu."
          flush
        >
          <ProcedureTable rows={catalog.items} />
        </SectionCard>
      </Col>
    </Row>
  );
}
