# VPS Operations Runbook — Mantra Forge + Hermes Agent

> **Audience:** Operators and AI agents maintaining the production VPS at `mantraroom.my.id`.  
> **Last updated:** 2026-07-18 — memory wiring audit, safe update, verify scripts.

This runbook documents **two co-located stacks** on the same host:

| Stack | Path | Process manager | Purpose |
|-------|------|-----------------|---------|
| **Mantra Forge** (SaaS) | `/opt/mantra-forge` | PM2 (`mantra-forge`) | Context engine — **do not touch** unless explicitly ordered |
| **Hermes Agent** (personal) | `/home/hermes/.hermes` | systemd (`hermes-gateway`) | Yura's productivity agent + Telegram + tools |

---

## 1. Mantra Forge production

### Deploy / redeploy

```bash
cd /opt/mantra-forge
sudo bash scripts/deploy.sh --domain mantraroom.my.id --email <admin_email>
```

Script handles: Node 20, Nginx, Certbot SSL, PM2, Prisma `db push`, production build.

### Health check

```bash
curl -sf https://mantraroom.my.id/api/health
pm2 status mantra-forge
```

### Rules

- Runs as **root** PM2 today — separate from Hermes user.
- SQLite at `prisma/dev.db` with workspace-scoped multi-tenant data.
- Never modify Mantra Forge when working on Hermes unless Yura explicitly requests it.

---

## 2. Hermes Agent — architecture

### Identity

| Item | Value |
|------|--------|
| Version | Hermes Agent v0.18.2 (upstream ef9e0c98) |
| OS user | `hermes` (dedicated — **never run agent as root**) |
| Home | `/home/hermes` |
| Config | `/home/hermes/.hermes/` |
| Workspace | `/home/hermes/projects` |
| Persona | `SOUL.md`, `memories/USER.md`, `memories/MEMORY.md` |

### Access

```bash
# From root — passwordless
hermes-chat

# Interactive shell as hermes
su - hermes
# Password stored at /root/.hermes-login-password (root-only, mode 600)
```

### Gateway (systemd)

```bash
systemctl status hermes-gateway
journalctl -u hermes-gateway -f
systemctl restart hermes-gateway
```

**Critical unit settings** (`/etc/systemd/system/hermes-gateway.service.d/override.conf`):

- `User=hermes`, `WorkingDirectory=/home/hermes/projects`
- `HERMES_HOME=/home/hermes/.hermes`, `HERMES_CWD=/home/hermes/projects`
- `EnvironmentFile=-/home/hermes/.hermes/.env` — reload secrets on restart
- `ExecStart=... gateway run --replace`

**Why `WorkingDirectory=/home/hermes/projects`:** Running Hermes from `/root` causes `Permission denied: '/root/.git'` when the agent walks parent directories.

### Safe update (preserve config, skills, MCP, cron)

**Never** update Hermes by deleting `~/.hermes` or re-running `hermes setup` from scratch — that wipes persona, MCP wiring, and cron jobs.

**Recommended (from Mantra Forge repo on VPS):**

```bash
# Check only — no changes
sudo bash /opt/mantra-forge/scripts/safe-hermes-update.sh --check

# Full safe update (backup → hermes update → reinstall Mantra skills → restart gateway)
sudo bash /opt/mantra-forge/scripts/safe-hermes-update.sh
```

What the script preserves:

| Layer | Path | Touched by update? |
|-------|------|--------------------|
| Secrets | `~/.hermes/.env` | No |
| MCP + model | `~/.hermes/config.yaml` | No (migrations only add new keys) |
| Persona | `SOUL.md`, `memories/` | No |
| Custom skills | `~/.hermes/skills/` | No (Mantra skills reinstalled idempotently) |
| Tools | `~/.hermes/tools/` | No |
| Cron | `~/.hermes/cron/` | No |
| Codebase | `~/.hermes/hermes-agent/` | Yes (git pull) |

Backups created automatically:

1. `hermes backup` zip under `~/.hermes/backups/pre-update-<timestamp>.zip`
2. File snapshot at `~/.hermes/backups/snapshot-<timestamp>/`
3. Built-in backup from `hermes update --backup`

**Rollback if something breaks:**

```bash
su - hermes -c "hermes import ~/.hermes/backups/pre-update-<timestamp>.zip"
systemctl restart hermes-gateway
```

**Manual alternative:**

