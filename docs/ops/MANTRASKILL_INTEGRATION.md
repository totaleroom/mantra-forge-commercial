# MantraSkill — WhatsApp + Mayar Integration

Integrates **mantraskill.web.id** (Supabase/Lovable) with shared **GoWA** infrastructure on the Mantra VPS — same pattern as Mantra Forge billing.

## Repos

| Repo | Status | Role |
|------|--------|------|
| `totaleroom/push-love-link` | Private / going live | Production source (Lovable export) |
| `totaleroom/Mantra-Interview` | Public | Same codebase (mirror) |
| `integrations/mantraskill/` (this repo) | Ready to copy | Edge functions + templates |

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  mantraskill.web.id (React + Supabase)                       │
│  • Auth, license_keys, profiles, CV tools                    │
│  • Edge: mayar-webhook, whatsapp-inbound                     │
└───────────────┬─────────────────────────────┬───────────────┘
                │ Mayar.id webhook            │ GoWA inbound (via hub)
                ▼                             ▼
┌───────────────────────────┐   ┌─────────────────────────────┐
│ Supabase Edge Functions    │   │ VPS GoWA Hub :8092           │
│ hgqjpfswpxdxobrfqroq       │   │ tenant: mantraskill          │
└───────────────┬───────────┘   └──────────────┬──────────────┘
                │ sendWhatsApp()                │
                └──────────────┬────────────────┘
                               ▼
                ┌──────────────────────────────┐
                │ Mantra Forge /api/whatsapp/send │
                │ tenantSlug: mantraskill         │
                └──────────────┬─────────────────┘
                               ▼
                ┌──────────────────────────────┐
                │ GoWA :3080 → WhatsApp user    │
                └──────────────────────────────┘
```

## Deploy checklist

### 1. Copy edge functions to push-love-link

```bash
cd push-love-link
cp -r ../mantra-forge/integrations/mantraskill/supabase/functions/* supabase/functions/
cp ../mantra-forge/integrations/mantraskill/supabase/migrations/*.sql supabase/migrations/
supabase db push
supabase secrets set \
  GOWA_WEBHOOK_SECRET="<same as VPS GOWA>" \
  MANTRA_FORGE_API_URL="https://mantraroom.my.id" \
  HERMES_INTERNAL_TOKEN="<from VPS .env>" \
  MAYAR_MANTRASKILL_PRODUCT_ID="<uuid from Mayar dashboard>" \
  MANTRASKILL_SITE_URL="https://mantraskill.web.id"
supabase functions deploy mayar-webhook whatsapp-inbound
```

### 2. Register Mayar webhook

**URL:** `https://hgqjpfswpxdxobrfqroq.supabase.co/functions/v1/mayar-webhook`

Create product in Mayar: **MantraSkill Sprint 7 Hari** — IDR 148.000 / 90 hari.

Set `extraData.source: mantraskill` on invoices when using dynamic API (future).

### 3. VPS — GoWA hub tenant

Add to `/etc/gowa/tenants.json`:

```json
{
  "slug": "mantraskill",
  "name": "MantraSkill",
  "device_id": "",
  "webhook_url": "https://hgqjpfswpxdxobrfqroq.supabase.co/functions/v1/whatsapp-inbound",
  "webhook_secret": "<GOWA_WEBHOOK_SECRET>"
}
```

Or run:

```bash
HERMES_INTERNAL_TOKEN=... GOWA_WEBHOOK_SECRET=... \
  bash integrations/mantraskill/scripts/register-tenant.sh
```

### 4. Mantra Forge tenant record

`POST /api/whatsapp/tenants` (Hermes token) — done by register script.

### 5. Obsidian wiki

Copy FAQ:

```bash
cp integrations/mantraskill/templates/vault-wiki/FAQ.md \
  /home/hermes/vaults/mantra-wiki/WhatsApp/mantraskill/FAQ.md
```

## What each edge function does

### `mayar-webhook`
- Filters MantraSkill product (`MAYAR_MANTRASKILL_PRODUCT_ID` or name match)
- On `payment.received` / `transaction.paid`:
  - Activates license if user already registered (email match)
  - Otherwise reserves license key and sends via WhatsApp
  - Sends payment confirmation WA via Mantra Forge GOWA proxy

### `whatsapp-inbound`
- Verifies GoWA HMAC signature (`GOWA_WEBHOOK_SECRET`)
- CS keyword routing (harga, aktivasi, bantuan, refund)
- Logs to `whatsapp_inbound` table
- Auto-reply via GOWA

## LYNK.id → Mayar migration

Until Mayar is live:
- Checkout stays on LYNK.id (`src/lib/links.ts`)
- Admin manually activates via `/admin` or `activate-user`
- Mayar webhook handles future automated flow

After Mayar:
1. Create payment link / membership product
2. Update checkout URL in frontend
3. Register webhook URL above
4. Test sandbox on `web.mayar.club`

## Environment reference

| Secret | Where | Purpose |
|--------|-------|---------|
| `GOWA_WEBHOOK_SECRET` | Supabase + VPS | Inbound signature verify |
| `MANTRA_FORGE_API_URL` | Supabase | Outbound WA proxy |
| `HERMES_INTERNAL_TOKEN` | Supabase | Auth to `/api/whatsapp/send` |
| `MAYAR_MANTRASKILL_PRODUCT_ID` | Supabase | Filter Mayar events |

## Testing

```bash
# Test outbound (from VPS)
curl -X POST http://127.0.0.1:3000/api/whatsapp/send \
  -H "x-hermes-token: $HERMES_INTERNAL_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"phone":"62812...","message":"Test MantraSkill","tenantSlug":"mantraskill"}'

# Test Mayar webhook (sandbox payload)
curl -X POST https://hgqjpfswpxdxobrfqroq.supabase.co/functions/v1/mayar-webhook \
  -H "Content-Type: application/json" \
  -d '{"event":"payment.received","data":{"productName":"MantraSkill Sprint","customerEmail":"test@example.com","customerMobile":"628123456789","transactionStatus":"paid"}}'
```

## Related docs

- [`HERMES_WHATSAPP_RAG.md`](./HERMES_WHATSAPP_RAG.md) — GoWA multi-tenant platform
- [`MAYAR_BILLING.md`](./MAYAR_BILLING.md) — Mayar pattern (Mantra Forge)
- [`integrations/mantraskill/README.md`](../integrations/mantraskill/README.md)
