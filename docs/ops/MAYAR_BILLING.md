# Mayar.id Billing Setup

Mantra Forge supports **Mayar.id** as the primary payment gateway for Indonesian customers (QRIS, bank transfer, e-wallets). Mayar acts as Merchant of Record and handles:

- Payment checkout pages
- Invoice & receipt emails
- Payment reminders (`payment.reminder` webhook)
- Membership lifecycle emails

Polar.sh remains available as a fallback when `MAYAR_API_KEY` is not set.

## Quick start (5 minutes)

### 1. Create a Mayar account

- **Production:** https://mayar.id → API keys at https://web.mayar.id/api-keys  
- **Sandbox:** https://web.mayar.club → test keys at https://web.mayar.club/api-keys  

Use **Read & Write** API key.

### 2. Create products in Mayar

Create a **Membership (SaaS)** or **Payment Link** product for:

| Mantra tier | Suggested product name |
|-------------|------------------------|
| Team ($29/mo equivalent) | `Mantra Forge Team` |
| Pro ($9/mo equivalent) | `Mantra Forge Pro` |

Copy each product's **Product ID** from the Mayar dashboard.

### 3. Configure `.env`

```bash
# Prefer Mayar when key is set (or force with BILLING_PROVIDER=mayar)
MAYAR_API_KEY="your-read-write-api-key"
MAYAR_SANDBOX=false                    # true for web.mayar.club sandbox
# MAYAR_API_BASE="https://api.mayar.club"  # auto when MAYAR_SANDBOX=true

# Tier mapping (webhook uses productId to upgrade user)
MAYAR_TEAM_PRODUCT_ID="uuid-from-mayar"
MAYAR_PRO_PRODUCT_ID="uuid-from-mayar"

# Invoice amounts in IDR (when using dynamic invoice API)
MAYAR_TEAM_AMOUNT=450000
MAYAR_PRO_AMOUNT=150000

# Simplest checkout: paste payment link from Mayar dashboard (no invoice API)
# MAYAR_TEAM_CHECKOUT_URL="https://..."
# MAYAR_PRO_CHECKOUT_URL="https://..."

# Set MAYAR_USE_INVOICE_API=true to always create per-user invoices (includes userId in extraData)
```

### 4. Register webhook

```bash
bash scripts/mayar-setup.sh
```

Webhook URL: `https://your-domain.com/api/webhooks/mayar`

**Security:** Mayar does not send a native HMAC signature. Mantra Forge requires `MAYAR_WEBHOOK_SECRET` and accepts it via:
- Header `X-Mayar-Secret: <secret>`
- Or `Authorization: Bearer <secret>`

Optional: set `MAYAR_MERCHANT_ID` to reject payloads whose `data.merchantId` does not match.

If you use Mayar's dashboard-only webhook registration (no custom headers), put a reverse-proxy or Cloudflare Worker in front that injects `X-Mayar-Secret`.

Events handled:

| Event | Action |
|-------|--------|
| `payment.received` | Upgrade user to Team/Pro |
| `membership.newMemberRegistered` | Upgrade tier |
| `membership.memberExpired` | Downgrade to free |
| `membership.memberUnsubscribed` | Downgrade to free |

### 5. Restart & test

```bash
npm run build
pm2 restart mantra-forge
```

In the app: **Settings → Billing → Unlock Team** → complete payment on Mayar → tier upgrades automatically.

## How checkout works

```
User clicks Upgrade
    → POST /api/checkouts/create { tier: "team" }
    → Mayar invoice API (or static payment link)
    → Redirect to Mayar checkout (Mayar sends emails)
    → payment.received webhook
    → POST /api/webhooks/mayar
    → User + workspace tier = team
```

## API reference

- Docs index: https://docs.mayar.id/llms.txt  
- Webhooks: https://docs.mayar.id/integration/webhook  
- Create invoice: https://docs.mayar.id/api-reference-v2/invoice/create  
- Mayar CLI: https://github.com/mayarid/mayar-cli  

## Polar fallback

To keep using Polar instead:

```bash
BILLING_PROVIDER=polar
POLAR_ACCESS_TOKEN=...
POLAR_TEAM_PRODUCT_ID=...
```

## Troubleshooting

| Issue | Fix |
|-------|-----|
| Checkout 500 | Verify `MAYAR_API_KEY` and product IDs |
| Paid but tier not upgraded | Check webhook URL in Mayar dashboard; `pm2 logs mantra-forge` |
| Wrong tier | Set `MAYAR_TEAM_PRODUCT_ID` to match Mayar product UUID |
| Email mismatch | User must pay with the same email as their Mantra account |
