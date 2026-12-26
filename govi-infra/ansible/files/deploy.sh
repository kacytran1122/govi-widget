#!/usr/bin/env bash
# Deploy một service lên swarm. Chạy TRÊN VM (GitHub Actions gọi qua SSH/IAP).
#
#   /opt/govi/deploy.sh backend  asia-southeast1-docker.pkg.dev/<proj>/govi/backend:<sha>
#   /opt/govi/deploy.sh portal   asia-southeast1-docker.pkg.dev/<proj>/govi/portal:<sha>
#   /opt/govi/deploy.sh keycloak                       # không có image: ghim sẵn trong stack file
#   /opt/govi/deploy.sh signoz                         # nt — manifest do foundryctl sinh
#
# Không dùng gcloud (VM không cài) — mọi thứ đi qua metadata server + REST API.
set -euo pipefail

SERVICE="${1:?thiếu tên service: backend | portal | keycloak | signoz}"
# keycloak không nhận image (bản Keycloak ghim trong stack-keycloak.yml, không do
# CI đóng gói) nên tham số 2 chỉ bắt buộc với hai service kia — kiểm trong từng nhánh.
IMAGE="${2:-}"

cd /opt/govi
# shellcheck disable=SC1091
source /opt/govi/env

log() { echo "[deploy] $*"; }

# ── Lấy access token của service account gắn với VM ──────────────────────────
token() {
  curl -fsS -H "Metadata-Flavor: Google" \
    "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token" |
    python3 -c "import json,sys; print(json.load(sys.stdin)['access_token'])"
}

ACCESS_TOKEN="$(token)"

# ── Đăng nhập Artifact Registry ──────────────────────────────────────────────
# Token sống ~1 tiếng; đăng nhập lại mỗi lần deploy nên không cần lưu credential.
echo "$ACCESS_TOKEN" |
  docker login -u oauth2accesstoken --password-stdin "https://${REGION}-docker.pkg.dev" >/dev/null
log "đã đăng nhập ${REGION}-docker.pkg.dev"

# ── Kéo file .env từ Secret Manager ──────────────────────────────────────────
fetch_secret() {
  # owner = uid chạy trong container. File .env được bind-mount thẳng từ host nên
  # quyền của host là quyền container thấy: image nào chạy user thường (portal chạy
  # uid 1001) mà file là 0600 của root thì nó KHÔNG đọc được, và Next.js im lặng
  # coi như không có biến môi trường → 500 ở tận runtime, rất khó lần ra.
  local name="$1" dest="$2" owner="${3:-0}"
  local url="https://secretmanager.googleapis.com/v1/projects/${PROJECT_ID}/secrets/${name}/versions/latest:access"

  if ! curl -fsS -H "Authorization: Bearer ${ACCESS_TOKEN}" "$url" |
    python3 -c "import base64,json,sys; sys.stdout.write(base64.b64decode(json.load(sys.stdin)['payload']['data']).decode())" \
      >"${dest}.tmp"; then
    rm -f "${dest}.tmp"
    log "CẢNH BÁO: chưa nạp secret '${name}' — giữ nguyên ${dest} hiện có"
    touch "$dest"
    return
  fi

  # Ghi ĐÈ NỘI DUNG chứ không `mv` đè: bind-mount một FILE là bind theo inode, mà
  # `mv` tạo inode mới — container đang chạy sẽ ôm mãi file cũ và chỉ thấy nội dung
  # mới sau khi bị tạo lại. Ghi đè giữ nguyên inode nên mọi container thấy ngay.
  cat "${dest}.tmp" >"$dest"
  rm -f "${dest}.tmp"
  chown "${owner}:${owner}" "$dest"
  chmod 600 "$dest"
  log "đã nạp secret '${name}' → ${dest} (chủ sở hữu uid ${owner})"
}

