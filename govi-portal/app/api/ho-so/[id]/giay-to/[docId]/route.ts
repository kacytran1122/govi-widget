import { cookies } from "next/headers";

import { env } from "@/lib/env";
import { ACCESS_COOKIE } from "@/lib/session-cookies";

/**
 * Chuyển tiếp một giấy tờ đính kèm từ backend về trình duyệt cán bộ.
 *
 * VÌ SAO PHẢI CÓ LỚP NÀY: backend đòi `Authorization: Bearer <token>`, mà thẻ
 * `<a href>` hay `<img src>` thì không đính header được — token của phiên nằm
 * trong cookie HttpOnly của portal, JavaScript cũng không đọc ra để tự fetch.
 * Nên portal đứng giữa: đọc cookie phía server, gọi backend kèm token, rồi trả
 * nguyên luồng bytes về.
 *
 * KHÔNG phải một lỗ hổng vòng qua auth: không có cookie phiên thì trả 401 ngay,
 * và chốt chặn thật vẫn ở backend (`require_admin` + đối chiếu giấy tờ có đúng
 * thuộc hồ sơ đó không). Lớp này chỉ chuyển token, không tự quyết quyền.
 */
export async function GET(
  _request: Request,
  // Next 16: `params` là Promise, phải await — khác hẳn bản cũ nhận object thẳng.
  { params }: { params: Promise<{ id: string; docId: string }> },
) {
  const { id, docId } = await params;

  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) {
    return new Response("Chưa đăng nhập.", { status: 401 });
  }

  const upstream = await fetch(
    `${env.GOVI_API_URL}/submissions/${encodeURIComponent(id)}/documents/${encodeURIComponent(docId)}`,
    { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" },
  );

  if (!upstream.ok) {
    return new Response(
      upstream.status === 404 ? "Không tìm thấy giấy tờ." : "Không lấy được giấy tờ.",
      { status: upstream.status },
    );
  }

  // Chuyển thẳng luồng, không đọc hết vào RAM: ảnh scan giấy tờ có thể vài MB và
  // nhiều cán bộ mở cùng lúc.
  return new Response(upstream.body, {
    headers: {
      "Content-Type": upstream.headers.get("content-type") ?? "application/octet-stream",
      "Content-Disposition": upstream.headers.get("content-disposition") ?? "inline",
      // Giữ nguyên kỷ luật của backend: không để tầng nào giữ lại bản sao giấy
      // tờ công dân, và không cho trình duyệt tự đoán lại kiểu file.
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
