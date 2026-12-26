# Một secret duy nhất chứa NGUYÊN file .env của backend (DATABASE_URL,
# ANTHROPIC_API_KEY, …). Terraform chỉ tạo cái "hộp" — giá trị do bạn nạp bằng tay
# nên KHÔNG có bí mật nào lọt vào terraform.tfstate.
#
#   gcloud secrets versions add govi-backend-env \
#     --project <project_id> --data-file=../../govi-backend/.env
resource "google_secret_manager_secret" "backend_env" {
  project = local.project

  secret_id = "govi-backend-env"

  replication {
    auto {}
  }

  depends_on = [google_project_service.enabled]
}

resource "google_secret_manager_secret" "portal_env" {
  project = local.project

  secret_id = "govi-portal-env"

  replication {
    auto {}
  }

  depends_on = [google_project_service.enabled]
}

# .env của Keycloak + Postgres của nó. Nội dung (xem README §Keycloak):
#   KC_BOOTSTRAP_ADMIN_USERNAME=... / KC_BOOTSTRAP_ADMIN_PASSWORD=...
#   KC_DB_PASSWORD=... (dùng chung cho service keycloak-db)
#
# Đây là quản trị viên CỦA KEYCLOAK (realm master) — khác hẳn tài khoản admin
# của portal (nằm trong realm govi, do terraform/keycloak/ tạo).
# Mật khẩu tài khoản quản trị của SigNoz. Nội dung:
#   SIGNOZ_ROOT_PASSWORD=...
#
# Vì sao phải có: SigNoz mở màn hình đăng ký công khai và AI ĐĂNG KÝ ĐẦU TIÊN THÌ
# THÀNH ADMIN. Tài khoản root được tạo sẵn ngay lần khởi động đầu (xem
# signoz/casting.yaml) để bịt khe hở đó.
resource "google_secret_manager_secret" "signoz_env" {
  project = local.project

  secret_id = "govi-signoz-env"

  replication {
    auto {}
  }

  depends_on = [google_project_service.enabled]
}

resource "google_secret_manager_secret" "keycloak_env" {
  project = local.project

  secret_id = "govi-keycloak-env"

  replication {
    auto {}
  }

  depends_on = [google_project_service.enabled]
}
