"use client";

import { DatePicker, Input } from "antd";
import type { InputProps, InputRef } from "antd";
import type { TextAreaProps } from "antd/es/input";
import dayjs from "dayjs";
import { forwardRef } from "react";

import { IconSearch } from "@/components/ui/icons";
import { brand, radius } from "@/lib/theme";

/**
 * ─── Ô NHẬP ─────────────────────────────────────────────────────────────────
 *
 * Bọc sẵn ở đây thay vì để mỗi màn tự chỉnh: dáng ô nhập là chuyện của hệ
 * thiết kế, không phải của màn hình. Màn hình chỉ nói "đây là ô nhiều dòng",
 * "đây là ô ngày" — cao bao nhiêu, bo góc mấy, hiện ngày kiểu Việt Nam hay
 * kiểu Mỹ là việc của file này.
 *
 * Mọi ô đều nhận `value`/`onChange` đúng giao ước của `Form.Item`, nên dùng
 * được thẳng: `<Form.Item name="deadline"><DateField /></Form.Item>`.
 */

/**
 * Ô nhiều dòng. Mặc định TỰ CO GIÃN theo nội dung thay vì cố định `rows`.
 *
 * Vì sao autoSize là mặc định: `rows={2}` cứng làm người soạn phải cuộn trong
 * một ô cao 2 dòng khi dán vào một đoạn văn bản pháp luật — vừa khó đọc lại
 * vừa dễ bỏ sót chữ. Cho ô nở tới `maxRows` rồi mới cuộn thì đọc được cả đoạn.
 */
export const TextArea = forwardRef<InputRef, TextAreaProps>(function TextArea(
  { autoSize, style, ...rest },
  ref,
) {
  return (
    <Input.TextArea
      ref={ref}
      autoSize={autoSize ?? { minRows: 3, maxRows: 12 }}
      style={{ lineHeight: 1.7, ...style }}
      {...rest}
    />
  );
});

/**
 * Ô văn bản dài dạng ĐƠN SẮC — cho JSON, trích đoạn văn bản gốc: những thứ
 * đọc theo dòng và cần nhìn rõ khoảng trắng. Nền chìm để phân biệt ngay với ô
 * người dùng gõ vào.
 */
export const CodeArea = forwardRef<InputRef, TextAreaProps>(function CodeArea(
  { autoSize, style, ...rest },
  ref,
) {
  return (
    <Input.TextArea
      ref={ref}
      autoSize={autoSize ?? { minRows: 6, maxRows: 20 }}
      style={{
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        fontSize: 13,
        lineHeight: 1.6,
        background: brand.sunken,
        ...style,
      }}
      {...rest}
    />
  );
});

export type DateFieldProps = {
  /** Dạng `yyyy-mm-dd` — đúng thứ backend nhận, không phải object ngày tháng. */
  value?: string;
  onChange?: (value: string | undefined) => void;
  placeholder?: string;
  disabled?: boolean;
  /** Chặn chọn ngày quá khứ — dùng cho hạn nộp hồ sơ. */
  disablePast?: boolean;
};

/**
 * Ô chọn ngày.
 *
 * THAY CHO `<Input type="date" />`: ô ngày của trình duyệt hiện theo locale của
 * MÁY người dùng, nên cùng một hạn nộp có máy hiện `12/31/2026` có máy hiện
 * `2026-12-31` — cán bộ Việt Nam đọc `dd/mm/yyyy`. Nó cũng không ăn theme,
 * đứng cạnh các ô khác là thấy lệch ngay.
 *
 * Vào/ra vẫn là chuỗi `yyyy-mm-dd` để `Form` và server action không phải biết
 * tới dayjs.
 */
export function DateField({
  value,
  onChange,
  placeholder = "dd/mm/yyyy",
  disabled,
  disablePast,
}: DateFieldProps) {
  return (
    <DatePicker
      style={{ width: "100%" }}
      format="DD/MM/YYYY"
      placeholder={placeholder}
      disabled={disabled}
      value={value ? dayjs(value) : null}
      onChange={(d) => onChange?.(d ? d.format("YYYY-MM-DD") : undefined)}
      disabledDate={disablePast ? (d) => d.isBefore(dayjs(), "day") : undefined}
    />
  );
}

/**
 * Ô tìm kiếm ở topbar — NGOẠI LỆ duy nhất giữ dáng pill 46px của Figma
 * (node 785:16749). Mọi ô nhập khác dùng dáng biểu mẫu mặc định trong
 * `antdTheme.components.Input`.
 */
export const SearchField = forwardRef<InputRef, InputProps>(function SearchField(
  { style, ...rest },
  ref,
) {
  return (
    <Input
      ref={ref}
      prefix={<IconSearch style={{ color: brand.inkMuted, fontSize: 20, marginInlineEnd: 4 }} />}
      style={{ height: 46, borderRadius: radius.pill, paddingInline: 20, ...style }}
      {...rest}
    />
  );
});