case "$SERVICE" in
backend)
  : "${IMAGE:?thiếu image}"
  # uid 10001 = người dùng `govi` trong image backend (xem govi-backend/Dockerfile).
  # Từ khi image bỏ chạy root, file 0600 của root là backend KHÔNG đọc nổi .env.
  fetch_secret govi-backend-env /opt/govi/backend.env 10001
  # nginx nằm trong stack này, nên CHÍNH nhánh này phải mang đủ cả BỐN domain sang
  # cho envsubst. Thiếu AUTH_DOMAIN/OBS_DOMAIN thì vhost tương ứng có server_name rỗng.
  export BACKEND_IMAGE="$IMAGE" API_DOMAIN PORTAL_DOMAIN AUTH_DOMAIN OBS_DOMAIN
  docker stack deploy \
    --detach=false \
    --with-registry-auth \
    --resolve-image always \
    -c /opt/govi/stack.yml govi
  ;;
portal)
  : "${IMAGE:?thiếu image}"
  # 1001 = uid của user `nextjs` khai trong Dockerfile của govi-portal.
  fetch_secret govi-portal-env /opt/govi/portal.env 1001
  export PORTAL_IMAGE="$IMAGE"
  docker stack deploy \
    --detach=false \
    --with-registry-auth \
    --resolve-image always \
    -c /opt/govi/stack-portal.yml portal
  ;;
keycloak)
  # Keycloak KHÔNG đọc file .env — nó chỉ nhận biến môi trường thật, mà
  # `docker stack deploy` lại lờ đi `env_file:`. Nên nạp secret ra file rồi
  # source + export để swarm nội suy ${...} trong stack-keycloak.yml.
  fetch_secret govi-keycloak-env /opt/govi/keycloak.env
  set -a
  # shellcheck disable=SC1091
  source /opt/govi/keycloak.env
  set +a

  : "${KC_DB_PASSWORD:?thiếu KC_DB_PASSWORD trong secret govi-keycloak-env}"
  : "${KC_BOOTSTRAP_ADMIN_USERNAME:?thiếu KC_BOOTSTRAP_ADMIN_USERNAME trong secret govi-keycloak-env}"
  : "${KC_BOOTSTRAP_ADMIN_PASSWORD:?thiếu KC_BOOTSTRAP_ADMIN_PASSWORD trong secret govi-keycloak-env}"

  export AUTH_DOMAIN
  docker stack deploy \
    --detach=false \
    --with-registry-auth \
    --resolve-image always \
    -c /opt/govi/stack-keycloak.yml keycloak
  ;;
signoz)
  # Giống Keycloak: không nhận image (phiên bản ghim trong signoz/casting.yaml,
  # không do CI đóng gói) và cũng cần biến môi trường THẬT để swarm nội suy
  # ${SIGNOZ_ROOT_PASSWORD} — mật khẩu quản trị SigNoz, tuyệt đối không nằm trong repo.
  fetch_secret govi-signoz-env /opt/govi/signoz.env
  set -a
  # shellcheck disable=SC1091
  source /opt/govi/signoz.env
  set +a

  : "${SIGNOZ_ROOT_PASSWORD:?thiếu SIGNOZ_ROOT_PASSWORD trong secret govi-signoz-env}"

  # PHẢI cd vào đúng thư mục manifest: compose.yaml khai `configs:` bằng đường dẫn
  # TƯƠNG ĐỐI (ingester/ingester.yaml…), docker phân giải chúng theo thư mục làm
  # việc hiện tại chứ không theo vị trí file -c. Chạy từ /opt/govi là không thấy file.
  cd /opt/govi/signoz
  docker stack deploy \
    --detach=false \
    --with-registry-auth \
    --resolve-image always \
    -c compose.yaml signoz
  cd /opt/govi
  ;;
*)
  echo "service không hợp lệ: $SERVICE (chỉ nhận backend | portal | keycloak | signoz)" >&2
  exit 2
  ;;
esac

log "hoàn tất: ${SERVICE}${IMAGE:+ → ${IMAGE}}"
docker service ls
