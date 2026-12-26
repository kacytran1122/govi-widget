data "google_compute_image" "ubuntu" {

  family  = "ubuntu-2404-lts-amd64"
  project = "ubuntu-os-cloud"
}

resource "google_compute_instance" "govi" {
  project = local.project

  name         = "govi-prod"
  machine_type = var.machine_type
  zone         = var.zone
  tags         = ["govi-web"]

  boot_disk {
    initialize_params {
      image = data.google_compute_image.ubuntu.self_link
      size  = var.boot_disk_gb
      type  = "pd-balanced"
    }
  }

  network_interface {
    subnetwork = google_compute_subnetwork.govi.id

    access_config {
      nat_ip = google_compute_address.govi.address
    }
  }

  service_account {
    email  = google_service_account.vm.email
    scopes = ["cloud-platform"]
  }

  # Terraform CHỈ dựng máy trần. Cài docker, dựng swarm, rải cấu hình là việc của
  # Ansible (`ansible/site.yml`) — một nguồn sự thật, chạy lại bao nhiêu lần cũng được,
  # không phải reboot máy mới thấy thay đổi như cách dùng startup-script.
  metadata = {
    enable-oslogin = "TRUE"
    # Chặn khoá SSH cấp project (Trivy AVD-GCP-0030): lộ một khoá project là lộ mọi
    # máy dùng chung project — mà Govi đang Ở NHỜ project dailymate-499908, nên rủi
    # ro đó không phải giả định. OS Login vốn đã bỏ qua khoá metadata, cờ này chỉ
    # khép nốt đường vòng nếu sau này ai đó tắt OS Login.
    block-project-ssh-keys = "TRUE"
  }

  # Shielded VM (Trivy AVD-GCP-0041 / 0045 / 0067). Ubuntu 24.04 LTS là image UEFI
  # nên bật được cả ba; secure boot chỉ cho chạy nhân đã ký, vTPM giữ khoá đo đạc,
  # integrity monitoring báo khi tiến trình khởi động lệch chuẩn.
  #
  # ⚠️ Đổi ba cờ này trên máy ĐANG CHẠY thì GCP bắt tắt máy — `allow_stopping_for_update`
  # ở dưới cho phép terraform tự tắt/bật, nghĩa là `terraform apply` sẽ làm gián đoạn
  # dịch vụ khoảng một hai phút. Máy KHÔNG bị tạo lại, dữ liệu trên đĩa còn nguyên.
  shielded_instance_config {
    enable_secure_boot          = true
    enable_vtpm                 = true
    enable_integrity_monitoring = true
  }

  # Đổi machine_type/disk cần tắt máy — cho phép terraform tự tắt thay vì báo lỗi.
  allow_stopping_for_update = true

  depends_on = [google_project_service.enabled]
}
