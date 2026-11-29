# GoWA Platform Setup — Multi-SaaS (shared infrastructure)

> GOWA is **not tied to mantraroom.my.id only**. Multiple SaaS products share one GOWA instance.

## Architecture

```
WhatsApp → GOWA (:3080) → Hub (:8092) → tenant webhook
  mantraroom  → http://127.0.0.1:3000/api/whatsapp/tenants/mantraroom/webhook/inbound
  other-saas  → https://your-app.com/api/whatsapp/webhook/inbound (forward)
```

## Register a new SaaS tenant

```bash
curl -X POST http://127.0.0.1:3000/api/whatsapp/tenants \
  -H "x-hermes-token: $HERMES_INTERNAL_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "slug": "my-other-saas",
    "name": "My Other Product",
    "siteUrl": "https://myapp.com",
    "webhookForwardUrl": "https://myapp.com/api/whatsapp/webhook/inbound",
    "obsidianVaultPath": "/home/hermes/vaults/myapp-wiki"
  }'
```

Also add entry to `/etc/gowa/tenants.json` with `device_id` after QR pairing.

## Dashboard
- URL: https://wa.mantraroom.my.id/ (add DNS A record → VPS IP)
- Credentials: `/root/.hermes-whatsapp-credentials`

## Redeploy platform
```bash
sudo bash /opt/mantra-forge/scripts/deploy-gowa-platform-vps.sh --dashboard-domain wa.mantraroom.my.id
```
