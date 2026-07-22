# Govi dùng project GCP CÓ SẴN (dailymate-499908) chứ không tạo project mới.
#
# Lý do: billing account 01A868 đã chạm trần quota số project được trả tiền
# (dailymate + datamate + edua là hết suất). Tạo project mới thì tạo được nhưng
# không gắn nổi billing → không dựng nổi VM, mà xin nâng quota mất vài ngày.
# Nên dùng chung project; mọi tài nguyên Govi đều mang tiền tố `govi-` để không lẫn.
data "google_project" "govi" {
  project_id = var.project_id
}

locals {
  services = [
    "compute.googleapis.com",          # VM, static IP, firewall
    "artifactregistry.googleapis.com", # kho docker image
    "cloudbuild.googleapis.com",       # build image TRÊN hạ tầng Google
    "iam.googleapis.com",
    "iamcredentials.googleapis.com", # impersonate SA
    "sts.googleapis.com",            # Workload Identity Federation (GitHub → GCP)
    "iap.googleapis.com",            # SSH vào VM không cần mở port 22 ra Internet
    "oslogin.googleapis.com",
    "logging.googleapis.com",
    "monitoring.googleapis.com",
    "secretmanager.googleapis.com", # DATABASE_URL, ANTHROPIC_API_KEY
    "storage.googleapis.com",       # bucket giấy tờ hồ sơ kê khai
    "cloudresourcemanager.googleapis.com",
    "serviceusage.googleapis.com",
  ]
}

resource "google_project_service" "enabled" {
  project  = local.project
  for_each = toset(local.services)

  service = each.value

  # Project này còn chạy thứ khác — tắt API lúc destroy sẽ kéo sập chúng.
  disable_on_destroy = false
}
