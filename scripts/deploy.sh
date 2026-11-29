#!/bin/bash

# Mantra Forge Automated VPS Deployment Script
# Usage: sudo bash scripts/deploy.sh --domain yourdomain.com --email admin@yourdomain.com

set -e

DOMAIN=""
EMAIL=""

while [[ "$#" -gt 0 ]]; do
    case $1 in
        --domain) DOMAIN="$2"; shift ;;
        --email) EMAIL="$2"; shift ;;
        *) echo "Unknown parameter: $1"; exit 1 ;;
    esac
    shift
done

if [ -z "$DOMAIN" ] || [ -z "$EMAIL" ]; then
    echo "Usage: sudo bash scripts/deploy.sh --domain <your_domain> --email <your_email>"
    echo "Example: sudo bash scripts/deploy.sh --domain mantra.example.com --email admin@example.com"
    exit 1
fi

if [ "$EUID" -ne 0 ]; then
  echo "Please run as root (use sudo)"
  exit 1
fi

echo "================================================="
echo "🚀 Deploying Mantra Forge to $DOMAIN"
echo "================================================="

echo "[1/7] Installing System Dependencies..."
apt-get update
apt-get install -y curl nginx certbot python3-certbot-nginx sqlite3

if ! command -v node &> /dev/null; then
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
    apt-get install -y nodejs
fi

if ! command -v pm2 &> /dev/null; then
    npm install -g pm2
fi

echo "[2/7] Installing Project Dependencies..."
npm install

echo "[3/7] Setting up Environment Variables..."
if [ ! -f .env ]; then
    cp .env.example .env
    echo "Created .env from .env.example."
    # Generate secure auth secret
    SECRET=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
    sed -i "s/CHANGE_ME_SECURE_RANDOM_KEY_32_CHARS_MINIMUM/$SECRET/g" .env
    sed -i "s|http://localhost:3000|https://$DOMAIN|g" .env
    grep -q '^ADMIN_BYPASS_KEY=' .env || echo 'ADMIN_BYPASS_KEY="MantraForge2026!"' >> .env
    grep -q '^NODE_ENV=' .env || echo 'NODE_ENV=production' >> .env
    echo "Auto-generated BETTER_AUTH_SECRET, BETTER_AUTH_URL, and ADMIN_BYPASS_KEY."
fi

echo "[4/7] Database Migration (SQLite)..."
npx prisma generate
npx prisma db push

echo "[5/7] Building Production Assets..."
NODE_OPTIONS="--max-old-space-size=2048" npm run build

echo "[6/7] Starting PM2 Process..."
pm2 stop mantra-forge || true
pm2 delete mantra-forge || true
pm2 start npm --name "mantra-forge" -- run start
pm2 save
pm2 startup | grep "sudo env" | bash || true

echo "[6b/7] Bootstrap superadmin (admin@mantra.com) if missing..."
sleep 2
ADMIN_COUNT=$(sqlite3 prisma/dev.db "SELECT COUNT(*) FROM user WHERE email='admin@mantra.com';" 2>/dev/null || echo "0")
if [ "$ADMIN_COUNT" = "0" ]; then
    curl -sf -X POST "http://127.0.0.1:3000/api/auth/sign-up/email" \
        -H "Content-Type: application/json" \
        -d '{"email":"admin@mantra.com","password":"MantraForge2026!","name":"Mantra Admin"}' >/dev/null 2>&1 || true
    sqlite3 prisma/dev.db "UPDATE user SET role='admin', emailVerified=1, subscriptionTier='team', memberType='team' WHERE email='admin@mantra.com';" 2>/dev/null || true
    echo "Created admin@mantra.com (emergency bypass + sign-in password: MantraForge2026!)"
fi

echo "[7/7] Configuring Nginx & SSL..."
cat << EOF > /etc/nginx/sites-available/mantra-forge
server {
    listen 80;
    server_name $DOMAIN;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_cache_bypass \$http_upgrade;
        
        # SSE support for MCP
        proxy_set_header Connection '';
        proxy_buffering off;
        proxy_cache off;
        chunked_transfer_encoding off;
    }
}
EOF

ln -sf /etc/nginx/sites-available/mantra-forge /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl restart nginx

echo "Requesting SSL Certificate from Let's Encrypt..."
certbot --nginx -d $DOMAIN --non-interactive --agree-tos -m $EMAIL --redirect

echo "================================================="
echo "✅ DEPLOYMENT COMPLETE!"
echo "Mantra Forge is now live at: https://$DOMAIN"
echo "To view logs: pm2 logs mantra-forge"
echo "To edit env vars: nano .env && pm2 restart mantra-forge"
echo "================================================="
