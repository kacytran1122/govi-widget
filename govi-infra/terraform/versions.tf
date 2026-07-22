terraform {
  required_version = ">= 1.9"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 6.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }

  # State để local cho gọn (đang là hạ tầng một người dựng, một VM).
  # Muốn chuyển sang GCS sau: tạo bucket, rồi bỏ comment khối dưới và chạy
  # `terraform init -migrate-state`.
  #
  # backend "gcs" {
  #   bucket = "govi-tfstate"
  #   prefix = "prod"
  # }
}
