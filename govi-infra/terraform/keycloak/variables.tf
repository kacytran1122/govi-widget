variable "keycloak_url" {
  description = "URL công khai của Keycloak (khớp KC_HOSTNAME trong stack-keycloak.yml)."
  type        = string
  default     = "https://auth.vietnamaichallenge-govi.team"
}

variable "keycloak_admin_username" {
  description = <<-EOT
    Quản trị viên realm master — CHÍNH LÀ KC_BOOTSTRAP_ADMIN_USERNAME trong secret
    govi-keycloak-env. Đặt qua biến môi trường, đừng ghi vào tfvars:
      export TF_VAR_keycloak_admin_username=...
  EOT
  type        = string
  sensitive   = true
}

variable "keycloak_admin_password" {
  description = "Mật khẩu tương ứng (KC_BOOTSTRAP_ADMIN_PASSWORD). export TF_VAR_keycloak_admin_password=..."
  type        = string
  sensitive   = true
}

variable "realm_name" {
  description = "Tên realm chứa người dùng của portal. Tách hẳn realm master (nơi quản trị Keycloak)."
  type        = string
  default     = "govi"
}

variable "portal_client_id" {
  description = "Client ID mà backend dùng để đổi user/mật khẩu lấy token."
  type        = string
  default     = "govi-portal"
}

variable "portal_client_secret" {
  description = <<-EOT
    Bí mật của client govi-portal. Write-only: KHÔNG vào state, KHÔNG vào plan.
    Giá trị này phải TRÙNG với KEYCLOAK_CLIENT_SECRET trong .env của backend.
      export TF_VAR_portal_client_secret="$(openssl rand -hex 32)"
  EOT
  type        = string
  sensitive   = true
}

variable "portal_client_secret_version" {
  description = <<-EOT
    Cờ xoay khoá. Terraform không đọc được giá trị write-only để so sánh, nên chỉ
    ghi lại khi số này đổi. Đổi bí mật = tăng số này lên 1.
  EOT
  type        = number
  default     = 1
}

variable "admin_username" {
  description = "Tài khoản đăng nhập portal."
  type        = string
  default     = "admin"
}

variable "admin_email" {
  description = <<-EOT
    Email của tài khoản portal. Bắt buộc vì Keycloak 24+ coi email là trường hồ sơ
    bắt buộc — thiếu là ROPC trả "Account is not fully set up". KHÔNG xuất hiện
    trong token (scope email đã bị gỡ khỏi client), nên đặt gì cũng được.
  EOT
  type        = string
  default     = "admin@gmail.com"
}

variable "admin_password" {
  description = <<-EOT
    Mật khẩu ban đầu của tài khoản portal. CHỈ có tác dụng lúc TẠO user lần đầu —
    Keycloak không cho Terraform sửa mật khẩu của user đã tồn tại. Đổi mật khẩu sau
    này làm trong admin console, hoặc `terraform destroy` riêng resource user.
  EOT
  type        = string
  sensitive   = true
  default     = "admin"
}
