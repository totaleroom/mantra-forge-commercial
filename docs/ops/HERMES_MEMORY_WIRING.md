# Hermes Memory, Skills & Obsidian Wiring

> **Audience:** Operators maintaining Hermes on `mantraroom.my.id`.  
> **Wiki copy:** `docs/wiki/Hermes/Memory-Wiring.md` · **In-app:** `wiki-hermes-memory-wiring`  
> **Last verified:** 2026-07-18 (18/18 checks)

## Overview

Three complementary memory layers plus agent skill auto-generation:

| System | Technology | Status (VPS) |
|--------|------------|--------------|
| Profile memory | `MEMORY.md` + `USER.md` | Active |
| Semantic memory | Uteke MCP `:8767` | Active — 15 tools |
| Wiki storage | Obsidian MCP `:3456` | Active — read/write after uid fix |
| Skill generation | Curator + `creation_nudge_interval` | Active — 82 agent skills |

## Verification

```bash
sudo bash /opt/mantra-forge/scripts/verify-hermes-wiring.sh
```

Expected: `18 passed, 0 failed, 0 warnings`.

## Safe Hermes update

Does **not** touch Mantra Forge (`/opt/mantra-forge`):

```bash
sudo bash /opt/mantra-forge/scripts/safe-hermes-update.sh --check
sudo bash /opt/mantra-forge/scripts/safe-hermes-update.sh
```

Backups land in `~/.hermes/backups/pre-update-*.zip`.

## Obsidian MCP — write permission fix

Recreate container as hermes user:

```bash
docker stop obsidian-mcp && docker rm obsidian-mcp
docker run -d --name obsidian-mcp \
  --user 999:994 \
  -v /home/hermes/vaults/mantra-wiki:/vault \
  -p 127.0.0.1:3456:8787 \
  -e VAULT_PATH=/vault \
  -e VAULT_NAME=mantra-wiki \
  -e READ_ONLY=false \
  --restart unless-stopped \
  ghcr.io/kylemcd/obsidian-mcp:latest
```

## Mantra AI Dashboard MCP token

`HERMES_INTERNAL_TOKEN` in `/home/hermes/projects/mantra-ai-dashboard/.env` must match `/opt/mantra-forge/.env`:

```bash
TOKEN=$(grep ^HERMES_INTERNAL_TOKEN= /opt/mantra-forge/.env | cut -d= -f2-)
grep -q ^HERMES_INTERNAL_TOKEN= /home/hermes/projects/mantra-ai-dashboard/.env \
  && sed -i "s|^HERMES_INTERNAL_TOKEN=.*|HERMES_INTERNAL_TOKEN=${TOKEN}|" /home/hermes/projects/mantra-ai-dashboard/.env \
  || echo "HERMES_INTERNAL_TOKEN=${TOKEN}" >> /home/hermes/projects/mantra-ai-dashboard/.env
systemctl restart mantra-ai-dashboard
```

## Related

- [`VPS_HERMES_RUNBOOK.md`](./VPS_HERMES_RUNBOOK.md) — full co-host runbook
- [`HERMES_WHATSAPP_RAG.md`](./HERMES_WHATSAPP_RAG.md) — Uteke + Obsidian in WA flow
- [`docs/wiki/Hermes/Memory-Wiring.md`](../wiki/Hermes/Memory-Wiring.md) — Obsidian wiki article
