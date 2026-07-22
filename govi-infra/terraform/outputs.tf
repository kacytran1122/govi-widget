output "static_ip" {
  description = "★ IP tĩnh — trỏ bản ghi A của api.*, portal.*, auth.* và obs.* về đây."
  value       = google_compute_address.govi.address
}

output "project_id" {
  value = local.project
}

output "vm_name" {
  value = google_compute_instance.govi.name
}

output "vm_zone" {
  value = google_compute_instance.govi.zone
}

output "artifact_registry" {
  description = "Tiền tố đường dẫn image."
  value       = "${var.region}-docker.pkg.dev/${local.project}/${google_artifact_registry_repository.govi.repository_id}"
}

output "submissions_bucket" {
  description = "Bucket giấy tờ hồ sơ — khai vào GOVI_SUBMISSIONS_BUCKET trong .env backend."
  value       = google_storage_bucket.submissions.name
}

output "ssh_command" {
  description = "Vào VM (qua IAP, không cần mở port 22)."
  value       = "gcloud compute ssh ${google_compute_instance.govi.name} --zone ${var.zone} --project ${local.project} --tunnel-through-iap"
}

# ── Bốn giá trị dưới đây khai vào GitHub → Settings → Secrets and variables →
#    Actions → Variables (là *Variables*, không phải Secrets: không có gì bí mật). ──

output "gh_var_GCP_PROJECT_ID" {
  value = local.project
}

output "gh_var_GCP_WORKLOAD_IDENTITY_PROVIDER" {
  value = google_iam_workload_identity_pool_provider.github.name
}

output "gh_var_GCP_SERVICE_ACCOUNT" {
  value = google_service_account.cicd.email
}

output "gh_var_GCP_REGION" {
  value = var.region
}

output "gh_var_GCP_ZONE" {
  value = var.zone
}

output "gh_var_API_DOMAIN" {
  value = var.api_domain
}

output "gh_var_PORTAL_DOMAIN" {
  value = var.portal_domain
}

output "gh_var_AUTH_DOMAIN" {
  value = var.auth_domain
}

output "gh_var_OBS_DOMAIN" {
  value = var.obs_domain
}
