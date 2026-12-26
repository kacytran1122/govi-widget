"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import {
  Alert,
  App,
  Button,
  Col,
  DateField,
  Flex,
  Form,
  Input,
  Pill,
  Row,
  SectionCard,
  Select,
  TextArea,
  Typography,
} from "@/components/ui";
import { IconAdd, IconRemove } from "@/components/ui/icons";
import { brand, radius, typo } from "@/lib/theme";

import { createPolicy, updatePolicy } from "./actions";
import { PredicateBuilder } from "./predicate-builder";
import { SENSITIVITY_LABELS, type Vocabulary } from "./schema";

const { Text } = Typography;

type FormValues = {
  slug: string;
  title: string;
  issuer: string;
  docNo: string;
  benefitPlain: string;
  summaryPlain?: string;
  effectiveFrom?: string;
  deadline?: string;
  predicate: Record<string, unknown>;
  citations: { text: string; url?: string }[];
  linkedProcedures: { maThuTuc?: string; label: string; url: string }[];
  sensitivity: "normal" | "elevated";
  sourceUrl?: string;
  sourceText?: string;
  unmappedConditions?: string[];
};

type Props = {
  vocabulary: Vocabulary;
  initial?: Partial<FormValues>;
  /** Có `slug` = đang sửa bản đã tồn tại. */
  editingSlug?: string;
  /** Sửa bản đang áp dụng sẽ đưa nó về nháp — cần cảnh báo trước. */
  isPublished?: boolean;
};

/**
 * ─── SOẠN CHÍNH SÁCH ────────────────────────────────────────────────────────
 *
 * BỐ CỤC: cột trái là việc phải làm theo thứ tự (văn bản → lời cho dân → điều
 * kiện → căn cứ → thủ tục), cột phải DÍNH THEO MÀN HÌNH giữ nguyên văn bản gốc.
 *
 * Vì sao văn bản gốc nằm bên phải và dính: việc thật của cán bộ pháp chế là
 * ĐỐI CHIẾU — gõ điều kiện bên trái, mắt liếc sang văn bản bên phải. Để văn bản
 * gốc thành một khối cuối trang (như bản trước) là bắt họ cuộn lên cuộn xuống
 * giữa hai thứ luôn phải nhìn cùng lúc.
 *
 * Mỗi nhóm là một `SectionCard` — hệ thiết kế của portal chỉ có MỘT tầng khung.
 * Bản trước lồng `Card` trong `Card` (rồi `Card` nữa cho mỗi điều kiện) thành
 * ba lớp viền chồng nhau; đó chính là cảm giác rối.
 */
