#!/usr/bin/env bash
# Gia hạn mọi chứng chỉ đã xin và chép lại sang chỗ nginx đọc.
# startup.sh cài script này vào cron chạy hằng ngày; certbot tự bỏ qua cert còn hạn dài.
set -euo pipefail

docker run --rm \
  -v /opt/govi/letsencrypt:/etc/letsencrypt \
  -v /opt/govi/certbot:/var/www/certbot \
  certbot/certbot:latest renew --webroot -w /var/www/certbot --quiet

changed=0
for live in /opt/govi/letsencrypt/live/*/; do
  [[ -f "${live}fullchain.pem" ]] || continue
  domain="$(basename "$live")"
  dest="/opt/govi/certs/${domain}"
  install -d -m 755 "$dest"

  if ! cmp -s "${live}fullchain.pem" "${dest}/fullchain.pem"; then
    cp -L "${live}fullchain.pem" "${dest}/fullchain.pem"
    cp -L "${live}privkey.pem" "${dest}/privkey.pem"
    chmod 644 "${dest}/fullchain.pem"
    chmod 600 "${dest}/privkey.pem"
    changed=1
  fi
done

if [[ "$changed" == "1" ]]; then
  CID="$(docker ps -q -f name=govi_nginx | head -1)"
  [[ -n "$CID" ]] && docker exec "$CID" nginx -s reload
  echo "[renew] đã gia hạn và nạp lại nginx"
fi
