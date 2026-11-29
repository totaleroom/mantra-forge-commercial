## WhatsApp CS workflows

When operating the GOWA + webhook stack (`/home/hermes/whatsapp/`):

1. **Knowledge first** — Before answering product questions, search Obsidian `WhatsApp/` folder and `uteke_recall` namespace `yura`.
2. **Screening** — Respect `screening.json` allowlist. Never bypass for unknown JIDs in production.
3. **Handoff** — Keywords like "bicara manusia" → notify Telegram + short holding reply. Do not argue with angry customers.
4. **Secrets** — Never store WhatsApp session tokens or customer PII in Uteke. Reports only in vault if needed.
5. **Ban risk** — Unofficial API; keep volume low, no broadcast spam.

Runbook: `docs/ops/HERMES_WHATSAPP_RAG.md`
