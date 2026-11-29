#!/usr/bin/env bash
# Deploy Mantra AI Dashboard to VPS (run on VPS as root)
set -euo pipefail

APP_DIR="/home/hermes/projects/mantra-ai-dashboard"
DOMAIN="ai.mantraroom.my.id"
SERVICE="mantra-ai-dashboard"

cd "$APP_DIR"

echo "==> Extracting release..."
sudo -u hermes tar xzf /tmp/mantra-ai-dashboard.tgz
# Remove legacy route group that conflicts with app/page.tsx at /
rm -rf "$APP_DIR/src/app/(dashboard)"

echo "==> Installing dependencies..."
sudo -u hermes npm install --legacy-peer-deps --no-audit --no-fund

run_as_hermes() {
  sudo -u hermes bash -lc "cd $APP_DIR && export \$(grep -v '^#' .env.local | xargs) && $*"
}

echo "==> Prisma generate + db push..."
run_as_hermes "npx prisma generate && npx prisma db push --accept-data-loss"

echo "==> Updating env URLs..."
ENV_FILE="$APP_DIR/.env.local"
touch "$ENV_FILE"
chown hermes:hermes "$ENV_FILE"
grep -q '^NEXTAUTH_URL=' "$ENV_FILE" && \
  sed -i "s|^NEXTAUTH_URL=.*|NEXTAUTH_URL=https://${DOMAIN}|" "$ENV_FILE" || \
  echo "NEXTAUTH_URL=https://${DOMAIN}" >> "$ENV_FILE"
grep -q '^NEXT_PUBLIC_APP_URL=' "$ENV_FILE" && \
  sed -i "s|^NEXT_PUBLIC_APP_URL=.*|NEXT_PUBLIC_APP_URL=https://${DOMAIN}|" "$ENV_FILE" || \
  echo "NEXT_PUBLIC_APP_URL=https://${DOMAIN}" >> "$ENV_FILE"

echo "==> Production build..."
sudo -u hermes rm -rf "$APP_DIR/.next"
run_as_hermes "NODE_OPTIONS=--max-old-space-size=2048 npm run build"

echo "==> Restarting service..."
systemctl restart "$SERVICE"
sleep 3
systemctl is-active --quiet "$SERVICE" && echo "Service OK" || (journalctl -u "$SERVICE" -n 20 --no-pager; exit 1)

echo "==> Local health check..."
curl -sf -o /dev/null -w "HTTP %{http_code}\n" "http://127.0.0.1:3002/login"

echo "==> SSL (certbot)..."
if ! certbot certificates 2>/dev/null | grep -q "$DOMAIN"; then
  certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos --register-unsafely-without-email || true
fi
nginx -t && systemctl reload nginx

echo "==> Done: https://${DOMAIN}/login"
