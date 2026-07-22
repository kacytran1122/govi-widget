"use client";

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  LỚP UI — ranh giới giữa app và Ant Design.
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * `"use client"` ở đây là BẮT BUỘC: component antd v6 dùng React Context nên
 * không chạy được trong Server Component ("createContext is not a function").
 * Nhờ đánh dấu tại đúng ranh giới này, trang vẫn là Server Component và vẫn
 * truy vấn DB trực tiếp — chỉ phần giao diện chạy ở client.
 *
 * QUY TẮC: **chỉ file trong `components/ui/` được `import ... from "antd"`.**
 * Mọi nơi khác import từ `@/components/ui`. ESLint chặn vi phạm
 * (`no-restricted-imports` trong `eslint.config.mjs`).
 *
 * Vì sao: muốn đổi antd sang thư viện khác, hoặc chỉnh một component cho khớp
 * Figma, thì sửa đúng một file ở đây — không phải quét cả app.
 *
 * Thêm component mới: re-export thẳng nếu dùng nguyên bản (khối dưới), hoặc tạo
 * file wrapper riêng khi cần đổi API/mặc định (xem `stat-card.tsx`, `page-header.tsx`).
 *
 * ⚠️ TRONG SERVER COMPONENT: chỉ được RENDER (`<Tag>`, `<Alert>`…), KHÔNG được
 * truy cập thuộc tính hay destructure — vd `const { Paragraph } = Typography`
 * hoặc `<Typography.Paragraph>`. Vì file này là `"use client"`, phía server mỗi
 * export chỉ là một *client reference*, không phải object thật: `.Paragraph` ra
 * `undefined` và React ném "Element type is invalid" lúc render.
 *
 * Cần chữ có định dạng trong một trang server thì dùng thẻ HTML thường, hoặc
 * tách phần đó ra một client component riêng.
 */

// Dùng nguyên bản — re-export để chỗ khác không phải chạm vào "antd".
export {
  Alert,
  /** `App.useApp()` — dùng message/modal/notification đúng theme. Đừng dùng API tĩnh `message.x()`. */
  App,
  Avatar,
  Badge,
  Breadcrumb,
  Button,
  Card,
  Col,
  DatePicker,
  Divider,
  Drawer,
  Dropdown,
  Empty,
  Flex,
  Form,
  Grid,
  Input,
  InputNumber,
  Layout,
  Menu,
  Modal,
  Popconfirm,
  Progress,
  Result,
  Row,
  Segmented,
  Select,
  Skeleton,
  Space,
  Spin,
  Statistic,
  Table,
  Tabs,
  Tag,
  Tooltip,
  Typography,
  theme,
} from "antd";

export type {
  ButtonProps,
  CardProps,
  MenuProps,
  TableColumnsType,
  TableProps,
  TagProps,
} from "antd";

// Wrapper riêng của Govi.
export { Pill } from "./pill";
export type { PillProps, PillTone } from "./pill";
export { TextArea, CodeArea, DateField, SearchField } from "./fields";
export type { DateFieldProps } from "./fields";
export { StatCard } from "./stat-card";
export type { StatCardProps } from "./stat-card";
export { PageHeader } from "./page-header";
export type { PageHeaderProps } from "./page-header";
export { SectionCard } from "./section-card";
export type { SectionCardProps } from "./section-card";
export { DeltaPill } from "./delta-pill";
export type { DeltaTone } from "./delta-pill";
