#!/usr/bin/env bash
# Install GOWA (unofficial WhatsApp API) + webhook handler with RAG/screening on Hermes VPS.
# Run as root: sudo bash scripts/install-hermes-whatsapp-gowa.sh [--domain wa.example.com]
set -euo pipefail

HERMES_USER="${HERMES_USER:-hermes}"
HERMES_HOME="/home/${HERMES_USER}"
WA_DIR="${HERMES_HOME}/whatsapp"
GOWA_DIR="${WA_DIR}/gowa"
REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DOMAIN=""
WEBHOOK_SECRET=""
GOWA_BASIC_USER="${GOWA_BASIC_USER:-admin}"

usage() {
  echo "Usage: sudo bash $0 [--domain wa.example.com] [--webhook-secret HEX]"
  exit 1
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --domain) DOMAIN="$2"; shift 2 ;;
    --webhook-secret) WEBHOOK_SECRET="$2"; shift 2 ;;
    -h|--help) usage ;;
    *) echo "Unknown arg: $1"; usage ;;
  esac
done

if [[ "$(id -u)" -ne 0 ]]; then
  echo "Run as root (sudo)."
  exit 1
fi

if ! id "$HERMES_USER" &>/dev/null; then
  echo "User $HERMES_USER not found. Create Hermes user first."
  exit 1
fi

if [[ -z "$WEBHOOK_SECRET" ]]; then
  WEBHOOK_SECRET="$(openssl rand -hex 32)"
fi

GOWA_BASIC_PASS="$(openssl rand -base64 18 | tr -dc 'a-zA-Z0-9' | head -c 24)"

echo "==> Creating directories under ${WA_DIR}"
install -d -o "$HERMES_USER" -g "$HERMES_USER" "$WA_DIR" "$GOWA_DIR" "${GOWA_DIR}/storages"

echo "==> Installing docker-compose + env"
install -m 0644 -o "$HERMES_USER" -g "$HERMES_USER" \
  "${REPO_ROOT}/templates/hermes/gowa-docker-compose.yml" "${GOWA_DIR}/docker-compose.yml"

cat > "${GOWA_DIR}/.env" <<EOF
# GOWA — generated $(date -Iseconds)
# Docker bridge gateway — resolved at install; override on VPS if needed
DOCKER_HOST_GATEWAY="${DOCKER_HOST_GATEWAY:-host.docker.internal}"
WHATSAPP_WEBHOOK=http://${DOCKER_HOST_GATEWAY}:8092/hub
WHATSAPP_WEBHOOK_SECRET=${WEBHOOK_SECRET}
WHATSAPP_WEBHOOK_EVENTS=message
WHATSAPP_WEBHOOK_IGNORE_JIDS=@g.us
WHATSAPP_BASIC_AUTH=${GOWA_BASIC_USER}:${GOWA_BASIC_PASS}
WHATSAPP_PRESENCE_ON_CONNECT=unavailable
WHATSAPP_AUTO_REJECT_CALL=true
EOF
chown "$HERMES_USER:$HERMES_USER" "${GOWA_DIR}/.env"
chmod 0600 "${GOWA_DIR}/.env"

echo "==> Installing webhook handler"
install -m 0755 -o "$HERMES_USER" -g "$HERMES_USER" \
  "${REPO_ROOT}/scripts/hermes-whatsapp-webhook-handler.py" "${WA_DIR}/hermes-whatsapp-webhook-handler.py"

if [[ ! -f "${WA_DIR}/.env" ]]; then
  install -m 0600 -o "$HERMES_USER" -g "$HERMES_USER" \
    "${REPO_ROOT}/templates/hermes/whatsapp-screening.env.example" "${WA_DIR}/.env"
  # Inject generated secrets
  sed -i "s|^GOWA_WEBHOOK_SECRET=.*|GOWA_WEBHOOK_SECRET=${WEBHOOK_SECRET}|" "${WA_DIR}/.env"
  sed -i "s|^GOWA_BASIC_AUTH=.*|GOWA_BASIC_AUTH=${GOWA_BASIC_USER}:${GOWA_BASIC_PASS}|" "${WA_DIR}/.env"
fi

if [[ ! -f "${WA_DIR}/screening.json" ]]; then
  install -m 0644 -o "$HERMES_USER" -g "$HERMES_USER" \
    "${REPO_ROOT}/templates/hermes/whatsapp-screening.json.example" "${WA_DIR}/screening.json"
fi

echo "==> Installing systemd unit"
install -m 0644 "${REPO_ROOT}/templates/hermes/hermes-whatsapp-webhook.service" \
  /etc/systemd/system/hermes-whatsapp-webhook.service
systemctl daemon-reload
systemctl enable hermes-whatsapp-webhook.service

echo "==> Starting GOWA (Docker)"
cd "${GOWA_DIR}"
sudo -u "$HERMES_USER" docker compose pull
sudo -u "$HERMES_USER" docker compose up -d

systemctl restart hermes-whatsapp-webhook.service || true

# Optional nginx snippet
if [[ -n "$DOMAIN" ]]; then
  NGINX_SNIP="/etc/nginx/sites-available/${DOMAIN}"
  if [[ ! -f "$NGINX_SNIP" ]]; then
    cat > "$NGINX_SNIP" <<NGINX
server {
    listen 80;
    server_name ${DOMAIN};
    location / {
        proxy_pass http://127.0.0.1:3080;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
    }
}
NGINX
    ln -sf "$NGINX_SNIP" "/etc/nginx/sites-enabled/${DOMAIN}"
    nginx -t && systemctl reload nginx
    echo "==> Run: certbot --nginx -d ${DOMAIN}"
  fi
fi

# SOUL patch
SOUL="${HERMES_HOME}/.hermes/SOUL.md"
SOUL_MARKER="## WhatsApp CS workflows"
if [[ -f "$SOUL" ]] && ! grep -qF "$SOUL_MARKER" "$SOUL" 2>/dev/null; then
  echo "" >> "$SOUL"
  cat "${REPO_ROOT}/templates/hermes/SOUL-whatsapp-workflows.md" >> "$SOUL"
  chown "$HERMES_USER:$HERMES_USER" "$SOUL"
fi

CREDS_FILE="/root/.hermes-whatsapp-credentials"
cat > "$CREDS_FILE" <<CREDS
# Hermes WhatsApp — $(date -Iseconds)
# GOWA UI: http://127.0.0.1:3080 (or https://${DOMAIN:-wa.local})
GOWA_BASIC_USER=${GOWA_BASIC_USER}
GOWA_BASIC_PASS=${GOWA_BASIC_PASS}
WHATSAPP_WEBHOOK_SECRET=${WEBHOOK_SECRET}
GOWA_DIR=${GOWA_DIR}
WA_HANDLER_ENV=${WA_DIR}/.env
CREDS
chmod 0600 "$CREDS_FILE"

echo ""
echo "=============================================="
echo "GOWA installed."
echo "  Credentials: ${CREDS_FILE}"
echo "  GOWA local:  http://127.0.0.1:3080"
echo "  Webhook:     http://127.0.0.1:8091/webhook"
echo "  Next: scan QR via GOWA UI, edit ${WA_DIR}/screening.json allowlist"
echo "=============================================="
