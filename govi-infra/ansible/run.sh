#!/usr/bin/env bash
# Chạy playbook lên VM Govi.
#
#   ./ansible/run.sh                 # dựng/cập nhật toàn bộ
#   ./ansible/run.sh --check         # chạy thử, không đổi gì
#
# Mọi biến lấy thẳng từ `terraform output` — không chép tay, không lệch với hạ tầng.
# Kết nối đi qua IAP tunnel vì port 22 không mở ra Internet (xem network.tf).
set -euo pipefail

cd "$(dirname "$0")"
TF=../terraform

need() { command -v "$1" >/dev/null || { echo "thiếu $1" >&2; exit 1; }; }
need terraform
need gcloud
need ansible-playbook

PROJECT=$(terraform -chdir=$TF output -raw project_id)
ZONE=$(terraform -chdir=$TF output -raw vm_zone)
VM=$(terraform -chdir=$TF output -raw vm_name)
REGION=$(terraform -chdir=$TF output -raw gh_var_GCP_REGION)
API_DOMAIN=$(terraform -chdir=$TF output -raw gh_var_API_DOMAIN)
PORTAL_DOMAIN=$(terraform -chdir=$TF output -raw gh_var_PORTAL_DOMAIN)
AUTH_DOMAIN=$(terraform -chdir=$TF output -raw gh_var_AUTH_DOMAIN)
OBS_DOMAIN=$(terraform -chdir=$TF output -raw gh_var_OBS_DOMAIN)

# Lần đầu: sinh khoá SSH và đăng ký với OS Login. Từ lần sau là no-op.
echo "→ bắt tay SSH với ${VM} (qua IAP)…"
gcloud compute ssh "$VM" --project "$PROJECT" --zone "$ZONE" \
  --tunnel-through-iap --quiet --command "true"

# OS Login đặt tên user theo email (vd sydexamentor_gmail_com), không phải tên máy.
SSH_USER=$(gcloud compute os-login describe-profile \
  --format="value(posixAccounts[0].username)")

cat >inventory.ini <<EOF
# Sinh bởi run.sh — không sửa tay, không commit.
[govi]
${VM} ansible_host=${VM}

[govi:vars]
ansible_user=${SSH_USER}
ansible_ssh_private_key_file=${HOME}/.ssh/google_compute_engine
ansible_python_interpreter=/usr/bin/python3
ansible_ssh_common_args=-o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o ProxyCommand="gcloud compute start-iap-tunnel ${VM} 22 --listen-on-stdin --project=${PROJECT} --zone=${ZONE} --verbosity=warning"
EOF

echo "→ chạy playbook…"
exec ansible-playbook -i inventory.ini site.yml \
  --extra-vars "project_id=${PROJECT} region=${REGION} repo=govi api_domain=${API_DOMAIN} portal_domain=${PORTAL_DOMAIN} auth_domain=${AUTH_DOMAIN} obs_domain=${OBS_DOMAIN}" \
  "$@"