```bash
su - hermes -c "hermes backup -o ~/.hermes/backups/manual-$(date +%Y%m%d).zip"
su - hermes -c "hermes update --backup -y"
sudo bash /opt/mantra-forge/scripts/install-hermes-clone-skills.sh
sudo bash /opt/mantra-forge/scripts/install-hermes-security-arsenal.sh
systemctl restart hermes-gateway
```

**Does not touch:** `/opt/mantra-forge` (Mantra Forge SaaS).

Full guide: [`HERMES_MEMORY_WIRING.md`](./HERMES_MEMORY_WIRING.md) · Wiki: `docs/wiki/Hermes/Memory-Wiring.md`

### Wiring verification

```bash
sudo bash /opt/mantra-forge/scripts/verify-hermes-wiring.sh
```

Checks: built-in memory, Uteke, Obsidian read/write, curator, 13 MCP servers, dashboard token, Syncthing. Expect **18/18 passed**.

### Obsidian MCP write fix

Container must run as hermes (`--user 999:994`) or writes to `/vault` fail with `EACCES`. See [`HERMES_MEMORY_WIRING.md`](./HERMES_MEMORY_WIRING.md).

---

## 3. Telegram gateway

### Configuration (`~/.hermes/.env`)

| Variable | Purpose |
|----------|---------|
| `TELEGRAM_BOT_TOKEN` | Bot API token |
| `TELEGRAM_ALLOWED_USERS` | Comma-separated Telegram user/chat IDs (allowlist) |
| `TELEGRAM_HOME_CHANNEL` | Default chat for cron delivery |

### Bot

- **@hermes_metal_bot** (example deployment)
- Polling mode via gateway

### Common failure: “No messaging platforms enabled”

**Cause:** Gateway started **before** `.env` contained `TELEGRAM_BOT_TOKEN`.

**Fix:**

```bash
systemctl restart hermes-gateway
# Verify in logs:
tail -20 /home/hermes/.hermes/logs/gateway.log
# Expect: "✓ telegram connected"
```

---

## 4. Web research stack

### Search vs extract

| Layer | Tool | Config |
|-------|------|--------|
| Search | DuckDuckGo (`ddgs`) | `config.yaml` → `web.backend: ddgs` |
| Deep read / crawl | **Crawl4AI** (self-hosted) | Hermes venv + `crawl4ai` skill |

### Scripts (`~/.hermes/scripts/`)

```bash
PY=/home/hermes/.hermes/hermes-agent/venv/bin/python3

# Single URL → markdown
$PY ~/.hermes/scripts/crawl_url.py "https://example.com"

# Bounded site crawl
$PY ~/.hermes/scripts/deep_crawl.py "https://docs.example.com" --max-pages 8 --max-depth 2

# GitHub trending raw data (for cron)
$PY ~/.hermes/scripts/github_trending_digest.py --limit 12 --enrich 5
```

### Cron: daily trending digest

```bash
su - hermes -c "hermes cron list"
# Job: github-trending-digest — 07:00 Asia/Jakarta → Telegram
```

---

## 4b. Site clone, verify & MCP stack

Hermes can dissect public URLs into **reference packs**, **build accurate replicas**, and **pixel-verify** local rebuilds.

**Open Design vs clone skills:** Open Design (`open-design-*`) builds a *similar* UI from design tokens — it does **not** replace pixel-clone skills. Use `web-clone` / `pixel-perfect-web-replica` for fidelity; use Open Design afterward for inspired rebuilds.

### Skills (local)

| Skill | Path | Purpose |
|-------|------|---------|
| `clone-pipeline` | `~/.hermes/skills/clone-pipeline/` | Orchestrator: capture → build → run → diff → publish |
| `clone-publish` | `~/.hermes/skills/clone-publish/` | Public HTTPS URL via nginx |
| `site-clone` | `~/.hermes/skills/site-clone/` | URL → `DESIGN.md`, `routes.json`, HTML/CSS/assets |
| `clone-verify` | `~/.hermes/skills/clone-verify/` | Pixel diff QA via webcloner + tapsite |
| `web-clone` | `~/.hermes/skills/web-clone/` → `tools/web-clone-skills` | acentrist: Playwright → Vite/React + `verify-clone.mjs` |
| `pixel-perfect-web-replica` | `~/.hermes/skills/pixel-perfect-web-replica/` | Core-Mate: static mirror + serve on `:8088` |
| `firecrawl-agent` | `~/.hermes/skills/firecrawl-agent/` | Deep scrape (needs `FIRECRAWL_API_KEY`) |
| `crawl4ai` | `~/.hermes/skills/research/crawl4ai/` | Self-hosted markdown crawl |