export function PolicyForm({ vocabulary, initial, editingSlug, isPublished }: Props) {
  const [form] = Form.useForm<FormValues>();
  const { message } = App.useApp();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [blocked, setBlocked] = useState<string | null>(null);

  const onFinish = (values: FormValues) => {
    setBlocked(null);
    startTransition(async () => {
      const payload = { ...values, slug: editingSlug ?? values.slug };
      const res = editingSlug ? await updatePolicy(payload) : await createPolicy(payload);

      if (!res.ok) {
        setBlocked(res.error);
        return;
      }
      if (!res.data.ok) {
        // Backend từ chối vì lý do nghiệp vụ — câu này CHÍNH LÀ hướng dẫn sửa.
        setBlocked(res.data.message);
        return;
      }
      message.success(editingSlug ? "Đã lưu bản nháp." : "Đã tạo chính sách.");
      router.push(`/chinh-sach/${payload.slug}`);
    });
  };

  return (
    <Form<FormValues>
      form={form}
      layout="vertical"
      initialValues={{
        sensitivity: "normal",
        citations: [{ text: "" }],
        linkedProcedures: [],
        predicate: { all: [] },
        ...initial,
      }}
      onFinish={onFinish}
      // Biểu mẫu dài, ô hỏng hay nằm ngoài khung nhìn — cuộn tới đó thay vì để
      // người dùng tự đi tìm chỗ báo đỏ.
      scrollToFirstError={{ behavior: "smooth", block: "center" }}
    >
      <Row gutter={[20, 20]}>
        {isPublished && (
          <Col span={24}>
            <Alert
              type="warning"
              showIcon
              title="Chính sách này đang áp dụng"
              description="Lưu thay đổi sẽ đưa nó về trạng thái nháp và RÚT KHỎI LƯU THÔNG ngay. Muốn áp dụng lại phải duyệt và xuất bản lần nữa."
            />
          </Col>
        )}

        {/* ── Cột trái: việc phải làm, theo thứ tự ─────────────────────── */}
        <Col xs={24} xl={15}>
          <Flex vertical gap={20}>
            <SectionCard
              title="Thông tin văn bản"
              description="Định danh chính sách và khoảng thời gian nó có hiệu lực."
            >
              <Row gutter={[16, 0]}>
                <Col xs={24} md={8}>
                  <Form.Item
                    name="slug"
                    label="Mã chính sách"
                    tooltip="Mã ổn định, không đổi về sau. Chữ thường, số, gạch dưới."
                    rules={[{ required: true, message: "Chưa có mã" }]}
                  >
                    <Input placeholder="pol_nd70_2026" disabled={Boolean(editingSlug)} />
                  </Form.Item>
                </Col>
                <Col xs={24} md={16}>
                  <Form.Item
                    name="title"
                    label="Tên chính sách"
                    rules={[{ required: true, message: "Chưa có tên" }]}
                  >
                    <Input placeholder="Miễn thuế TNCN cho nhân lực công nghệ cao" />
                  </Form.Item>
                </Col>
                <Col xs={24} md={12}>
                  <Form.Item
                    name="issuer"
                    label="Cơ quan ban hành"
                    rules={[{ required: true, message: "Chưa có cơ quan ban hành" }]}
                  >
                    <Input placeholder="Chính phủ" />
                  </Form.Item>
                </Col>
                <Col xs={24} md={12}>
                  <Form.Item
                    name="docNo"
                    label="Số hiệu văn bản"
                    rules={[{ required: true, message: "Chưa có số hiệu" }]}
                  >
                    <Input placeholder="Nghị định 70/2026/NĐ-CP" />
                  </Form.Item>
                </Col>
                <Col xs={24} md={8}>
                  <Form.Item name="effectiveFrom" label="Hiệu lực từ">
                    <DateField />
                  </Form.Item>
                </Col>
                <Col xs={24} md={8}>
                  <Form.Item
                    name="deadline"
                    label="Hạn nộp hồ sơ"
                    tooltip="Quá hạn thì Govi tự ngừng nhắc - để trống nếu không có hạn."
                  >
                    <DateField />
                  </Form.Item>
                </Col>
                <Col xs={24} md={8}>
                  <Form.Item
                    name="sensitivity"
                    label="Mức nhạy cảm"
                    tooltip="Điều kiện chạm dân tộc/tôn giáo thì phải đặt 'Nhạy cảm' và cần hai người duyệt."
                  >
                    <Select
                      options={Object.entries(SENSITIVITY_LABELS).map(([value, label]) => ({
                        value,
                        label,
                      }))}
                    />
                  </Form.Item>
                </Col>
              </Row>
            </SectionCard>

            <SectionCard
              title="Nội dung người dân đọc"
              description="Viết bằng lời thường ngày - đây là chữ hiện trên thẻ. Tránh trích nguyên văn pháp lý, phần căn cứ đã có mục riêng."
            >
              <Form.Item
                name="benefitPlain"
                label="Quyền lợi cụ thể"
                rules={[{ required: true, message: "Chưa mô tả quyền lợi" }]}
              >
                <TextArea
                  autoSize={{ minRows: 2, maxRows: 6 }}
                  placeholder="Miễn 100% thuế thu nhập cá nhân trong 5 năm…"
                />
              </Form.Item>
              <Form.Item name="summaryPlain" label="Tóm tắt" style={{ marginBottom: 0 }}>
                <TextArea
                  autoSize={{ minRows: 2, maxRows: 6 }}
                  placeholder="Chính sách dành cho người làm việc tại…"
                />
              </Form.Item>
            </SectionCard>

            <SectionCard
              title="Ai thuộc diện thụ hưởng"
              description="Mỗi điều kiện phải neo được vào một điều/khoản cụ thể. Câu giải thích hiện nguyên văn trên thẻ của người dân, ở mục “vì sao bạn thấy thẻ này”."
            >
              <Form.Item name="predicate" noStyle>
                <PredicateBuilder vocabulary={vocabulary} />
              </Form.Item>
            </SectionCard>

            <SectionCard
              title="Căn cứ pháp lý"
              description="Không có trích dẫn thì không được công bố một diễn giải pháp luật mà người dân không tự kiểm chứng được."
              extra={<Pill tone="danger">Bắt buộc để xuất bản</Pill>}
            >
              <Form.List name="citations">
                {(fields, { add, remove }) => (
                  <Flex vertical gap={12}>
                    {fields.map((field, i) => (
                      <RepeatRow
                        key={field.key}
                        index={i}
                        label="Căn cứ"
                        onRemove={() => remove(field.name)}
                      >
                        <Form.Item
                          name={[field.name, "text"]}
                          label="Điều / khoản"
                          rules={[{ required: true, message: "Ghi rõ điều/khoản" }]}
                          style={{ flex: "1 1 260px", marginBottom: 0 }}
                        >
                          <Input placeholder="Điều 5 khoản 2 NĐ 70/2026/NĐ-CP" />
                        </Form.Item>
                        <Form.Item
                          name={[field.name, "url"]}
                          label="Đường dẫn văn bản"
                          style={{ flex: "1 1 260px", marginBottom: 0 }}
                        >
                          <Input placeholder="https://vanban.chinhphu.vn/…" />
                        </Form.Item>
                      </RepeatRow>
                    ))}
                    <Button type="dashed" block icon={<IconAdd />} onClick={() => add({ text: "" })}>
                      Thêm căn cứ
                    </Button>
                  </Flex>
                )}
              </Form.List>
            </SectionCard>

            <SectionCard
              title="Thủ tục liên kết"
              description="Có mã thủ tục thì Govi mở thẳng form kê khai và điền sẵn giúp người dân. Không chắc mã thì để trống - sai mã còn tệ hơn không có mã, vì extension sẽ mở nhầm form."
            >
              <Form.List name="linkedProcedures">
                {(fields, { add, remove }) => (
                  <Flex vertical gap={12}>
                    {fields.map((field, i) => (
                      <RepeatRow
                        key={field.key}
                        index={i}
                        label="Thủ tục"
                        onRemove={() => remove(field.name)}
                      >
                        <Form.Item
                          name={[field.name, "maThuTuc"]}
                          label="Mã thủ tục"
                          style={{ flex: "0 1 160px", marginBottom: 0 }}
                        >
                          <Input placeholder="1.004194" />
                        </Form.Item>
                        <Form.Item
                          name={[field.name, "label"]}
                          label="Tên thủ tục"
                          rules={[{ required: true, message: "Chưa có tên thủ tục" }]}
                          style={{ flex: "1 1 240px", marginBottom: 0 }}
                        >
                          <Input placeholder="Đăng ký miễn giảm thuế TNCN" />
                        </Form.Item>
                        <Form.Item
                          name={[field.name, "url"]}
                          label="Đường dẫn"
                          rules={[{ required: true, message: "Chưa có đường dẫn" }]}
                          style={{ flex: "1 1 240px", marginBottom: 0 }}
                        >
                          <Input placeholder="https://dichvucong.gov.vn/…" />
                        </Form.Item>
                      </RepeatRow>
                    ))}
                    <Button
                      type="dashed"
                      block
                      icon={<IconAdd />}
                      onClick={() => add({ label: "", url: "" })}
                    >
                      Thêm thủ tục
                    </Button>
                  </Flex>
                )}
              </Form.List>
            </SectionCard>
          </Flex>
        </Col>

        {/* ── Cột phải: văn bản gốc, dính theo màn hình để đối chiếu ────── */}
        <Col xs={24} xl={9}>
          <div style={{ position: "sticky", top: 20 }}>
            <SectionCard
              title="Văn bản gốc"
              description="Dán trích đoạn vào đây để vừa gõ điều kiện vừa đối chiếu, khỏi cuộn qua lại."
            >
              <Form.Item name="sourceUrl" label="Đường dẫn văn bản">
                <Input placeholder="https://vanban.chinhphu.vn/…" />
              </Form.Item>
              <Form.Item name="sourceText" label="Trích đoạn" style={{ marginBottom: 0 }}>
                <TextArea
                  autoSize={{ minRows: 12, maxRows: 22 }}
                  placeholder="Điều 2. Đối tượng áp dụng…"
                />
              </Form.Item>
            </SectionCard>
          </div>
        </Col>

        {/* ── Thanh hành động ──────────────────────────────────────────── */}
        <Col span={24}>
          <Flex vertical gap={16}>
            {blocked && <Alert type="error" showIcon title="Chưa lưu được" description={blocked} />}
            <Flex
              align="center"
              justify="space-between"
              gap={16}
              wrap
              style={{
                background: brand.canvas,
                border: `1px solid ${brand.border}`,
                borderRadius: radius.card,
                padding: "14px 20px",
              }}
            >
              <Text style={{ ...typo.body, color: brand.inkMuted }}>
                Lưu xong vẫn là <strong>bản nháp</strong> - phải duyệt và xuất bản mới tới tay công
                dân.
              </Text>
              <Flex align="center" gap={10}>
                <Button onClick={() => router.push("/chinh-sach")}>Huỷ</Button>
                <Button type="primary" htmlType="submit" loading={pending}>
                  {editingSlug ? "Lưu bản nháp" : "Tạo chính sách"}
                </Button>
              </Flex>
            </Flex>
          </Flex>
        </Col>
      </Row>
    </Form>
  );
}

