#!/usr/bin/env bash
# Đẩy lại cấu hình VM (nginx.conf, stack.yml, deploy.sh…) sau khi sửa file trong repo.
#
# startup.sh chỉ chạy lúc VM khởi động, nên `terraform apply` mới chỉ cập nhật
# metadata chứ chưa đụng vào /opt/govi. Script này rải lại ngay, không cần reboot.
#
#   ./scripts/sync-vm-config.sh
set -euo pipefail

cd "$(dirname "$0")/../terraform"

PROJECT=$(terraform output -raw project_id)
ZONE=$(terraform output -raw vm_zone)
VM=$(terraform output -raw vm_name)

echo "→ cập nhật metadata (terraform apply)"
terraform apply -auto-approve -target=google_compute_instance.govi

echo "→ chạy lại startup script trên ${VM}"
gcloud compute ssh "$VM" \
  --project "$PROJECT" --zone "$ZONE" --tunnel-through-iap --quiet \
  --command "sudo google_metadata_script_runner startup"

echo "xong."
