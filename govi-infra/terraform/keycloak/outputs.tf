# Ba giá trị này khai vào .env của backend (secret govi-backend-env):
#
#   KEYCLOAK_SERVER_URL=<keycloak_server_url>
#   KEYCLOAK_REALM=<keycloak_realm>
#   KEYCLOAK_CLIENT_ID=<keycloak_client_id>
#   KEYCLOAK_CLIENT_SECRET=<giá trị TF_VAR_portal_client_secret bạn tự sinh>
#
# Client secret KHÔNG có output — nó là write-only, Terraform không đọc lại được.
# Đó chính là chỗ mạnh: bí mật không nằm trong state để mà rò.

output "keycloak_server_url" {
  value = var.keycloak_url
}

output "keycloak_realm" {
  value = keycloak_realm.govi.realm
}

output "keycloak_client_id" {
  value = keycloak_openid_client.portal.client_id
}

output "keycloak_issuer" {
  description = "Giá trị `iss` trong token — backend đối chiếu đúng chuỗi này."
  value       = "${var.keycloak_url}/realms/${keycloak_realm.govi.realm}"
}

output "keycloak_jwks_uri" {
  description = "Nơi backend lấy khoá công khai để kiểm chữ ký RS256."
  value       = "${var.keycloak_url}/realms/${keycloak_realm.govi.realm}/protocol/openid-connect/certs"
}
