terraform {
  # 1.11+ vì dùng write-only argument (`client_secret_wo`) — nhờ nó bí mật của
  # client KHÔNG bao giờ nằm trong state lẫn plan file.
  required_version = ">= 1.11"

  required_providers {
    keycloak = {
      source  = "keycloak/keycloak"
      version = "~> 5.8"
    }
  }

  # State riêng, để local giống root GCP. KHÔNG gộp state với ../ — xem README.
}
