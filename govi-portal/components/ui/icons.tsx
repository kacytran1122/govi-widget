"use client";

/**
 * Icon dùng trong app.
 *
 * PHẢI đi qua file này, KHÔNG import thẳng `@ant-design/icons` ở trang:
 * package đó gọi `React.createContext` ngay khi nạp module nhưng lại KHÔNG tự
 * khai `"use client"`, nên import từ Server Component sẽ nổ
 * "createContext is not a function" lúc build. `"use client"` ở đây là ranh giới đó.
 *
 * Đặt tên theo NGHĨA trong nghiệp vụ, không theo hình dáng icon — sau này đổi
 * bộ icon chỉ phải sửa file này.
 */
export {
  ArrowRightOutlined as IconArrowRight,
  ArrowLeftOutlined as IconArrowLeft,
  BarChartOutlined as IconAnalytics,
  BellOutlined as IconBell,
  BulbOutlined as IconInsight,
  CheckCircleOutlined as IconCompleted,
  DownOutlined as IconChevronDown,
  FallOutlined as IconTrendDown,
  FileTextOutlined as IconProcedure,
  FolderOutlined as IconFolder,
  LeftOutlined as IconChevronLeft,
  MenuOutlined as IconMenu,
  HomeOutlined as IconHome,
  QuestionCircleOutlined as IconHelp,
  RightOutlined as IconChevronRight,
  RiseOutlined as IconTrendUp,
  SearchOutlined as IconSearch,
  SettingOutlined as IconSettings,
  TeamOutlined as IconSessions,
  UpOutlined as IconChevronUp,
  UnorderedListOutlined as IconList,
  WarningOutlined as IconWarning,
  // Màn Chính sách.
  SafetyCertificateOutlined as IconPolicy,
  /** Chạy thử điều kiện trên hồ sơ mẫu — "xem trước hệ quả". */
  ExperimentOutlined as IconDryRun,
  /** Xuất bản: chính sách bắt đầu tới tay công dân. */
  SendOutlined as IconPublish,
  /** Thu hồi: rút khỏi lưu thông. */
  StopOutlined as IconRetract,
  DeleteOutlined as IconRemove,
  PlusOutlined as IconAdd,
  ClockCircleOutlined as IconDeadline,
} from "@ant-design/icons";
