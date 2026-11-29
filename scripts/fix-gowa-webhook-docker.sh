#!/usr/bin/env bash
# Fix GoWA Docker → host webhook hub connectivity (root cause of empty inbox).
set -euo pipefail

HERMES_USER="${HERMES_USER:-hermes}"
GOWA_DIR="/home/${HERMES_USER}/whatsapp/gowa"
HUB_ENV="/etc/gowa/hub.env"

echo "==> Hub listen on all interfaces (docker bridge can reach host)"
if grep -q '^GOWA_HUB_HOST=' "$HUB_ENV" 2>/dev/null; then
  sed -i 's|^GOWA_HUB_HOST=.*|GOWA_HUB_HOST=0.0.0.0|' "$HUB_ENV"
else
  echo 'GOWA_HUB_HOST=0.0.0.0' >> "$HUB_ENV"
fi
systemctl restart gowa-tenant-hub
sleep 1
curl -sf http://127.0.0.1:8092/health && echo ""

echo "==> GoWA docker: webhook via docker bridge gateway"
GOWA_ENV="/home/${HERMES_USER}/whatsapp/gowa/.env"
GW="$(docker network inspect gowa_default -f '{{range .IPAM.Config}}{{.Gateway}}{{end}}' 2>/dev/null || echo '172.16.0.1')"
iptables -C INPUT -p tcp -s 172.16.0.0/12 --dport 8092 -j ACCEPT 2>/dev/null || \
  iptables -I INPUT -p tcp -s 172.16.0.0/12 --dport 8092 -j ACCEPT 2>/dev/null || true
sed -i "s|^WHATSAPP_WEBHOOK=.*|WHATSAPP_WEBHOOK=http://${GW}:8092/hub|" "$GOWA_ENV"

cd "$GOWA_DIR"
sudo -u "$HERMES_USER" docker compose up -d
sleep 3

echo "==> Test from inside GoWA container"
docker exec gowa wget -qO- --timeout=5 http://host.docker.internal:8092/health && echo ""

echo "==> Nginx: /dashboard → / (GoWA has no /dashboard route)"
WA_NGINX="/etc/nginx/sites-enabled/wa.mantraroom.my.id"
if [[ -f "$WA_NGINX" ]] && ! grep -q 'location = /dashboard' "$WA_NGINX"; then
  sed -i '/server_name wa.mantraroom.my.id;/,/location \/ {/{
    /location \/ {/i\    location = /dashboard { return 302 /; }
  }' "$WA_NGINX"
  nginx -t && systemctl reload nginx
fi

echo "==> Done. Kirim WA test → cek journalctl -u gowa-tenant-hub -f"
