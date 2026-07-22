# Realm riêng cho Govi. Tách khỏi `master` là bắt buộc về nguyên tắc: master chỉ
# để quản trị chính Keycloak, lộ một tài khoản ở đó là mất cả máy chủ định danh.
resource "keycloak_realm" "govi" {
  realm        = var.realm_name
  enabled      = true
  display_name = "Govi"

  # Bắt HTTPS cho mọi request. nginx đã cắt TLS và chuyển X-Forwarded-Proto=https
  # nên Keycloak nhìn thấy "https" dù chặng nội bộ là HTTP thuần.
  ssl_required = "all"

  # ── Siết bề mặt: portal chỉ có đúng một tài khoản do quản trị viên tạo ──
  registration_allowed   = false # không cho tự đăng ký
  reset_password_allowed = false # không có luồng "quên mật khẩu" (chưa cấu hình SMTP)
  remember_me            = false
  verify_email           = false
  edit_username_allowed  = false

  # Đăng nhập bằng đúng username. Bật login-bằng-email sẽ mở thêm một đường dò tài khoản.
  login_with_email_allowed = false

  # ── Vòng đời token ──
  # Access token ngắn để token lỡ rò cũng nhanh hết hạn; phiên dài vừa đủ một ca làm.
  access_token_lifespan    = "15m"
  sso_session_idle_timeout = "30m"
  sso_session_max_lifespan = "10h"

  # revoke_refresh_token = false (mặc định) là CỐ Ý. Bật lên thì mỗi refresh token
  # chỉ dùng được một lần, mà Next.js render nhiều server component song song có thể
  # refresh đồng thời → cái thứ hai bị từ chối và người dùng văng ra giữa chừng.
  # Đổi lại phải chấp nhận refresh token dùng lại được trong vòng đời phiên.

  # ── Chống dò mật khẩu ──
  # Đây là thứ thực sự bảo vệ tài khoản admin, vì realm này KHÔNG đặt password_policy
  # (mật khẩu demo `admin` sẽ bị mọi policy độ dài từ chối — xem variables.tf).
  security_defenses {
    brute_force_detection {
      max_login_failures               = 20
      wait_increment_seconds           = 60
      quick_login_check_milli_seconds  = 1000
      minimum_quick_login_wait_seconds = 60
      max_failure_wait_seconds         = 900
      failure_reset_time_seconds       = 43200
      permanent_lockout                = false # đừng tự khoá vĩnh viễn tài khoản demo duy nhất
    }

    headers {
      x_frame_options                     = "DENY"
      content_security_policy             = "frame-src 'self'; frame-ancestors 'self'; object-src 'none';"
      content_security_policy_report_only = ""
      x_content_type_options              = "nosniff"
      x_robots_tag                        = "none"
      x_xss_protection                    = "1; mode=block"
      strict_transport_security           = "max-age=31536000; includeSubDomains"
    }
  }
}
