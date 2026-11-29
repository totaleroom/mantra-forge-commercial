# MantraSkill — WhatsApp (GoWA) + Mayar Integration

Copy this tree into **`push-love-link`** (or `Mantra-Interview`) when the repo is live:

```bash
cp -r integrations/mantraskill/supabase/functions/* supabase/functions/
cp integrations/mantraskill/supabase/migrations/*.sql supabase/migrations/
supabase functions deploy mayar-webhook whatsapp-inbound
```

## Architecture

```
WhatsApp user
  → GOWA (:3080, VPS)
  → Hub (:8092/hub)
  → Supabase Edge: whatsapp-inbound  (CS + auto-reply)

Mayar.id payment
  → Supabase Edge: mayar-webhook
  → license_keys + profiles (Supabase)
  → Mantra Forge POST /api/whatsapp/send (tenant: mantraskill)
  → GOWA → customer WhatsApp
```

## Supabase secrets

```bash
supabase secrets set \
  GOWA_WEBHOOK_SECRET="..." \
  MANTRA_FORGE_API_URL="https://mantraroom.my.id" \
  HERMES_INTERNAL_TOKEN="..." \
  MAYAR_MANTRASKILL_PRODUCT_ID="uuid-from-mayar" \
  MANTRASKILL_SITE_URL="https://mantraskill.web.id"
```

## Mayar webhook URL

Register in Mayar dashboard:

```
https://hgqjpfswpxdxobrfqroq.supabase.co/functions/v1/mayar-webhook
```

## GoWA hub tenant (`/etc/gowa/tenants.json`)

See `templates/gowa-tenant-mantraskill.json`.

Full runbook: [`docs/ops/MANTRASKILL_INTEGRATION.md`](../../docs/ops/MANTRASKILL_INTEGRATION.md)
