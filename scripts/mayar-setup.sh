#!/usr/bin/env bash
# Register Mantra Forge webhook URL with Mayar.id
# Usage: bash scripts/mayar-setup.sh
# Requires: MAYAR_API_KEY, BETTER_AUTH_URL or PUBLIC_SITE_URL in .env

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

if [ -z "${MAYAR_API_KEY:-}" ]; then
  echo "❌ MAYAR_API_KEY is not set. Get one from https://web.mayar.id/api-keys"
  exit 1
fi

SITE="${BETTER_AUTH_URL:-${PUBLIC_SITE_URL:-}}"
if [ -z "$SITE" ]; then
  echo "❌ Set BETTER_AUTH_URL or PUBLIC_SITE_URL (e.g. https://mantraroom.my.id)"
  exit 1
fi

WEBHOOK_URL="${SITE%/}/api/webhooks/mayar"
API_BASE="${MAYAR_API_BASE:-https://api.mayar.id}"

echo "🔗 Registering Mayar webhook: $WEBHOOK_URL"
echo "   API base: $API_BASE"

RESP=$(curl -sf -X POST "${API_BASE}/hl/v1/webhook/register" \
  -H "Authorization: Bearer ${MAYAR_API_KEY}" \
  -H "Content-Type: application/json" \
  -d "{\"urlHook\":\"${WEBHOOK_URL}\"}") || {
  echo "❌ Webhook register failed"
  exit 1
}

echo "✅ Register response: $RESP"

echo ""
echo "🧪 Testing webhook URL..."
curl -sf -X POST "${API_BASE}/hl/v1/webhook/test" \
  -H "Authorization: Bearer ${MAYAR_API_KEY}" \
  -H "Content-Type: application/json" \
  -d "{\"urlHook\":\"${WEBHOOK_URL}\"}" && echo "" || echo "⚠️  Test call failed (check Mayar dashboard)"

echo ""
echo "════════════════════════════════════════════════════════"
echo "Mayar setup checklist"
echo "════════════════════════════════════════════════════════"
echo "1. Create Team (and optional Pro) membership/payment link in Mayar dashboard"
echo "2. Set in .env:"
echo "   MAYAR_API_KEY=..."
echo "   MAYAR_TEAM_PRODUCT_ID=<product-uuid-from-mayar>"
echo "   MAYAR_TEAM_AMOUNT=450000          # IDR"
echo "   # OR static checkout URL (simplest):"
echo "   MAYAR_TEAM_CHECKOUT_URL=https://..."
echo "3. Optional sandbox: MAYAR_SANDBOX=true + api key from web.mayar.club"
echo "4. Restart app: pm2 restart mantra-forge"
echo "5. Upgrade in Settings → Billing → unlock Team"
echo ""
echo "Mayar handles customer emails, receipts & reminders natively."
echo "Docs: https://docs.mayar.id/integration/webhook"
