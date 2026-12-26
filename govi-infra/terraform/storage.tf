# ─────────────────────────────────────────────────────────────
# Kho giấy tờ hồ sơ kê khai
#
# Người dân đính kèm CCCD, giấy tờ chứng minh chỗ ở… khi nộp hồ sơ qua extension.
# Cán bộ mở lại xem ở portal (/ho-so) để đối chiếu với cảnh báo của AI.
#
# ĐÂY LÀ DỮ LIỆU CÁ NHÂN NHẠY CẢM. Ba lớp chặn dưới đây không phải tuỳ chọn:
#   1. `public_access_prevention` — không có đường nào biến object thành công khai,
#      kể cả khi ai đó lỡ tay gán allUsers.
#   2. `uniform_bucket_level_access` — tắt hẳn ACL theo từng object. Còn ACL thì
#      quyền nằm rải rác ở hàng nghìn object, không ai rà nổi.
#   3. `soft_delete_policy = 0` — MẶC ĐỊNH của GCS là giữ lại bản đã xoá 7 ngày.
#      Với ảnh CCCD thì "đã xoá nhưng vẫn còn 7 ngày" là cam kết sai với người dân,
#      và lifecycle bên dưới sẽ hoá ra không xoá thật.
#
# Bucket KHÔNG bao giờ được mở ra Internet. Portal xem file qua signed URL ngắn hạn
# do backend cấp sau khi đã kiểm phiên cán bộ.
# ─────────────────────────────────────────────────────────────
resource "google_storage_bucket" "submissions" {
  project = local.project

  name     = var.submissions_bucket
  location = var.region

  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"

  # Không bật versioning: bản cũ của một file giấy tờ vẫn là giấy tờ của người
  # dân, mà lifecycle bên dưới chỉ đếm tuổi bản hiện hành.
  versioning {
    enabled = false
  }

  soft_delete_policy {
    retention_duration_seconds = 0
  }

  # Giữ đúng thời hạn nghiệp vụ rồi tự xoá. Không có dòng này thì Govi tích tụ
  # giấy tờ công dân vô thời hạn — thứ không ai định làm nhưng mặc định sẽ xảy ra.
  lifecycle_rule {
    condition {
      age = var.submissions_retention_days
    }
    action {
      type = "Delete"
    }
  }

  # Dọn cả phần upload dở dang: multipart bỏ giữa chừng vẫn tính tiền, và những
  # mảnh đó vẫn là giấy tờ của người dân.
  lifecycle_rule {
    condition {
      age = 1
    }
    action {
      type = "AbortIncompleteMultipartUpload"
    }
  }

  depends_on = [google_project_service.enabled]
}

# Chỉ VM (backend) được đọc/ghi. Gán ở CẤP BUCKET chứ không phải cấp project —
# SA của VM đã có `secretmanager.secretAccessor` toàn project, không nên cộng thêm
# quyền storage toàn project chỉ vì một cái bucket.
resource "google_storage_bucket_iam_member" "submissions_vm" {
  bucket = google_storage_bucket.submissions.name
  role   = "roles/storage.objectAdmin"
  member = "serviceAccount:${google_service_account.vm.email}"
}
