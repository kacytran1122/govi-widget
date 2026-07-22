FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /code

# Cài deps trước để tận dụng cache layer
COPY pyproject.toml ./
RUN pip install --no-cache-dir --upgrade pip && pip install --no-cache-dir .

# Chạy app bằng người dùng thường (Trivy AVD-DS-0002). Một lỗ hổng trong app mà
# tiến trình là root thì kẻ tấn công đứng sẵn ở vị trí thoát container; là uid
# thường thì còn một hàng rào nữa.
#
# uid GHIM CỨNG 10001 chứ không để Docker tự chọn: file /opt/govi/backend.env trên
# VM được bind-mount vào /code/.env với chmod 600, nên deploy.sh phải chown đúng
# uid này (xem govi-infra/ansible/files/deploy.sh — portal đã làm y hệt với 1001).
# Bind-mount đối chiếu uid SỐ, tên người dùng trong container không có ý nghĩa gì
# với host. Đổi số ở đây mà quên đổi bên deploy.sh là backend chết lúc đọc config.
RUN useradd --system --uid 10001 --create-home --shell /usr/sbin/nologin govi

# --chown: smart_search ghi cache vector vào chính thư mục dữ liệu của nó
# (`release_dir/.dense_cache.json`), nên /code phải thuộc về uid chạy app.
COPY --chown=10001:10001 . .

USER 10001

EXPOSE 8000

# Chạy qua `opentelemetry-instrument`: nó vá FastAPI/asyncpg/httpx/logging TRƯỚC khi
# app được import, rồi bắn trace + log + metric sang SigNoz. Không cần sửa code app.
#
# Cấu hình (OTEL_EXPORTER_OTLP_ENDPOINT, OTEL_SERVICE_NAME…) đọc từ biến môi trường
# thật, khai ở `environment:` của backend trong stack.yml. KHÔNG đặt mặc định ở đây:
# một mặc định trỏ localhost:4318 sẽ khiến container nào chạy ngoài swarm cũng đổ
# log lỗi kết nối, còn mặc định OTEL_SDK_DISABLED=true thì quên khai một biến là im
# lặng mất toàn bộ quan trắc. Thiếu biến → exporter báo lỗi to, đúng cái ta muốn thấy.
#
# KHÔNG thêm --reload: uvicorn reload đẻ tiến trình con, instrumentation không theo sang.
CMD ["opentelemetry-instrument", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
