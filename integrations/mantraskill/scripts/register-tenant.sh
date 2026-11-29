#!/usr/bin/env bash
# Register MantraSkill as WhatsApp tenant on Mantra Forge + VPS GoWA hub.
set -euo pipefail

MANTRA_FORGE_URL="${MANTRA_FORGE_URL:-http://127.0.0.1:3000}"
HERMES_TOKEN="${HERMES_INTERNAL_TOKEN:-}"
SUPABASE_INBOUND_URL="${SUPABASE_INBOUND_URL:-https://hgqjpfswpxdxobrfqroq.supabase.co/functions/v1/whatsapp-inbound}"
GOWA_WEBHOOK_SECRET="${GOWA_WEBHOOK_SECRET:-}"

if [[ -z "$HERMES_TOKEN" ]]; then
  echo "Set HERMES_INTERNAL_TOKEN" >&2
  exit 1
fi

echo "==> Register WhatsApp tenant mantraskill in Mantra Forge"
curl -sf -X POST "${MANTRA_FORGE_URL}/api/whatsapp/tenants" \
  -H "x-hermes-token: ${HERMES_TOKEN}" \
  -H "Content-Type: application/json" \
  -d "{
    \"slug\": \"mantraskill\",
    \"name\": \"MantraSkill\",
    \"siteUrl\": \"https://mantraskill.web.id\",
    \"brandName\": \"MantraSkill\",
    \"webhookForwardUrl\": \"${SUPABASE_INBOUND_URL}\",
    \"webhookSecret\": \"${GOWA_WEBHOOK_SECRET}\",
    \"obsidianVaultPath\": \"/home/hermes/vaults/mantra-wiki\",
    \"screeningConfigPath\": \"/home/hermes/whatsapp/tenants/mantraskill-screening.json\"
  }" | jq .

echo "==> Copy screening config to VPS (if running locally on VPS)"
SCREENING_SRC="$(dirname "$0")/../templates/mantraskill-screening.json"
if [[ -f "$SCREENING_SRC" ]]; then
  sudo mkdir -p /home/hermes/whatsapp/tenants
  sudo cp "$SCREENING_SRC" /home/hermes/whatsapp/tenants/mantraskill-screening.json
  echo "Screening config installed."
fi

echo "==> Merge mantraskill into /etc/gowa/tenants.json manually or via deploy-gowa-platform-vps.sh"
echo "Done. Register Mayar webhook: \${SUPABASE_URL}/functions/v1/mayar-webhook"
