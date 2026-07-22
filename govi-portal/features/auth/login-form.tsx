"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Alert, Button, Form, Input } from "@/components/ui";
import { radius, typo } from "@/lib/theme";

import { login } from "./actions";

/**
 * Form đăng nhập của CHÍNH portal — người dùng không bao giờ thấy giao diện
 * Keycloak. Đây là toàn bộ điểm mấu chốt của kiến trúc: cán bộ chỉ biết một
 * trang duy nhất, phần định danh do Keycloak lo ở phía sau.
 */
export function LoginForm({ next }: { next?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFinish(values: { username: string; password: string }) {
    setError(null);
    setSubmitting(true);
    const res = await login({ ...values, next });

    if (!res.ok) {
      setError(res.error);
      setSubmitting(false);
      return;
    }
    // Cố ý KHÔNG tắt `submitting` ở nhánh thành công: giữ nút ở trạng thái chờ
    // suốt lúc chuyển trang, tránh bấm lần hai.

    // `router.refresh()` để layout đọc lại phiên vừa tạo; nếu không, khung
    // dashboard vẫn giữ bản render lúc chưa đăng nhập.
    startTransition(() => {
      router.replace(res.data.next);
      router.refresh();
    });
  }

  return (
    <Form layout="vertical" onFinish={onFinish} requiredMark={false} size="large">
      {error ? (
        <Alert
          type="error"
          showIcon
          title={error}
          style={{ marginBottom: 20, borderRadius: radius.control }}
        />
      ) : null}

      <Form.Item
        label={<span style={{ ...typo.bodyMedium }}>Tên đăng nhập</span>}
        name="username"
        rules={[{ required: true, message: "Nhập tên đăng nhập" }]}
      >
        <Input placeholder="Tên đăng nhập" autoComplete="username" autoFocus />
      </Form.Item>

      <Form.Item
        label={<span style={{ ...typo.bodyMedium }}>Mật khẩu</span>}
        name="password"
        rules={[{ required: true, message: "Nhập mật khẩu" }]}
      >
        <Input.Password placeholder="Mật khẩu" autoComplete="current-password" />
      </Form.Item>

      <Button
        type="primary"
        htmlType="submit"
        block
        loading={submitting || pending}
        style={{ height: 46, borderRadius: radius.control, ...typo.bodyMedium }}
      >
        Đăng nhập
      </Button>
    </Form>
  );
}
