#!/usr/bin/env bash
# Publish a Hermes Pipeline B clone at https://<domain>/clone/<slug>/
# Requires root for nginx. Run: sudo bash publish-hermes-clone.sh <slug> [domain]
set -euo pipefail

SLUG="${1:?Usage: publish-hermes-clone.sh <slug> [domain] [original-url]}"
DOMAIN="${2:-mantraroom.my.id}"
ORIGINAL_URL="${3:-}"
HERMES_USER="${HERMES_USER:-hermes}"
HERMES_HOME="/home/${HERMES_USER}/.hermes"
APP="/home/${HERMES_USER}/projects/site-clones/${SLUG}/vite-run/app"
VERIFY="/home/${HERMES_USER}/projects/site-clones/${SLUG}/vite-run/verification"
QA_WEB="/var/www/clone-qa/${SLUG}"
BASE_PATH="/clone/${SLUG}/"
PREVIEW_PORT="${PREVIEW_PORT:-3230}"
NGINX_SITE="/etc/nginx/sites-enabled/${DOMAIN}"

[[ -d "$APP" ]] || { echo "Missing app at $APP — run pipeline B first"; exit 1; }

echo "[1/5] Patch vite.config.js (base + allowedHosts)"
python3 << PY
from pathlib import Path
p = Path("$APP/vite.config.js")
text = p.read_text()
if 'base:' not in text:
    text = text.replace(
        "export default defineConfig({",
        'export default defineConfig({\\n  base: "$BASE_PATH",'
    )
if "allowedHosts" not in text:
    text = text.replace(
        '  base: "$BASE_PATH",',
        '''  base: "$BASE_PATH",
  server: {
    allowedHosts: ["$DOMAIN", "127.0.0.1", "localhost"],
  },
  preview: {
    allowedHosts: ["$DOMAIN", "127.0.0.1", "localhost"],
  },'''
    )
p.write_text(text)
print("vite.config patched")
PY

echo "[2/5] Rebuild + preview"
su - "$HERMES_USER" -c "cd $APP && npm run build"
fuser -k "${PREVIEW_PORT}/tcp" 2>/dev/null || true
su - "$HERMES_USER" -c "cd $APP && nohup npm run preview -- --host 127.0.0.1 --port $PREVIEW_PORT > /home/${HERMES_USER}/projects/site-clones/${SLUG}/vite-run/preview.log 2>&1 &"
sleep 3

echo "[3/5] QA gallery at /clone/qa/${SLUG}/"
mkdir -p "$QA_WEB"
python3 << PY
import json, html
from pathlib import Path
verify = Path("$VERIFY")
slug = "$SLUG"
domain = "$DOMAIN"
base = "$BASE_PATH"
original = "$ORIGINAL_URL" or f"https://{slug.replace('-', '.')}"
rows = ""
report = {"passed": None, "viewports": []}
if verify.joinpath("report.json").exists():
    report = json.loads(verify.joinpath("report.json").read_text())
    for vp in report.get("viewports", []):
        name = vp["viewport"]["name"]
        v = vp.get("visual", {})
        rows += f"<tr><td>{name}</td><td>{'PASS' if vp.get('passed') else 'FAIL'}</td>"
        rows += f"<td>{v.get('first_viewport_mismatch',0)*100:.2f}%</td>"
        rows += f"<td>{v.get('full_page_mismatch',0)*100:.3f}%</td></tr>"
imgs = sorted(verify.glob("*_local_viewport.png")) if verify.exists() else []
img_html = "".join(
    f'<figure><figcaption>{i.name}</figcaption><img src="/clone/qa/{slug}/{i.name}" alt="{i.name}"/></figure>'
    for i in imgs
)
for i in imgs:
    (Path("$QA_WEB") / i.name).write_bytes(i.read_bytes())
overall = "PASS" if report.get("passed") else "FAIL" if report.get("passed") is False else "N/A"
page = f"""<!doctype html><html><head><meta charset=utf-8><title>{slug} clone QA</title>
<style>body{{font-family:system-ui;max-width:1100px;margin:2rem auto;padding:0 1rem}}
table{{border-collapse:collapse;width:100%}}td,th{{border:1px solid #ccc;padding:.5rem}}
.links a{{margin-right:1rem}}figure img{{max-width:100%;border:1px solid #ddd}}</style></head><body>
<h1>{slug} — visual QA</h1>
<div class=links>
<a href="{original}" target=_blank rel=noopener>Original</a>
<a href={base} target=_blank rel=noopener>Clone: {domain}{base}</a>
</div>
<p>verify-clone: <strong>{overall}</strong></p>
<table><tr><th>Viewport</th><th>Status</th><th>First viewport</th><th>Full page</th></tr>{rows}</table>
<h2>Clone screenshots</h2><div>{img_html or '<p>No verification screenshots yet.</p>'}</div></body></html>"""
Path("$QA_WEB/index.html").write_text(page)
print("QA page:", "$QA_WEB/index.html")
PY

echo "[4/5] nginx snippet"
NGINX_SNIP="/etc/nginx/snippets/clone-${SLUG}.conf"
cat > "$NGINX_SNIP" << NGX
    location ${BASE_PATH} {
        proxy_pass http://127.0.0.1:${PREVIEW_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 120s;
    }

    location /clone/qa/${SLUG}/ {
        alias ${QA_WEB}/;
        index index.html;
        add_header Cache-Control "no-cache";
    }
NGX

if [[ -f "$NGINX_SITE" ]] && ! grep -q "clone-${SLUG}.conf" "$NGINX_SITE"; then
  sed -i "/ssl_certificate_key/a\\    include ${NGINX_SNIP};" "$NGINX_SITE"
fi

echo "[5/5] nginx reload"
nginx -t
systemctl reload nginx

echo ""
echo "PUBLIC_CLONE=https://${DOMAIN}${BASE_PATH}"
echo "PUBLIC_QA=https://${DOMAIN}/clone/qa/${SLUG}/"
