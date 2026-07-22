# Đúng MỘT role, theo yêu cầu. Cán bộ dùng portal thì có role này, không thì không
# vào được — không có bậc trung gian nào.
#
# Muốn thêm vai trò (vd "reviewer" chỉ được duyệt gợi ý) thì thêm keycloak_role ở
# đây, thêm một keycloak_generic_role_mapper vào scope của client (client.tf), rồi
# siết ở dependency phía backend.
resource "keycloak_role" "admin" {
  realm_id    = keycloak_realm.govi.id
  name        = "admin"
  description = "Toàn quyền trên portal quản trị Govi."

  lifecycle {
    # Keycloak 26.7 TỪ CHỐI (403) mọi lệnh SỬA realm role qua Admin API — cả
    # `PUT /roles/{name}` lẫn `PUT /roles-by-id/{id}` — trong khi TẠO role, gán role,
    # và sửa chính realm đều bình thường. Log của Keycloak không ghi lý do.
    #
    # Không ignore thì mỗi lần apply, terraform thấy `composite_roles` (computed,
    # rỗng sau import) là "thay đổi" → gọi PUT → 403 → apply đổ, dù thực tế role
    # đã đúng y hệt mong muốn.
    #
    # Role này chỉ có tên + mô tả và sẽ không đổi. Cần sửa thật thì xoá tay trong
    # admin console rồi apply lại để tạo mới.
    ignore_changes = [composite_roles]
  }
}

resource "keycloak_user" "admin" {
  realm_id = keycloak_realm.govi.id
  username = var.admin_username
  enabled  = true

  # Ba trường này BẮT BUỘC phải có, dù luồng đăng nhập chẳng dùng tới.
  #
  # Keycloak 24+ bật "declarative user profile" mặc định, coi email/họ/tên là
  # trường bắt buộc. Thiếu bất kỳ cái nào thì required action VERIFY_PROFILE kích
  # hoạt ĐỘNG — nó KHÔNG nằm trong mảng `requiredActions` của user nên nhìn API
  # tưởng hồ sơ sạch. Luồng ROPC không có giao diện để chạy required action, nên
  # Keycloak chỉ trả `invalid_grant: Account is not fully set up`, và không đời nào
  # đăng nhập được. Mất khá lâu mới lần ra — đừng xoá mấy dòng này.
  #
  # Cách khác là tắt hẳn required action VERIFY_PROFILE của realm; điền ba trường
  # gọn hơn và không nới lỏng cấu hình realm cho những user sau này.
  #
  # Không lo rò thông tin: scope `email` và `profile` đã bị gỡ khỏi client
  # (client.tf) nên mấy giá trị này KHÔNG xuất hiện trong token.
  email          = var.admin_email
  email_verified = true
  first_name     = "Quản trị"
  last_name      = "Govi"

  initial_password {
    value = var.admin_password
    # false = đăng nhập phát vào thẳng, không bắt đổi mật khẩu. Bắt đổi thì luồng
    # ROPC sẽ trả lỗi thay vì token (không có giao diện Keycloak để người dùng đổi).
    temporary = false
  }

  lifecycle {
    # initial_password chỉ có tác dụng lúc tạo. Không ignore thì mỗi lần đổi
    # var.admin_password Terraform lại báo diff mà apply xong chẳng đổi được gì.
    ignore_changes = [initial_password]
  }
}

# Role mặc định Keycloak tự gán cho mọi user của realm (offline_access,
# uma_authorization, quyền tự xem hồ sơ trên client `account`). Khai ra đây để
# terraform BIẾT nó tồn tại và không gỡ mất — xem chú thích `exhaustive` bên dưới.
data "keycloak_role" "default_roles" {
  realm_id = keycloak_realm.govi.id
  name     = "default-roles-${var.realm_name}"
}

resource "keycloak_user_roles" "admin" {
  realm_id = keycloak_realm.govi.id
  user_id  = keycloak_user.admin.id

  role_ids = [
    keycloak_role.admin.id,
    data.keycloak_role.default_roles.id,
  ]

  # false = gán BỔ SUNG, không phải danh sách độc quyền.
  #
  # Để `true` là sai: Keycloak tự gán `default-roles-govi` cho mọi user mới (nó kéo
  # theo offline_access, uma_authorization, quyền trên client `account`). Terraform
  # authoritative sẽ GỠ role đó ra vì nó không có trong danh sách này — tự tay làm
  # hỏng một thứ mình không hề định đụng tới.
  exhaustive = false
}
