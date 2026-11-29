#!/usr/bin/env bash
# Deploy a pre-built Mantra Forge tarball to the production VPS.
# Usage: bash scripts/deploy-vps-artifact.sh [ssh_key_path] [tarball_path]
set -euo pipefail

KEY="${1:-${HOME}/.ssh/cursor_vps_deploy}"
HOST="${VPS_HOST:-root@43.157.223.29}"
REMOTE="${VPS_REMOTE_DIR:-/opt/mantra-forge}"
TAR="${2:-/opt/cursor/artifacts/mantra-forge-deploy-hardening.tar.gz}"

if [[ ! -f "$KEY" ]]; then
  echo "SSH key not found: $KEY"
  echo "Place cursor_vps_deploy at ~/.ssh/ or pass the key path as arg1."
  exit 1
fi

if [[ ! -f "$TAR" ]]; then
  echo "Build artifact not found: $TAR"
  echo "Run: npm run build && tar (see deploy docs)"
  exit 1
fi

ssh -i "$KEY" -o StrictHostKeyChecking=accept-new "$HOST" \
  "cd $REMOTE && cp -a .env /tmp/mf.env.bak && cp -a prisma/dev.db /tmp/mf.db.bak 2>/dev/null || true"

scp -i "$KEY" "$TAR" "$HOST:/tmp/mantra-forge-deploy.tar.gz"

ssh -i "$KEY" "$HOST" bash -s <<REMOTE
set -euo pipefail
cd $REMOTE
tar -xzf /tmp/mantra-forge-deploy.tar.gz
cp /tmp/mf.env.bak .env
cp /tmp/mf.db.bak prisma/dev.db 2>/dev/null || true
npm install --legacy-peer-deps --no-audit --no-fund
npx prisma@5.22.0 generate
npx prisma@5.22.0 db push
pm2 restart mantra-forge
sleep 6
curl -fsS http://127.0.0.1:3000/api/health
REMOTE

echo "Deploy complete. Public: https://mantraroom.my.id/api/health"