/**
 * Một dòng trong danh sách lặp (căn cứ pháp lý, thủ tục liên kết).
 *
 * Có SỐ THỨ TỰ và nền chìm để tách các dòng khỏi nhau — bản trước xếp các ô
 * trần cạnh nhau nên ba dòng liền kề nhìn như một mớ ô rời rạc, không rõ ô nào
 * thuộc dòng nào. Cũng nhờ đánh số mà người duyệt đối chiếu được "điều kiện 2 ↔
 * căn cứ 2".
 */
function RepeatRow({
  index,
  label,
  onRemove,
  children,
}: {
  index: number;
  label: string;
  onRemove: () => void;
  children: React.ReactNode;
}) {
  return (
    <Flex
      vertical
      gap={8}
      style={{ background: brand.sunken, borderRadius: radius.card, padding: "12px 16px" }}
    >
      <Flex align="center" justify="space-between" gap={12}>
        <Text style={{ ...typo.caption, color: brand.inkMuted }}>
          {label} {index + 1}
        </Text>
        <Button
          danger
          type="text"
          size="small"
          aria-label={`Xoá ${label.toLowerCase()} ${index + 1}`}
          icon={<IconRemove />}
          onClick={onRemove}
        />
      </Flex>
      <Flex wrap gap={12} align="flex-end">
        {children}
      </Flex>
    </Flex>
  );
}
