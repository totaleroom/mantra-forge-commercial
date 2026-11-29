#!/usr/bin/env bash
# Publish Pipeline B clone on a dedicated subdomain (not mantraroom.my.id root).
# Usage: sudo bash publish-hermes-clone-subdomain.sh <slug> <subdomain> <original-url> [port]
# Example: sudo bash publish-hermes-clone-subdomain.sh halodesignstd-com halo.mantraroom.my.id https://halodesignstd.com/ 3231
set -euo pipefail

SLUG="${1:?Usage: publish-hermes-clone-subdomain.sh <slug> <subdomain> <original-url> [port]}"
SUBDOMAIN="${2:?missing subdomain e.g. halo.mantraroom.my.id}"
ORIGINAL_URL="${3:?missing original URL}"
PREVIEW_PORT="${4:-3231}"
HERMES_USER="${HERMES_USER:-hermes}"
APP="/home/${HERMES_USER}/projects/site-clones/${SLUG}/vite-run/app"
VERIFY="/home/${HERMES_USER}/projects/site-clones/${SLUG}/vite-run/verification"
QA_WEB="/var/www/clone-qa/${SLUG}"
NGINX_SITE="/etc/nginx/sites-enabled/${SUBDOMAIN}"
ACME_ROOT="/var/www/acme"
CERTBOT_EMAIL="${CERTBOT_EMAIL:-admin@mantra.com}"

[[ -d "$APP" ]] || { echo "Missing app at $APP — run pipeline B first"; exit 1; }

echo "[1/6] Patch vite.config.js (base / + allowedHosts for subdomain)"
python3 << PY
from pathlib import Path
import re
p = Path("$APP/vite.config.js")
text = p.read_text()
sub = "$SUBDOMAIN"
if re.search(r"base\s*:", text):
    text = re.sub(r'base\s*:\s*["\'][^"\']*["\']', 'base: "/"', text)
else:
    text = text.replace(
        "export default defineConfig({",
        'export default defineConfig({\\n  base: "/",'
    )
hosts_block = f'''  server: {{
    allowedHosts: ["{sub}", "127.0.0.1", "localhost"],
  }},
  preview: {{
    allowedHosts: ["{sub}", "127.0.0.1", "localhost"],
  }},'''
if "allowedHosts" not in text:
    text = text.replace('  base: "/",', '  base: "/",\\n' + hosts_block)
p.write_text(text)
print("vite.config patched for", sub)
PY

echo "[2/6] Build + preview on :${PREVIEW_PORT}"
su - "$HERMES_USER" -c "cd $APP && npm run build"
fuser -k "${PREVIEW_PORT}/tcp" 2>/dev/null || true
su - "$HERMES_USER" -c "cd $APP && nohup npm run preview -- --host 127.0.0.1 --port $PREVIEW_PORT > /home/${HERMES_USER}/projects/site-clones/${SLUG}/vite-run/preview.log 2>&1 &"
sleep 3
curl -sfI "http://127.0.0.1:${PREVIEW_PORT}/" | head -2

echo "[3/6] QA page at https://${SUBDOMAIN}/qa/"
mkdir -p "$QA_WEB"
python3 << PY
import json
from pathlib import Path
verify = Path("$VERIFY")
slug, sub, orig = "$SLUG", "$SUBDOMAIN", "$ORIGINAL_URL"
rows = ""
report = {"passed": None, "viewports": []}
if verify.joinpath("report.json").exists():
    report = json.loads(verify.joinpath("report.json").read_text())
    for vp in report.get("viewports", []):
        n = vp["viewport"]["name"]
        v = vp.get("visual", {})
        rows += f"<tr><td>{n}</td><td>{'PASS' if vp.get('passed') else 'FAIL'}</td>"
        rows += f"<td>{v.get('first_viewport_mismatch',0)*100:.2f}%</td>"
        rows += f"<td>{v.get('full_page_mismatch',0)*100:.3f}%</td></tr>"
imgs = sorted(verify.glob("*_local_viewport.png")) if verify.exists() else []
for i in imgs:
    (Path("$QA_WEB") / i.name).write_bytes(i.read_bytes())
img_html = "".join(f'<figure><figcaption>{i.name}</figcaption><img src="/qa/{i.name}"/></figure>' for i in imgs)
overall = "PASS" if report.get("passed") else "FAIL" if report.get("passed") is False else "N/A"
page = f"""<!doctype html><html><head><meta charset=utf-8><title>{slug} clone QA</title>
<style>body{{font-family:system-ui;max-width:1100px;margin:2rem auto;padding:0 1rem}}
table{{border-collapse:collapse;width:100%}}td,th{{border:1px solid #ccc;padding:.5rem}}
.links a{{margin-right:1rem}}figure img{{max-width:100%;border:1px solid #ddd}}</style></head><body>
<h1>{slug} — visual QA</h1>
<div class=links>
<a href="{orig}" target=_blank rel=noopener>Original</a>
<a href=https://{sub}/ target=_blank rel=noopener>Clone: {sub}</a>
</div>
<p>verify-clone: <strong>{overall}</strong></p>
<table><tr><th>Viewport</th><th>Status</th><th>First viewport</th><th>Full page</th></tr>{rows}</table>
<h2>Clone screenshots</h2><div>{img_html or '<p>No screenshots.</p>'}</div></body></html>"""
Path("$QA_WEB/index.html").write_text(page)
PY

echo "[4/6] nginx site ${SUBDOMAIN}"
mkdir -p "$ACME_ROOT"
cat > "$NGINX_SITE" << NGX
server {
    listen 80;
    listen [::]:80;
    server_name ${SUBDOMAIN};

    location ^~ /.well-known/acme-challenge/ {
        default_type "text/plain";
        root ${ACME_ROOT};
    }

    location /qa/ {
        alias ${QA_WEB}/;
        index index.html;
        add_header Cache-Control "no-cache";
    }

    location / {
        proxy_pass http://127.0.0.1:${PREVIEW_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 120s;
    }
}
NGX

nginx -t
systemctl reload nginx

echo "[5/6] TLS via certbot (needs DNS A record → this VPS)"
set +e
certbot --nginx -d "${SUBDOMAIN}" --non-interactive --agree-tos -m "${CERTBOT_EMAIL}" --redirect
CERT_EXIT=$?
set -e
if [[ "$CERT_EXIT" -ne 0 ]]; then
  echo "WARN: certbot failed — add DNS: ${SUBDOMAIN} A $(curl -sf ifconfig.me || echo VPS_PUBLIC_IP)"
  echo "      Then re-run: certbot --nginx -d ${SUBDOMAIN}"
fi

echo "[6/6] PM2 persist (optional preview)"
su - "$HERMES_USER" -c "pm2 delete clone-${SLUG} 2>/dev/null || true"
su - "$HERMES_USER" -c "pm2 start npm --name clone-${SLUG} --cwd $APP -- run preview -- --host 127.0.0.1 --port $PREVIEW_PORT" 2>/dev/null || true
su - "$HERMES_USER" -c "pm2 save" 2>/dev/null || true

echo ""
echo "PUBLIC_CLONE=https://${SUBDOMAIN}/"
echo "PUBLIC_QA=https://${SUBDOMAIN}/qa/"
echo "ORIGINAL=${ORIGINAL_URL}"
