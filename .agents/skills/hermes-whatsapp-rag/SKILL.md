---
name: hermes-whatsapp-rag
description: Install and operate GOWA unofficial WhatsApp API with RAG (Uteke + Obsidian) and inbound message screening on Hermes VPS.
---

# Hermes WhatsApp + RAG + Screening

Use when the operator wants WhatsApp CS bot on VPS with knowledge base and inbound filtering.

## Prerequisites

- Hermes user + Uteke MCP + Obsidian vault (`/home/hermes/vaults/mantra-wiki`)
- Docker on VPS
- Secondary WhatsApp number (ban risk on unofficial API)
- BYOK LLM key (`OPENROUTER_API_KEY` or similar in `/home/hermes/whatsapp/.env`)

## Recommended stack

**Primary:** [GOWA](https://github.com/aldinokemal/go-whatsapp-web-multidevice) — Go, low RAM, webhooks, free media.

**Alternatives:** WAHA with `WHATSAPP_DEFAULT_ENGINE=GOWS` (not WEBJS); Evolution API only if Chatwoot/n8n needed.

## Install

```bash
sudo bash scripts/install-hermes-whatsapp-gowa.sh \
  --domain wa.mantraroom.my.id \
  --webhook-secret "$(openssl rand -hex 32)"
```

Credentials written to `/root/.hermes-whatsapp-credentials`.

## Post-install

1. Open GOWA UI `http://127.0.0.1:3080` (or HTTPS subdomain) — scan QR with secondary phone.
2. Edit `/home/hermes/whatsapp/screening.json` — set `allowed_jids` (format `628xxx@s.whatsapp.net`).
3. Add FAQ to `/home/hermes/vaults/mantra-wiki/WhatsApp/FAQ.md`.
4. Set `OPENROUTER_API_KEY` and `UTEKE_AUTH_TOKEN` in `/home/hermes/whatsapp/.env`.
5. `systemctl status hermes-whatsapp-webhook gowa` (docker container).

## Architecture

```
WhatsApp → GOWA :3080 → webhook :8091 → screening → RAG (Uteke + Obsidian) → LLM → GOWA send
```

## Screening layers

1. Allowlist JIDs
2. Blocked keywords
3. Rate limit per sender
4. Business hours auto-reply
5. Human handoff → Telegram notification

## Troubleshooting

| Issue | Fix |
|-------|-----|
| Webhook 401 | Match `GOWA_WEBHOOK_SECRET` in GOWA `.env` and handler `.env` |
| No reply | Check `journalctl -u hermes-whatsapp-webhook -f` |
| Empty RAG | Populate `WhatsApp/*.md` in vault; verify Uteke token |
| Session drop | Re-scan QR; avoid WEBJS/Puppeteer engines |

Full doc: [`docs/ops/HERMES_WHATSAPP_RAG.md`](../../docs/ops/HERMES_WHATSAPP_RAG.md)
