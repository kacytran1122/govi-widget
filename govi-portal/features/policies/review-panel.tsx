"use client";

import { useState, useTransition } from "react";

import {
  Alert,
  App,
  Button,
  Col,
  Empty,
  Flex,
  Input,
  Pill,
  Row,
  SectionCard,
  Table,
  Typography,
  type TableColumnsType,
} from "@/components/ui";
import { IconDryRun, IconPublish, IconRetract } from "@/components/ui/icons";
import { brand, radius, typo } from "@/lib/theme";

import { dryRunPolicy, publishPolicy, retractPolicy } from "./actions";
import {
  VERDICT_LABELS,
  VERDICT_TONES,
  type DryRunResult,
  type DryRunSample,
  type Status,
} from "./schema";

const { Text } = Typography;

type Props = {
  slug: string;
  status: Status;
  version: number;
  reviewedBy: string | null;
  secondReviewedBy: string | null;
  retractReason: string | null;
};

/**
 * ─── DUYỆT & XUẤT BẢN ───────────────────────────────────────────────────────
 *
 * "Xem thử ai sẽ nhận" đứng TRƯỚC nút xuất bản là có chủ ý. Đây là chốt chặn
 * accuracy hiệu quả nhất: nó biến một biểu thức trừu tượng thành hệ quả cụ thể
 * ngay trước mắt người duyệt, trong khi họ còn sửa được.
 *
 * Khối này chiếm TRỌN chiều ngang trang (không còn nhét trong cột phải như bản
 * trước): bảng chạy thử có 3 cột, trong đó cột "vì sao" là những câu dài — ép
 * vào ~400px thì mỗi ô xuống 4 dòng, đúng thứ người duyệt cần đọc nhanh nhất
 * lại thành khó đọc nhất.
 */
