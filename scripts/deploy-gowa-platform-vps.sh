#!/usr/bin/env bash
# Deploy shared GOWA platform for MULTIPLE SaaS products (not mantraroom-only).
# Run on VPS as root:
#   sudo bash scripts/deploy-gowa-platform-vps.sh --dashboard-domain wa.mantraroom.my.id
set -euo pipefail

DASHBOARD_DOMAIN="wa.mantraroom.my.id"
MANTRA_DIR="${MANTRA_DIR:-/opt/mantra-forge}"
VAULT="${VAULT:-/home/hermes/vaults/mantra-wiki}"
HERMES_USER="${HERMES_USER:-hermes}"
GOWA_PLATFORM_DIR="/opt/gowa-platform"
DEFAULT_TENANT_SLUG="${DEFAULT_WHATSAPP_TENANT:-mantraroom}"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --dashboard-domain) DASHBOARD_DOMAIN="$2"; shift 2 ;;
    --default-tenant) DEFAULT_TENANT_SLUG="$2"; shift 2 ;;
    *) echo "Unknown: $1"; exit 1 ;;
  esac
done

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WEBHOOK_SECRET="$(openssl rand -hex 32)"

echo "==> [1/8] Install shared GOWA (Docker)"
bash "${REPO_ROOT}/scripts/install-hermes-whatsapp-gowa.sh" \
  --domain "$DASHBOARD_DOMAIN" \
  --webhook-secret "$WEBHOOK_SECRET"

CREDS="/root/.hermes-whatsapp-credentials"
# shellcheck disable=SC1090
source <(grep -E '^GOWA_BASIC_USER=|^GOWA_BASIC_PASS=|^WHATSAPP_WEBHOOK_SECRET=' "$CREDS" | sed 's/^/export /')

echo "==> [2/8] Install multi-tenant hub"
install -d -m 0755 "$GOWA_PLATFORM_DIR" /etc/gowa
install -m 0755 "${REPO_ROOT}/scripts/gowa-tenant-hub.py" "${GOWA_PLATFORM_DIR}/gowa-tenant-hub.py"
install -m 0644 "${REPO_ROOT}/templates/gowa/gowa-tenant-hub.service" /etc/systemd/system/gowa-tenant-hub.service

if [[ ! -f /etc/gowa/tenants.json ]]; then
  sed "s|REPLACE_WITH_GOWA_WEBHOOK_SECRET|${WEBHOOK_SECRET}|g" \
    "${REPO_ROOT}/templates/gowa/tenants.json.example" > /etc/gowa/tenants.json
  sed -i "s|REPLACE_PER_TENANT_OR_SAME_AS_GLOBAL|${WEBHOOK_SECRET}|g" /etc/gowa/tenants.json
fi

cat > /etc/gowa/hub.env <<EOF
GOWA_WEBHOOK_SECRET=${WEBHOOK_SECRET}
GOWA_TENANTS_CONFIG=/etc/gowa/tenants.json
GOWA_HUB_HOST=0.0.0.0
GOWA_HUB_PORT=8092
EOF
chmod 0600 /etc/gowa/hub.env

systemctl daemon-reload
systemctl enable gowa-tenant-hub.service
systemctl restart gowa-tenant-hub.service

echo "==> [3/8] Point GOWA webhook to multi-tenant hub"
GOWA_ENV="/home/${HERMES_USER}/whatsapp/gowa/.env"
sed -i 's|^WHATSAPP_WEBHOOK=.*|WHATSAPP_WEBHOOK=http://host.docker.internal:8092/hub|' "$GOWA_ENV"
cd "/home/${HERMES_USER}/whatsapp/gowa"
sudo -u "$HERMES_USER" docker compose up -d

echo "==> [4/8] Wire Mantra Forge (one tenant among many)"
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
set_env "DEFAULT_WHATSAPP_TENANT" "${DEFAULT_TENANT_SLUG}"
set_env "OBSIDIAN_VAULT_PATH" "${VAULT}"
set_env "WA_SCREENING_CONFIG" "/home/hermes/whatsapp/tenants/${DEFAULT_TENANT_SLUG}-screening.json"

install -d -m 0755 "/home/${HERMES_USER}/whatsapp/tenants"
if [[ ! -f "/home/${HERMES_USER}/whatsapp/tenants/${DEFAULT_TENANT_SLUG}-screening.json" ]]; then
  cp "/home/${HERMES_USER}/whatsapp/screening.json" \
    "/home/${HERMES_USER}/whatsapp/tenants/${DEFAULT_TENANT_SLUG}-screening.json" 2>/dev/null || \
  cp "${REPO_ROOT}/templates/hermes/whatsapp-screening.json.example" \
    "/home/${HERMES_USER}/whatsapp/tenants/${DEFAULT_TENANT_SLUG}-screening.json"
  chown -R "$HERMES_USER:$HERMES_USER" "/home/${HERMES_USER}/whatsapp/tenants"
