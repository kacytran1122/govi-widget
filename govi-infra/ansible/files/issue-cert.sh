#!/usr/bin/env bash
# Xin chứng chỉ Let's Encrypt cho một domain và thay cert tự ký bằng cert thật.
# CHỈ chạy được SAU KHI bản ghi A của domain đã trỏ về IP tĩnh của VM.
#
#   sudo /opt/govi/issue-cert.sh api.vietnamaichallenge-govi.team you@email.com
#
# Cách xác thực là HTTP-01: Let's Encrypt gọi http://<domain>/.well-known/acme-challenge/…
# nginx đang phục vụ đường đó từ /var/www/certbot (xem govi.conf.template).
set -euo pipefail

DOMAIN="${1:?thiếu domain}"
# KHÔNG dùng dấu nháy đơn trong thông báo của ${var:?...}: bash coi nó là mở nháy
# và nuốt luôn code phía sau (đã dính một lần với chữ "Let's Encrypt").
EMAIL="${2:?thiếu email — dùng để nhận cảnh báo cert sắp hết hạn}"

log() { echo "[cert] $*"; }

log "kiểm tra DNS…"
RESOLVED="$(getent hosts "$DOMAIN" | awk '{print $1}' | head -1 || true)"
MY_IP="$(curl -fsS -H "Metadata-Flavor: Google" \
  "http://metadata.google.internal/computeMetadata/v1/instance/network-interfaces/0/access-configs/0/external-ip")"

if [[ "$RESOLVED" != "$MY_IP" ]]; then
  echo "DNS của ${DOMAIN} đang trỏ '${RESOLVED:-(không có)}' chứ không phải ${MY_IP}." >&2
  echo "Trỏ bản ghi A về ${MY_IP}, đợi DNS lan rồi chạy lại." >&2
  exit 1
fi

docker run --rm \
  -v /opt/govi/letsencrypt:/etc/letsencrypt \
  -v /opt/govi/certbot:/var/www/certbot \
  certbot/certbot:latest certonly \
  --webroot -w /var/www/certbot \
  -d "$DOMAIN" \
  --email "$EMAIL" \
  --agree-tos --no-eff-email --non-interactive

# nginx đọc cert ở /etc/nginx/certs/<domain>/ (không đọc thẳng thư mục certbot) —
# tách ra như vậy để nginx luôn có cert hợp lệ về mặt cú pháp kể cả trước khi xin được cert.
install -d -m 755 "/opt/govi/certs/${DOMAIN}"
cp -L "/opt/govi/letsencrypt/live/${DOMAIN}/fullchain.pem" "/opt/govi/certs/${DOMAIN}/fullchain.pem"
cp -L "/opt/govi/letsencrypt/live/${DOMAIN}/privkey.pem" "/opt/govi/certs/${DOMAIN}/privkey.pem"
chmod 644 "/opt/govi/certs/${DOMAIN}/fullchain.pem"
chmod 600 "/opt/govi/certs/${DOMAIN}/privkey.pem"

log "nạp lại nginx"
CID="$(docker ps -q -f name=govi_nginx | head -1)"
if [[ -n "$CID" ]]; then
  docker exec "$CID" nginx -s reload
else
  log "chưa thấy container nginx — bỏ qua reload (deploy stack là cert được dùng)"
fi

log "xong: https://${DOMAIN}"