Install/update from Mantra Forge repo:

```bash
cd /opt/mantra-forge   # or cloned repo path
sudo bash scripts/install-hermes-clone-skills.sh
systemctl restart hermes-gateway
```

**Docs:** `docs/ops/HERMES_CLONE_PIPELINE.md` · **Scripts:** `hermes-pipeline-b.sh`, `publish-hermes-clone.sh` · **Admin skill:** `.agents/skills/admin-hermes-clone-ops/SKILL.md`

```bash
# Pipeline B (as hermes)
bash ~/.hermes/scripts/hermes-pipeline-b.sh https://linear.app linear-app

# Public URL (as root)
sudo bash scripts/publish-hermes-clone.sh linear-app mantraroom.my.id https://linear.app
```

Public example: https://mantraroom.my.id/clone/linear/ · QA: https://mantraroom.my.id/clone/qa/linear-app/

### MCP servers (`~/.hermes/config.yaml`)

| MCP | Status | Role |
|-----|--------|------|
| `uteke` | enabled | Semantic memory |
| `chrome-devtools` | enabled | DOM, network, screenshots |
| `tapsite` | enabled | Design extraction, `diff_pages`, audit |
| `browser-clone` | enabled | Computed CSS, stylesheets, layout |
| `chronus` | enabled | Network capture, streaming API RE |
| `rc-devtools` | enabled | Deep DevTools RE (slow cold start) |
| `open-design` | disabled | Needs OD daemon on `:7456` |

Verify:

```bash
su - hermes -c "hermes mcp list"
su - hermes -c "hermes mcp test tapsite"
su - hermes -c "hermes skills list | grep -iE 'clone-pipeline|site-clone|clone-verify|web-clone|pixel-perfect'"
```

### Clone pipelines

| Pipeline | Skill | Output | Diff |
|----------|-------|--------|------|
| A — static mirror | `pixel-perfect-web-replica` | `index.html` on `:8088` | `clone-verify` / webcloner |
| B — Vite React | `web-clone` (acentrist) | Vite app on `:3230` | `verify-clone.mjs` (primary) |
| C — reference pack | `site-clone` | `DESIGN.md`, screenshots | `clone-verify` after rebuild |

One Playwright/browser job at a time (3.6 GB RAM). Kill stale servers: `fuser -k 3230/tcp 8088/tcp`.

### Reference packs (`~/projects/site-clones/`)

Example — **Linear** (captured 2026-07-02):

```
~/projects/site-clones/linear-app/
├── README.md
├── CLONE.md
├── DESIGN.md          # Design tokens (Open Design compatible)
├── routes.json        # GraphQL + WebSocket endpoints
└── screenshots/
    └── app-ui.png     # ~1.2 MB visual reference
```

### Pixel-verify a rebuild

```bash
WEBCLONER=~/.hermes/tools/webcloner
cd "$WEBCLONER"
node scripts/compare.mjs \
  "https://linear.app" \
  "http://127.0.0.1:5173"
# Report: $WEBCLONER/docs/qa/report.json
```

Or via Telegram/Hermes: *"Run clone-verify on linear-app vs http://localhost:5173"*

---

## 4c. Security arsenal — red team & bug hunting

Hermes can run **authorized** offensive security alongside the clone stack: replicate apps locally, map APIs/routing, scan with Kali MCP + Nova-Arsenal.

**References:**

- https://gitlab.com/kalilinux/packages/mcp-kali-server — nmap, metasploit, sqlmap, gobuster via MCP
- https://github.com/Informant254/Nova-arsenal — 240+ tools, Burp/Metasploit APIs, swarm, OSINT, MCP export

### Install

```bash
cd /opt/mantra-forge
sudo bash scripts/install-hermes-clone-skills.sh      # prerequisite
sudo bash scripts/install-hermes-security-arsenal.sh
systemctl restart hermes-gateway
```

### Hermes skills

| Skill | Role |
|-------|------|
| `redteam-recon` | Orchestrator: clone → map APIs → Kali/Nova scan → report |
| `kali-pentest` | Kali MCP tools |
| `nova-arsenal` | Nova swarm, Burp, OSINT, CVE, CTF |

