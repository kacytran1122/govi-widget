# ── VÌ SAO ĐÂY LÀ ROOT MODULE RIÊNG, KHÔNG GỘP VÀO ../ ──────────────────────
#
# Provider keycloak xác thực với MỘT MÁY CHỦ ĐANG CHẠY ngay từ bước plan. Gộp
# chung state với hạ tầng GCP thì `terraform plan` của VM/mạng/IAM sẽ đổ mỗi khi
# Keycloak tắt — và luôn đổ ở lần apply đầu tiên, lúc VM còn chưa tồn tại.
#
# Vì vậy thứ tự dựng là:
#   1. cd ../ && terraform apply          (VM, mạng, secret, DNS)
#   2. gcloud secrets versions add govi-keycloak-env --data-file=...
#   3. ssh vào VM: sudo /opt/govi/deploy.sh keycloak
#   4. sudo /opt/govi/issue-cert.sh auth.vietnamaichallenge-govi.team <email>
#   5. cd keycloak/ && terraform apply    (realm, client, role, user)
#
# Đăng nhập bằng password grant qua client `admin-cli` có sẵn — chính là tài khoản
# bootstrap khai trong secret govi-keycloak-env.
provider "keycloak" {
  client_id = "admin-cli"
  username  = var.keycloak_admin_username
  password  = var.keycloak_admin_password
  url       = var.keycloak_url

  # Keycloak Quarkus bỏ tiền tố /auth — để rỗng cho đúng.
  base_path = ""
}
