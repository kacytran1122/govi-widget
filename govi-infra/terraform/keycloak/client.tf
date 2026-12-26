# Client mà BACKEND dùng để đổi user/mật khẩu lấy token. Không phải client của
# trình duyệt: người dùng không bao giờ được redirect tới Keycloak.
resource "keycloak_openid_client" "portal" {
  realm_id  = keycloak_realm.govi.id
  client_id = var.portal_client_id
  name      = "Govi Portal"
  enabled   = true

  # CONFIDENTIAL: mọi lần gọi token endpoint đều phải kèm client secret. Giữ được
  # vì bên gọi là backend (server), không phải JavaScript trong trình duyệt.
  access_type = "CONFIDENTIAL"

  # Write-only → bí mật không nằm trong state lẫn plan file.
  client_secret_wo         = var.portal_client_secret
  client_secret_wo_version = var.portal_client_secret_version

  # ── Chỉ bật ĐÚNG một luồng ──
  # Direct Access Grant (ROPC) là luồng duy nhất giấu được giao diện Keycloak:
  # backend nhận user/mật khẩu rồi tự gọi token endpoint.
  direct_access_grants_enabled = true

  # Tắt hết phần còn lại. Không có redirect nghĩa là không có bề mặt tấn công
  # open-redirect / đánh cắp authorization code.
  standard_flow_enabled                     = false
  implicit_flow_enabled                     = false
  service_accounts_enabled                  = false
  oauth2_device_authorization_grant_enabled = false

  valid_redirect_uris = []
  web_origins         = []

  # ── Siết nội dung token ──
  # false = token CHỈ chứa những role đã khai vào scope của client bên dưới
  # (keycloak_generic_role_mapper), thay vì đổ toàn bộ role của user vào.
  full_scope_allowed = false

  use_refresh_tokens = true
}

# ── Client scope tối giản ────────────────────────────────────────────────────
# Scope `profile` mặc định nhét vào token: name, given_name, family_name, gender,
# birthdate, locale, picture, website, zoneinfo, updated_at… Backend chỉ cần biết
# "ai" và "vai trò gì", nên thay `profile`+`email` bằng scope tự tạo chứa đúng
# MỘT mapper: username.
resource "keycloak_openid_client_scope" "minimal" {
  realm_id               = keycloak_realm.govi.id
  name                   = "govi-minimal"
  description            = "Chỉ preferred_username + audience. Thay cho profile/email."
  include_in_token_scope = true
}

resource "keycloak_openid_user_property_protocol_mapper" "username" {
  realm_id        = keycloak_realm.govi.id
  client_scope_id = keycloak_openid_client_scope.minimal.id
  name            = "username"

  user_property = "username"
  claim_name    = "preferred_username"

  add_to_access_token = true
  add_to_id_token     = true
  add_to_userinfo     = false
}

# Không có mapper này thì `aud` của access token là "account", và backend không có
# cách nào khẳng định token được phát cho CHÍNH nó.
resource "keycloak_openid_audience_protocol_mapper" "portal_audience" {
  realm_id        = keycloak_realm.govi.id
  client_scope_id = keycloak_openid_client_scope.minimal.id
  name            = "audience"

  included_client_audience = keycloak_openid_client.portal.client_id

  add_to_access_token = true
  add_to_id_token     = false
}

# ── Gắn scope vào client (authoritative: đúng danh sách này, không hơn) ───────
#   basic        — sub, auth_time (Keycloak coi là tối thiểu)
#   roles        — realm_access.roles, đã bị full_scope_allowed=false giới hạn lại
#   govi-minimal — preferred_username + aud
# Cố tình BỎ: profile, email, web-origins, acr, address, phone, microprofile-jwt.
resource "keycloak_openid_client_default_scopes" "portal" {
  realm_id  = keycloak_realm.govi.id
  client_id = keycloak_openid_client.portal.id

  default_scopes = [
    "basic",
    "roles",
    keycloak_openid_client_scope.minimal.name,
  ]
}

# Danh sách rỗng = client KHÔNG được phép xin thêm scope nào lúc chạy
# (offline_access, address, phone, microprofile-jwt).
resource "keycloak_openid_client_optional_scopes" "portal" {
  realm_id  = keycloak_realm.govi.id
  client_id = keycloak_openid_client.portal.id

  optional_scopes = []
}

# full_scope_allowed=false chặn hết role khỏi token, nên phải khai LẠI đúng role
# mình muốn thấy. Thiếu dòng này thì realm_access.roles rỗng và backend từ chối
# mọi request dù user có role admin.
resource "keycloak_generic_role_mapper" "portal_admin" {
  realm_id  = keycloak_realm.govi.id
  client_id = keycloak_openid_client.portal.id
  role_id   = keycloak_role.admin.id
}