### MCP servers (add to `config.yaml`)

See `~/.hermes/config-mcp-security.yaml.example` after install.

| MCP | Transport | Notes |
|-----|-----------|-------|
| `kali` | stdio → `client.py` → `:5000` | Kali API on separate VM + SSH tunnel |
| `nova-arsenal` | stdio Python MCP | Local venv in `tools/Nova-arsenal` |

Verify:

```bash
su - hermes -c "hermes mcp test kali"
su - hermes -c "hermes mcp test nova-arsenal"
su - hermes -c "hermes skills list | grep -iE 'redteam|kali|nova'"
```

### Kali server (on Kali VM)

```bash
sudo apt install mcp-kali-server
kali-server-mcp
# From Hermes VPS: ssh -L 5000:localhost:5000 user@KALI_IP
```

**Never** bind Kali API to `0.0.0.0` on the public internet.

### Workflow

1. **site-clone** / **clone-pipeline** — local replica + `routes.json`
2. **chronus** / **tapsite** — API capture, audit (existing MCP)
3. **kali** MCP — nmap, gobuster, nikto
4. **nova-arsenal** MCP — burp_scan, swarm_scan, osint_investigate
5. Report → `~/projects/security-runs/<slug>/REPORT.md`

**Docs:** `docs/ops/HERMES_SECURITY_ARSENAL.md` · Admin: `.agents/skills/admin-hermes-security-ops/SKILL.md`

---

## 5. Uteke — second brain (MCP)

### What it is

