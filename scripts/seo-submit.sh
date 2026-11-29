#!/usr/bin/env bash
# Submit Mantra Forge sitemap to IndexNow (Bing/Yandex) and print GSC manual steps.
set -euo pipefail

SITE_URL="${PUBLIC_SITE_URL:-https://mantraroom.my.id}"
SITE_URL="${SITE_URL%/}"
SITEMAP="${SITE_URL}/sitemap.xml"
KEY_FILE="${INDEXNOW_KEY_FILE:-}"

if [[ -z "${INDEXNOW_KEY:-}" ]]; then
  if [[ -n "$KEY_FILE" && -f "$KEY_FILE" ]]; then
    INDEXNOW_KEY="$(tr -d '[:space:]' < "$KEY_FILE")"
  else
  INDEXNOW_KEY="$(openssl rand -hex 16)"
  echo "Generated INDEXNOW_KEY=${INDEXNOW_KEY}"
  echo "Add to production .env: INDEXNOW_KEY=${INDEXNOW_KEY}"
  fi
fi

echo "=== Verifying sitemap ==="
curl -fsS "$SITEMAP" | head -5
echo ""

echo "=== Verifying IndexNow key file ==="
KEY_URL="${SITE_URL}/${INDEXNOW_KEY}.txt"
HTTP_CODE="$(curl -s -o /tmp/indexnow-key.txt -w "%{http_code}" "$KEY_URL" || true)"
if [[ "$HTTP_CODE" != "200" ]]; then
  echo "WARN: ${KEY_URL} returned HTTP ${HTTP_CODE}"
  echo "Deploy INDEXNOW_KEY to production and restart mantra-forge, then re-run."
else
  echo "OK: ${KEY_URL}"
  cat /tmp/indexnow-key.txt
  echo ""

  echo "=== IndexNow submit ==="
  HOST="$(echo "$SITE_URL" | sed -E 's#https?://##')"
  PAYLOAD=$(cat <<EOF
{"host":"${HOST}","key":"${INDEXNOW_KEY}","keyLocation":"${KEY_URL}","urlList":["${SITE_URL}/","${SITE_URL}/legal/","${SITE_URL}/llms.txt","${SITE_URL}/ai.txt"]}
EOF
)
  RES="$(curl -s -w "\nHTTP:%{http_code}" -X POST "https://api.indexnow.org/indexnow" \
    -H "Content-Type: application/json; charset=utf-8" \
    -d "$PAYLOAD")"
  echo "$RES"
fi

echo ""
echo "=== Manual steps (Google — ping deprecated) ==="
echo "1. Google Search Console: https://search.google.com/search-console"
echo "   Property: ${SITE_URL}/"
echo "   Sitemaps → Add: ${SITEMAP}"
echo "2. Bing Webmaster Tools: https://www.bing.com/webmasters"
echo "   Sitemaps → Submit: ${SITEMAP}"
echo "3. Optional verification meta (rebuild after setting):"
echo "   VITE_GOOGLE_SITE_VERIFICATION=..."
echo "   VITE_BING_SITE_VERIFICATION=..."
