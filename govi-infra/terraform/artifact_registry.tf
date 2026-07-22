resource "google_artifact_registry_repository" "govi" {
  project = local.project

  location      = var.region
  repository_id = "govi"
  description   = "Docker image của backend + portal"
  format        = "DOCKER"

  # Dọn rác: giữ 10 image mới nhất, xoá untagged quá 7 ngày.
  cleanup_policies {
    id     = "keep-recent"
    action = "KEEP"
    most_recent_versions {
      keep_count = 10
    }
  }

  cleanup_policies {
    id     = "drop-untagged"
    action = "DELETE"
    condition {
      tag_state  = "UNTAGGED"
      older_than = "604800s"
    }
  }

  depends_on = [google_project_service.enabled]
}
