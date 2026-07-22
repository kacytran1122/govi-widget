variable "project_id" {
  description = "ID project GCP CÓ SẴN để đặt tài nguyên Govi (không tạo mới)."
  type        = string
  default     = "dailymate-499908"
}

variable "region" {
  description = "Region đặt tài nguyên. Singapore là gần Việt Nam nhất."
  type        = string
  default     = "asia-southeast1"
}

variable "zone" {
  description = "Zone của VM."
  type        = string
  default     = "asia-southeast1-a"
}

variable "machine_type" {
  description = "Kiểu máy VM. e2-custom-4-8192 = đúng 4 vCPU / 8GB RAM."
  type        = string
  default     = "e2-custom-4-8192"
}

variable "boot_disk_gb" {
  description = "Dung lượng ổ đĩa VM (GB). Image docker + build cache ăn chỗ, đừng để dưới 50."
  type        = number
  default     = 50
}

variable "api_domain" {
  description = "Domain của backend."
  type        = string
  default     = "api.vietnamaichallenge-govi.team"
}

variable "portal_domain" {
  description = "Domain của portal quản trị (deploy sau, cùng VM)."
  type        = string
  default     = "portal.vietnamaichallenge-govi.team"
}

variable "auth_domain" {
  description = "Domain của Keycloak (máy chủ định danh, cùng VM)."
  type        = string
  default     = "auth.vietnamaichallenge-govi.team"
}

variable "obs_domain" {
  description = "Domain của SigNoz (quan trắc: trace/log/metric, cùng VM)."
  type        = string
  default     = "obs.vietnamaichallenge-govi.team"
}

variable "submissions_bucket" {
  description = <<-EOT
    Bucket chứa giấy tờ người dân đính kèm hồ sơ kê khai.
    Tên bucket là DUY NHẤT TRÊN TOÀN GOOGLE (không phải trong project), nên phải
    kèm project_id — "govi-submissions" trơ trọi gần như chắc chắn đã có người lấy.
  EOT
  type        = string
  default     = "govi-submissions-dailymate-499908"
}

variable "submissions_retention_days" {
  description = <<-EOT
    Số ngày giữ giấy tờ trước khi GCS tự xoá.
    Đây là con số NGHIỆP VỤ, không phải kỹ thuật: nó là lời hứa với người dân về
    thời gian Govi giữ ảnh CCCD của họ. Đổi thì đổi cả câu cam kết ở
    docs/policy-radar-spec.md và màn hình nộp hồ sơ của extension.
  EOT
  type        = number
  default     = 90
}

variable "github_repos" {
  description = <<-EOT
    Các repo GitHub được phép deploy qua Workload Identity Federation,
    dạng "owner/repo". CHỈ những repo trong danh sách này lấy được quyền GCP.
  EOT
  type        = list(string)
  # govi-widget là monorepo (widget + backend + portal + infra) — mọi deploy giờ
  # đi từ đây. Hai repo cũ còn trong danh sách để giữ đường lùi lúc chuyển giao;
  # monorepo deploy xanh ổn định rồi thì bỏ chúng đi cho đúng least-privilege.
  default = [
    "Cyra-Labs/govi-widget",
    "Cyra-Labs/govi-backend",
    "Cyra-Labs/govi-portal",
  ]
}