[Uteke](https://github.com/codecoradev/uteke) — local-first semantic memory (Rust, ONNX embeddings, SQLite). Exposed to Hermes via **MCP over HTTP**.

### Docker

```bash
docker ps --filter name=uteke
docker logs uteke --tail 30
```

| Setting | Value |
|---------|--------|
| Image | `uteke-local:latest` (local build; GHCR may need auth) |
| Port | `127.0.0.1:8767→8767` |
| Data volume | `uteke-data` → `/data` |
| Auth | `UTEKE_AUTH_TOKEN` (Bearer) |

### Critical fix: connection reset from host

**Symptom:** `curl http://127.0.0.1:8767/health` → connection reset; works inside container only.

**Root cause:** `uteke-serve` defaults to `127.0.0.1:8767` **inside** the container. Docker bridge port mapping forwards to the container's eth0, not loopback — not a `tiny_http` client bug.

**Fix:** Bind all interfaces inside the container:

```bash
docker run -d --name uteke \
  -p 127.0.0.1:8767:8767 \
  -v uteke-data:/data \
  -e UTEKE_AUTH_TOKEN="<token>" \
  --entrypoint uteke-serve \
  uteke-local:latest \
  --host 0.0.0.0 --port 8767
```

Or use `docker-compose.yml` in `/home/hermes/projects/uteke-repo/` (updated with `command: ["--host", "0.0.0.0", "--port", "8767"]`).

### Hermes MCP config (`config.yaml`)

```yaml
mcp_servers:
  uteke:
    url: http://127.0.0.1:8767/mcp
    headers:
      Authorization: "Bearer <UTEKE_AUTH_TOKEN>"
    timeout: 180
    connect_timeout: 60
```

Verify tools: `hermes skills list` / MCP discovery should show `mcp_uteke_*` (15 tools).

### Stdio alternative

```bash
docker run --rm -i -v uteke-data:/data \
  --entrypoint uteke-mcp ghcr.io/codecoradev/uteke:latest
```

Use in `mcp_servers` with `command: docker` + `args` if HTTP is problematic.

---

## 6. Dual-layer memory model

Hermes has **two memory systems** — not auto-synced.

| Layer | Source of truth for | Update when |
|-------|---------------------|-------------|
| **Hermes MEMORY** | Profile, voice, preferences, boundaries | Yura changes prefs in conversation |
| **Uteke** (`namespace: yura`) | Research, decisions, project facts | After substantive work; `uteke_remember` |

**Session ritual (in `SOUL.md`):**

1. Start substantive Telegram session → `uteke_recall` (namespace `yura`)
2. After research/decisions → `uteke_remember` with tags
3. Never store passwords/API keys in Uteke

**Seed script:** `~/.hermes/scripts/seed-uteke-yura.sh`

---

## 7. LLM / providers

- Custom provider via `config.yaml` (e.g. OpenCode Zen / sumopod endpoint)
- BYOK keys in `~/.hermes/.env` — never commit
- Model default set in `config.yaml` → `model.provider` / `model.default`

---

## 8. WhatsApp (GOWA + RAG + screening)

Unofficial WhatsApp API for CS inbox with knowledge base and inbound filtering.

| Item | Value |
|------|--------|
| Stack | [GOWA](https://github.com/aldinokemal/go-whatsapp-web-multidevice) (Go, low RAM) |
| Install | `sudo bash scripts/install-hermes-whatsapp-gowa.sh --domain wa.mantraroom.my.id` |
| GOWA | `http://127.0.0.1:3080` (Docker, user `hermes`) |
| Webhook handler | `systemctl status hermes-whatsapp-webhook` → `:8091` |
| Knowledge | Uteke + `/home/hermes/vaults/mantra-wiki/WhatsApp/` |
| Full guide | [`HERMES_WHATSAPP_RAG.md`](./HERMES_WHATSAPP_RAG.md) |

**Warning:** Unofficial API violates Meta ToS — use a secondary number; prefer GOWA or WAHA GOWS engine, not Puppeteer/WEBJS.

---

## 9. Troubleshooting matrix

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| `Permission denied: /root/.git` | Hermes cwd under `/root` | `su - hermes` or `hermes-chat`; gateway `WorkingDirectory` |
| Telegram: no platforms enabled | Stale gateway before `.env` | `systemctl restart hermes-gateway` |
| Uteke: connection reset from host | Bind `127.0.0.1` inside container | `--host 0.0.0.0` on `uteke-serve` |
| MCP uteke tools missing | Bad auth or URL | Check `Authorization` header + `/mcp` endpoint |
| `hermes` command hits wrong install | Root editable install | Use `hermes-chat` or `su - hermes` with venv PATH |
| Crawl4AI browser errors | Playwright not installed for hermes user | `python3 -m playwright install chromium` as hermes |
| Mantra Forge 502 | PM2 down | `pm2 restart mantra-forge` |

---

## 10. Security checklist

- [ ] Hermes agent runs as `hermes`, not root
- [ ] `~/.hermes/.env` mode `600`, owned by hermes
- [ ] Uteke bound to `127.0.0.1` on **host** (Docker publish), auth token enabled
- [ ] Telegram allowlist configured (`TELEGRAM_ALLOWED_USERS`)
- [ ] Mantra Forge `.env` not in git; `dev.db` gitignored
- [ ] Rotate tokens if pasted in chat logs

---

## 11. File map (quick reference)

```
/opt/mantra-forge/              # Mantra Forge production (PM2)
/home/hermes/
├── .hermes/
│   ├── .env                    # Secrets (Telegram, API keys, UTEKE_AUTH_TOKEN)
│   ├── config.yaml             # Model, MCP servers, web backend, cron
│   ├── SOUL.md                 # Yura persona + dual-layer memory rules
│   ├── memories/USER.md        # Profile (always injected)
│   ├── memories/MEMORY.md      # Standing context (always injected)
│   ├── scripts/                # crawl_url, deep_crawl, trending digest, seed-uteke
│   ├── skills/clone-pipeline/  # Orchestrator skill
│   ├── skills/site-clone/      # URL → reference pack
│   ├── skills/clone-verify/    # Pixel diff QA (webcloner + tapsite)
│   ├── skills/web-clone/       # acentrist Vite clone (symlink)
│   ├── skills/pixel-perfect-web-replica/  # Core-Mate static mirror
│   ├── skills/research/crawl4ai/
│   ├── mcp-servers/browser-mcp/
│   ├── tools/webcloner/        # compare.mjs pixel diff
│   └── logs/gateway.log
├── projects/
│   ├── site-clones/            # Reference packs (e.g. linear-app/)
│   ├── open-design/            # Skills + design-systems (sparse clone)
│   └── uteke-repo/             # Uteke docker-compose
/etc/systemd/system/hermes-gateway.service
```

---

## Related docs

- [CI.md](./CI.md) — GitHub Actions deploy pipeline
- [DATABASE.md](./DATABASE.md) — SQLite → Postgres migration
- [../agent/README.md](../agent/README.md) — AI agent hub
- In-app wiki: **VPS & Hermes Operations** (`wiki-vps-hermes-operations`)