export function ReviewPanel({
  slug,
  status,
  version,
  reviewedBy,
  secondReviewedBy,
  retractReason,
}: Props) {
  const { message } = App.useApp();
  const [pending, startTransition] = useTransition();

  const [dryRun, setDryRun] = useState<DryRunResult | null>(null);
  const [reviewer, setReviewer] = useState(reviewedBy ?? "");
  const [secondReviewer, setSecondReviewer] = useState(secondReviewedBy ?? "");
  const [reason, setReason] = useState("");
  const [blocked, setBlocked] = useState<string | null>(null);

  const onDryRun = () =>
    startTransition(async () => {
      setBlocked(null);
      const res = await dryRunPolicy({ slug });
      if (!res.ok) return setBlocked(res.error);
      if (!res.data.ok) return setBlocked(res.data.message);
      setDryRun(res.data.data);
    });

  const onPublish = () =>
    startTransition(async () => {
      setBlocked(null);
      const res = await publishPolicy({
        slug,
        reviewedBy: reviewer,
        secondReviewedBy: secondReviewer || undefined,
      });
      if (!res.ok) return setBlocked(res.error);
      if (!res.data.ok) return setBlocked(res.data.message);
      message.success("Đã xuất bản. Chính sách bắt đầu tới tay công dân thuộc diện.");
    });

  const onRetract = () =>
    startTransition(async () => {
      setBlocked(null);
      const res = await retractPolicy({ slug, reason });
      if (!res.ok) return setBlocked(res.error);
      if (!res.data.ok) return setBlocked(res.data.message);
      message.success("Đã thu hồi. Chính sách ngừng tới tay công dân ngay lập tức.");
    });

  const columns: TableColumnsType<DryRunSample> = [
    {
      title: "Hồ sơ mẫu",
      dataIndex: "label",
      width: 260,
      render: (label: string) => <Text style={{ ...typo.bodyMedium }}>{label}</Text>,
    },
    {
      title: "Kết quả",
      dataIndex: "verdict",
      width: 180,
      render: (v: DryRunSample["verdict"]) => (
        <Pill tone={VERDICT_TONES[v]} dot>
          {VERDICT_LABELS[v]}
        </Pill>
      ),
    },
    {
      title: "Vì sao",
      dataIndex: "why",
      render: (why: string[]) =>
        why.length ? (
          <Text style={{ ...typo.body, color: brand.inkBody }}>{why.join(" · ")}</Text>
        ) : (
          <Text style={{ color: brand.inkFaint }}>-</Text>
        ),
    },
  ];

  return (
    <Row gutter={[20, 20]}>
      {/* ── Chạy thử ────────────────────────────────────────────────── */}
      <Col xs={24} xl={14}>
        <SectionCard
          title="Xem thử ai sẽ nhận"
          description="Chạy điều kiện trên các hồ sơ mẫu để thấy hệ quả cụ thể trước khi xuất bản. Chạy được cả khi còn là bản nháp."
          extra={
            <Button icon={<IconDryRun />} onClick={onDryRun} loading={pending}>
              Chạy thử
            </Button>
          }
        >
          {dryRun ? (
            <Flex vertical gap={12}>
              <Flex wrap gap={8}>
                <Pill tone="success" dot>
                  {dryRun.matchCount} hồ sơ sẽ nhận thẻ
                </Pill>
                {dryRun.insufficientCount > 0 && (
                  <Pill tone="warning" dot>
                    {dryRun.insufficientCount} hồ sơ thiếu dữ liệu để xét
                  </Pill>
                )}
              </Flex>
              <Table<DryRunSample>
                rowKey="citizenId"
                dataSource={dryRun.samples}
                columns={columns}
                pagination={false}
                size="middle"
                scroll={{ x: 640 }}
              />
              {dryRun.matchCount === 0 && (
                <Alert
                  type="warning"
                  showIcon
                  title="Không hồ sơ mẫu nào thuộc diện"
                  description="Có thể điều kiện đang quá chặt, hoặc chỉ là do tập hồ sơ mẫu chưa đại diện. Nên rà lại điều kiện trước khi xuất bản."
                />
              )}
            </Flex>
          ) : (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="Chưa chạy thử lần nào - bấm “Chạy thử” để xem chính sách này chạm tới ai."
            />
          )}
        </SectionCard>
      </Col>

      {/* ── Xuất bản / thu hồi ──────────────────────────────────────── */}
      <Col xs={24} xl={10}>
        {status === "published" ? (
          <SectionCard
            title="Thu hồi"
            description={`Chính sách đang áp dụng (bản ${version}). Thu hồi sẽ ngừng gửi tới công dân ngay lập tức - dùng khi phát hiện diễn giải sai.`}
          >
            <Flex vertical gap={12}>
              <Input
                placeholder="Lý do thu hồi, vd: diễn giải sai Điều 2 khoản 1"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
              <Button
                danger
                type="primary"
                icon={<IconRetract />}
                onClick={onRetract}
                loading={pending}
                disabled={!reason.trim()}
              >
                Thu hồi chính sách
              </Button>
            </Flex>
          </SectionCard>
        ) : (
          <SectionCard
            title="Xuất bản"
            description="Xuất bản là ranh giới giữa “đề xuất” và “Nhà nước tuyên bố”. Người ghi tên ở đây là người chịu trách nhiệm về diễn giải pháp luật này."
          >
            <Flex vertical gap={12}>
              <Flex vertical gap={6}>
                <Text style={{ ...typo.caption, color: brand.inkMuted }}>Người duyệt</Text>
                <Input
                  placeholder="Họ tên người chịu trách nhiệm"
                  value={reviewer}
                  onChange={(e) => setReviewer(e.target.value)}
                />
              </Flex>
              <Flex vertical gap={6}>
                <Text style={{ ...typo.caption, color: brand.inkMuted }}>
                  Người duyệt thứ hai - bắt buộc nếu điều kiện chạm thuộc tính nhạy cảm
                </Text>
                <Input
                  placeholder="Để trống nếu chính sách không nhạy cảm"
                  value={secondReviewer}
                  onChange={(e) => setSecondReviewer(e.target.value)}
                />
              </Flex>
              <Button
                type="primary"
                icon={<IconPublish />}
                onClick={onPublish}
                loading={pending}
                disabled={!reviewer.trim()}
              >
                Xuất bản
              </Button>
              <div
                style={{
                  background: brand.sunken,
                  borderRadius: radius.chip,
                  padding: "10px 12px",
                }}
              >
                <Text style={{ ...typo.caption, color: brand.inkMuted }}>
                  Backend còn chặn thêm: phải có trích dẫn điều/khoản, và không còn điều kiện nào
                  chưa ánh xạ được.
                </Text>
              </div>
            </Flex>
          </SectionCard>
        )}
      </Col>

      {(retractReason && status === "retracted") || blocked ? (
        <Col span={24}>
          <Flex vertical gap={12}>
            {retractReason && status === "retracted" && (
              <Alert type="error" showIcon title="Đã thu hồi" description={retractReason} />
            )}
            {blocked && <Alert type="error" showIcon title="Backend từ chối" description={blocked} />}
          </Flex>
        </Col>
      ) : null}
    </Row>
  );
}
