# Mayar Payment Gateway — Quick Install (5 commands)

Copy-paste cheat sheet for sandbox or production. Full reference: [MAYAR_BILLING.md](./MAYAR_BILLING.md).

## 1. Get API key

| Environment | Dashboard | API keys |
|-------------|-----------|----------|
| **Sandbox** | https://web.mayar.club | https://web.mayar.club/api-keys |
| **Production** | https://mayar.id | https://web.mayar.id/api-keys |

Use a **Read & Write** key.

## 2. Create product in Mayar

Create a **Membership** or **Payment Link** product (e.g. `Mantra Forge Team`). Copy the **Product ID** (UUID).

## 3. Add to `.env`

```bash
# On VPS: edit /opt/mantra-forge/.env
BILLING_PROVIDER=mayar
MAYAR_API_KEY="your-read-write-jwt-key"
MAYAR_SANDBOX=true                              # false in production
MAYAR_API_BASE=https://api.mayar.club           # auto when MAYAR_SANDBOX=true

MAYAR_TEAM_PRODUCT_ID="uuid-from-mayar-dashboard"
MAYAR_TEAM_AMOUNT=450000                        # IDR

# Optional: static checkout URL from Mayar shop (simplest)
# MAYAR_TEAM_CHECKOUT_URL="https://yourshop.mayar.shop/pl/..."

MAYAR_USE_INVOICE_API=true                      # per-user invoices with userId in metadata
```

## 4. Register webhook

```bash
cd /opt/mantra-forge
bash scripts/mayar-setup.sh
```

Expected output: `✅ Register response` and webhook test OK.

Webhook URL: `https://your-domain.com/api/webhooks/mayar`

## 5. Build & restart

```bash
npm run build
pm2 restart mantra-forge
```

## Verify

```bash
# Billing provider active
curl -s https://your-domain.com/api/billing/status

# Health
curl -s https://your-domain.com/api/health
```

In the app: **Settings → Billing → Unlock Team** → pay on Mayar → tier upgrades via webhook.

## Sandbox test flow

1. Set `MAYAR_SANDBOX=true` and sandbox API key.
2. Open Team checkout from Billing tab.
3. Complete payment in Mayar sandbox.
4. Check logs: `pm2 logs mantra-forge --lines 50`
5. Confirm user `subscriptionTier` = `team` in Admin → Users Directory.

## Troubleshooting

| Symptom | Command / fix |
|---------|----------------|
| Checkout 500 | `grep MAYAR .env` — key + product ID set? |
| Paid, no upgrade | Re-run `bash scripts/mayar-setup.sh`; check `pm2 logs` for webhook |
| Wrong tier | `MAYAR_TEAM_PRODUCT_ID` must match Mayar product UUID |
| Email mismatch | User must pay with same email as Mantra account |
