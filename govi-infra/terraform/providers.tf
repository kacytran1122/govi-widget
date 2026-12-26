provider "google" {
  project = var.project_id
  region  = var.region
  zone    = var.zone
}

locals {
  project = var.project_id
}
