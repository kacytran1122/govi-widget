resource "google_compute_network" "govi" {
  project = local.project

  name                    = "govi-net"
  auto_create_subnetworks = false

  depends_on = [google_project_service.enabled]
}

resource "google_compute_subnetwork" "govi" {
  project = local.project

  name          = "govi-subnet"
  ip_cidr_range = "10.10.0.0/24"
  region        = var.region
  network       = google_compute_network.govi.id
}

# IP tĩnh — ĐÂY là địa chỉ đem đi trỏ DNS. Nó tách rời vòng đời VM:
# xoá/tạo lại VM thì IP vẫn giữ nguyên, không phải sửa DNS.
resource "google_compute_address" "govi" {
  project = local.project

  name         = "govi-static-ip"
  region       = var.region
  address_type = "EXTERNAL"

  depends_on = [google_project_service.enabled]
}

resource "google_compute_firewall" "web" {
  project = local.project

  name    = "govi-allow-web"
  network = google_compute_network.govi.name

  allow {
    protocol = "tcp"
    ports    = ["80", "443"]
  }

  source_ranges = ["0.0.0.0/0"]
  target_tags   = ["govi-web"]
}

# SSH CHỈ qua IAP tunnel — 35.235.240.0/20 là dải của Google, không phải Internet mở.
# Nghĩa là port 22 không hề lộ ra ngoài; vào máy phải qua IAM.
resource "google_compute_firewall" "ssh_iap" {
  project = local.project

  name    = "govi-allow-ssh-iap"
  network = google_compute_network.govi.name

  allow {
    protocol = "tcp"
    ports    = ["22"]
  }

  source_ranges = ["35.235.240.0/20"]
  target_tags   = ["govi-web"]
}
