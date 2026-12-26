import { Col, PageHeader, Row } from "@/components/ui";
import { PolicyForm } from "@/features/policies/policy-form";
import { getVocabulary } from "@/features/policies/queries";

/**
 * `PolicyForm` tự dựng lấy các `SectionCard` của nó (và cột văn bản gốc dính
 * bên phải), nên trang này KHÔNG bọc thêm khung nữa — bọc là thành card lồng
 * card, đúng thứ gây rối mà hệ thiết kế của portal không có.
 */
export default async function NewPolicyPage() {
  const vocabulary = await getVocabulary();

  return (
    <Row gutter={[20, 20]}>
      <Col span={24}>
        <PageHeader
          title="Tạo chính sách"
          description="Chưng cất một văn bản mới thành thẻ máy đọc được. Lưu xong vẫn là bản nháp - phải duyệt và xuất bản mới tới tay công dân."
        />
      </Col>
      <Col span={24}>
        <PolicyForm vocabulary={vocabulary} />
      </Col>
    </Row>
  );
}
