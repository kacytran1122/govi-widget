# ─────────────────────────────────────────────────────────────
# 1. Service account của VM — chỉ đủ quyền KÉO image + ghi log
# ─────────────────────────────────────────────────────────────
resource "google_service_account" "vm" {
  project = local.project

  account_id   = "govi-vm"
  display_name = "Govi VM runtime"

  depends_on = [google_project_service.enabled]
}

resource "google_project_iam_member" "vm" {
  for_each = toset([
    "roles/artifactregistry.reader",
    "roles/logging.logWriter",
    "roles/monitoring.metricWriter",
    "roles/secretmanager.secretAccessor",
  ])

  project = local.project
  role    = each.value
  member  = "serviceAccount:${google_service_account.vm.email}"
}

# ─────────────────────────────────────────────────────────────
# 2. Workload Identity Federation — GitHub Actions lấy quyền GCP
#    KHÔNG cần file JSON key. Không có secret dài hạn nào để rò rỉ.
# ─────────────────────────────────────────────────────────────
resource "google_iam_workload_identity_pool" "github" {
  project = local.project

  workload_identity_pool_id = "github-pool"
  display_name              = "GitHub Actions"

  depends_on = [google_project_service.enabled]
}

resource "google_iam_workload_identity_pool_provider" "github" {
  project = local.project

  workload_identity_pool_id          = google_iam_workload_identity_pool.github.workload_identity_pool_id
  workload_identity_pool_provider_id = "github-provider"
  display_name                       = "GitHub OIDC"

  attribute_mapping = {
    "google.subject"       = "assertion.sub"
    "attribute.repository" = "assertion.repository"
    "attribute.ref"        = "assertion.ref"
  }

  # Chốt chặn: chỉ token do CHÍNH các repo trong var.github_repos phát mới qua được.
  # Thiếu dòng này thì mọi repo GitHub trên đời đều đổi được token lấy quyền project.
  attribute_condition = "attribute.repository in [${join(",", [for r in var.github_repos : "\"${r}\""])}]"

  oidc {
    issuer_uri = "https://token.actions.githubusercontent.com"
  }
}

# ─────────────────────────────────────────────────────────────
# 3. Service account CI/CD — build bằng Cloud Build, push image, deploy lên VM
# ─────────────────────────────────────────────────────────────
resource "google_service_account" "cicd" {
  project = local.project

  account_id   = "govi-cicd"
  display_name = "Govi GitHub Actions deployer"

  depends_on = [google_project_service.enabled]
}

resource "google_project_iam_member" "cicd" {
  for_each = toset([
    "roles/cloudbuild.builds.editor",   # bấm nút build trên Cloud Build
    "roles/artifactregistry.writer",    # push image
    "roles/storage.admin",              # Cloud Build cần bucket staging nguồn
    "roles/logging.logWriter",          # build chạy dưới SA này nên tự ghi log
    "roles/logging.viewer",             # đọc log build để CI biết pass/fail
    "roles/compute.osAdminLogin",       # SSH vào VM chạy lệnh deploy
    "roles/iap.tunnelResourceAccessor", # đi qua IAP tunnel, không cần mở port 22
    "roles/compute.viewer",
  ])

  project = local.project
  role    = each.value
  member  = "serviceAccount:${google_service_account.cicd.email}"
}

# `gcloud compute ssh` đòi quyền actAs trên SA GẮN VỚI VM (chứ không phải SA đang
# gọi lệnh) — vì đăng nhập vào máy đồng nghĩa thao tác được dưới danh nghĩa SA đó.
# Thiếu dòng này thì CI build xong nhưng chết ở bước deploy với
# "User does not have iam.serviceAccounts.actAs permission on the instance's
# service account".
resource "google_service_account_iam_member" "cicd_act_as_vm" {
  service_account_id = google_service_account.vm.name
  role               = "roles/iam.serviceAccountUser"
  member             = "serviceAccount:${google_service_account.cicd.email}"
}

# Còn dòng này cho việc khác: build chạy dưới danh nghĩa CHÍNH SA cicd (khai trong
# cloudbuild.yaml), nên nó phải được phép "đóng vai" chính mình. Hai quyền khác nhau,
# cần cả hai.
resource "google_service_account_iam_member" "cicd_act_as_self" {

  service_account_id = google_service_account.cicd.name
  role               = "roles/iam.serviceAccountUser"
  member             = "serviceAccount:${google_service_account.cicd.email}"
}

# Cầu nối: repo GitHub nào được đóng vai SA cicd.
resource "google_service_account_iam_member" "github_impersonate" {
  for_each = toset(var.github_repos)

  service_account_id = google_service_account.cicd.name
  role               = "roles/iam.workloadIdentityUser"
  member             = "principalSet://iam.googleapis.com/${google_iam_workload_identity_pool.github.name}/attribute.repository/${each.value}"
}