fi

echo "==> [5/8] Build Mantra Forge + migrate DB"
cd "$MANTRA_DIR"
npx prisma generate
npx prisma db push --accept-data-loss 2>/dev/null || npx prisma db push
NODE_OPTIONS="--max-old-space-size=2048" npm run build
pm2 restart mantra-forge || pm2 start npm --name mantra-forge -- run start
pm2 save

echo "==> [6/8] Seed default tenant in DB"
sleep 2
curl -sf -X POST "http://127.0.0.1:3000/api/whatsapp/tenants" \
  -H "Content-Type: application/json" \
  -H "x-hermes-token: ${HERMES_INTERNAL_TOKEN:-}" \
  -d "{\"slug\":\"${DEFAULT_TENANT_SLUG}\",\"name\":\"Mantra Forge\",\"siteUrl\":\"https://mantraroom.my.id\",\"brandName\":\"Mantra Forge\",\"obsidianVaultPath\":\"${VAULT}\",\"screeningConfigPath\":\"/home/${HERMES_USER}/whatsapp/tenants/${DEFAULT_TENANT_SLUG}-screening.json\",\"webhookSecret\":\"${WEBHOOK_SECRET}\"}" \
  2>/dev/null || echo "(seed tenant skipped — set HERMES_INTERNAL_TOKEN in .env)"

echo "==> [7/8] Nginx dashboard + TLS for ${DASHBOARD_DOMAIN}"
HTPASSWD="/etc/nginx/.htpasswd-gowa"
if [[ ! -f "$HTPASSWD" ]]; then
  apt-get install -y apache2-utils 2>/dev/null || true
  htpasswd -bc "$HTPASSWD" "$GOWA_BASIC_USER" "$GOWA_BASIC_PASS"
fi
NGINX_SNIP="/etc/nginx/sites-available/${DASHBOARD_DOMAIN}"
cat > "$NGINX_SNIP" <<NGINX
server {
    listen 80;
    server_name ${DASHBOARD_DOMAIN};
    location / {
        proxy_pass http://127.0.0.1:3080;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        auth_basic "GOWA Platform";
        auth_basic_user_file ${HTPASSWD};
    }
}
NGINX
ln -sf "$NGINX_SNIP" "/etc/nginx/sites-enabled/${DASHBOARD_DOMAIN}"
nginx -t && systemctl reload nginx
certbot --nginx -d "$DASHBOARD_DOMAIN" --non-interactive --agree-tos -m "admin@mantraroom.my.id" 2>/dev/null || true

echo "==> [8/8] Obsidian wiki per tenant"
WA_WIKI="${VAULT}/WhatsApp/${DEFAULT_TENANT_SLUG}"
install -d -o "$HERMES_USER" -g "$HERMES_USER" "${WA_WIKI}/Schedule"
for f in FAQ.md GOWA-SETUP.md PAYMENT-NOTIFY.md; do
  [[ -f "${REPO_ROOT}/templates/hermes/vault-wiki/WhatsApp/${f}" ]] && \
    install -m 0644 -o "$HERMES_USER" -g "$HERMES_USER" \
      "${REPO_ROOT}/templates/hermes/vault-wiki/WhatsApp/${f}" "${WA_WIKI}/${f}"
done

# Install SSH key if provided
if [[ -n "${CURSOR_SSH_PUBLIC_KEY:-}" ]]; then
  mkdir -p /root/.ssh
  grep -qF "$CURSOR_SSH_PUBLIC_KEY" /root/.ssh/authorized_keys 2>/dev/null || \
    echo "$CURSOR_SSH_PUBLIC_KEY" >> /root/.ssh/authorized_keys
  chmod 600 /root/.ssh/authorized_keys
  echo "SSH key installed for cursor-cloud-agent"
fi

curl -sf "http://127.0.0.1:8092/health" && echo ""
curl -sf "http://127.0.0.1:3000/api/whatsapp/status" && echo ""

cat <<DONE

==============================================
GOWA Platform (multi-SaaS) deployed.
  Dashboard:  https://${DASHBOARD_DOMAIN}/
  Hub:        http://127.0.0.1:8092/hub
  Tenants:    /etc/gowa/tenants.json
  Add SaaS:   POST /api/whatsapp/tenants (Hermes token)
  Credentials: ${CREDS}
==============================================
DONE
