#!/usr/bin/env bash
# Full VPS deploy: GOWA + Mantra Forge SaaS bridge + Obsidian wiki + nginx dashboard.
# Run on VPS as root after pulling repo:
#   sudo bash scripts/deploy-hermes-whatsapp-vps.sh --domain wa.mantraroom.my.id
set -euo pipefail

DOMAIN="${1:-wa.mantraroom.my.id}"
if [[ "${1:-}" == "--domain" ]]; then DOMAIN="${2:?}"; fi

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MANTRA_DIR="${MANTRA_DIR:-/opt/mantra-forge}"
VAULT="${VAULT:-/home/hermes/vaults/mantra-wiki}"
HERMES_USER="${HERMES_USER:-hermes}"
WEBHOOK_SECRET="$(openssl rand -hex 32)"

echo "==> [1/7] Install GOWA stack"
bash "${REPO_ROOT}/scripts/install-hermes-whatsapp-gowa.sh" \
  --domain "$DOMAIN" \
  --webhook-secret "$WEBHOOK_SECRET"

CREDS="/root/.hermes-whatsapp-credentials"
# shellcheck disable=SC1090
source <(grep -E '^GOWA_BASIC_USER=|^GOWA_BASIC_PASS=|^WHATSAPP_WEBHOOK_SECRET=' "$CREDS" | sed 's/^/export /')

echo "==> [2/7] Point GOWA webhook to Mantra Forge SaaS"
GOWA_ENV="/home/${HERMES_USER}/whatsapp/gowa/.env"
sed -i 's|^WHATSAPP_WEBHOOK=.*|WHATSAPP_WEBHOOK=http://127.0.0.1:3000/api/whatsapp/webhook/inbound|' "$GOWA_ENV"
cd "/home/${HERMES_USER}/whatsapp/gowa"
sudo -u "$HERMES_USER" docker compose up -d

echo "==> [3/7] Wire Mantra Forge .env"
MANTRA_ENV="${MANTRA_DIR}/.env"
touch "$MANTRA_ENV"
set_env() {
  local key="$1" val="$2"
  if grep -q "^${key}=" "$MANTRA_ENV" 2>/dev/null; then
    sed -i "s|^${key}=.*|${key}=${val}|" "$MANTRA_ENV"
  else
    echo "${key}=${val}" >> "$MANTRA_ENV"
  fi
}
set_env "GOWA_BASE_URL" "http://127.0.0.1:3080"
set_env "GOWA_BASIC_AUTH" "${GOWA_BASIC_USER}:${GOWA_BASIC_PASS}"
set_env "GOWA_WEBHOOK_SECRET" "${WEBHOOK_SECRET}"
set_env "OBSIDIAN_VAULT_PATH" "${VAULT}"
set_env "WA_SCREENING_CONFIG" "/home/${HERMES_USER}/whatsapp/screening.json"

echo "==> [4/7] Database migration + build Mantra Forge"
cd "$MANTRA_DIR"
npx prisma generate
npx prisma db push
NODE_OPTIONS="--max-old-space-size=2048" npm run build
pm2 restart mantra-forge || pm2 start npm --name mantra-forge -- run start
pm2 save

echo "==> [5/7] Nginx dashboard (basic auth) for ${DOMAIN}"
HTPASSWD="/etc/nginx/.htpasswd-gowa"
if [[ ! -f "$HTPASSWD" ]]; then
  apt-get install -y apache2-utils 2>/dev/null || true
  htpasswd -bc "$HTPASSWD" "$GOWA_BASIC_USER" "$GOWA_BASIC_PASS"
fi

NGINX_SNIP="/etc/nginx/sites-available/${DOMAIN}"
cat > "$NGINX_SNIP" <<NGINX
server {
    listen 80;
    server_name ${DOMAIN};

    location / {
        proxy_pass http://127.0.0.1:3080;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        auth_basic "GOWA Dashboard";
        auth_basic_user_file ${HTPASSWD};
    }
}
NGINX
ln -sf "$NGINX_SNIP" "/etc/nginx/sites-enabled/${DOMAIN}"
nginx -t && systemctl reload nginx

if command -v certbot &>/dev/null; then
  certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos -m "admin@mantraroom.my.id" || true
fi

echo "==> [6/7] Obsidian wiki + Hermes MCP"
WA_WIKI="${VAULT}/WhatsApp"
install -d -o "$HERMES_USER" -g "$HERMES_USER" "${WA_WIKI}/Schedule"
for f in FAQ.md GOWA-SETUP.md PAYMENT-NOTIFY.md; do
  if [[ -f "${REPO_ROOT}/templates/hermes/vault-wiki/WhatsApp/${f}" ]]; then
    install -m 0644 -o "$HERMES_USER" -g "$HERMES_USER" \
      "${REPO_ROOT}/templates/hermes/vault-wiki/WhatsApp/${f}" "${WA_WIKI}/${f}"
  fi
done

HERMES_CONFIG="/home/${HERMES_USER}/.hermes/config.yaml"
GOWA_MCP_SNIP="${REPO_ROOT}/templates/hermes/config-mcp-gowa.yaml.example"
if [[ -f "$HERMES_CONFIG" ]] && ! grep -q 'gowa:' "$HERMES_CONFIG" 2>/dev/null; then
  AUTH_B64=$(echo -n "${GOWA_BASIC_USER}:${GOWA_BASIC_PASS}" | base64 -w0 2>/dev/null || echo -n "${GOWA_BASIC_USER}:${GOWA_BASIC_PASS}" | base64)
  echo "==> Add GOWA MCP to Hermes config.yaml manually — see ${GOWA_MCP_SNIP}"
  sed "s|REPLACE_WITH_BASE64_ADMIN_PASS|${AUTH_B64}|" "$GOWA_MCP_SNIP" > "/home/${HERMES_USER}/.hermes/gowa-mcp-snippet.yaml"
  chown "$HERMES_USER:$HERMES_USER" "/home/${HERMES_USER}/.hermes/gowa-mcp-snippet.yaml"
fi

echo "==> [7/7] Health checks"
sleep 3
curl -sf "http://127.0.0.1:3080/" >/dev/null && echo "GOWA: OK" || echo "GOWA: starting..."
curl -sf "http://127.0.0.1:3000/api/whatsapp/status" && echo "" || echo "Mantra WhatsApp API: check pm2 logs"

cat <<DONE

==============================================
Deploy selesai.
  Dashboard: https://${DOMAIN}/  (user: ${GOWA_BASIC_USER})
  Credentials: ${CREDS}
  SaaS API:    https://mantraroom.my.id/api/whatsapp/status
  Wiki:        ${VAULT}/WhatsApp/
  Scan QR:     buka dashboard → pair device
==============================================
DONE
