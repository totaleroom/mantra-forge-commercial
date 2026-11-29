# Hermes Website Clone Pipeline

> **Canonical ops doc** for Pipeline A/B/C, verify, and public publish.  
> **Audience:** Hermes agent, VPS operators, Mantra Forge superadmins.  
> **VPS runbook:** [VPS_HERMES_RUNBOOK.md](./VPS_HERMES_RUNBOOK.md)

## Overview

Hermes can autonomously clone public websites, build a local replica, pixel-verify against the original, and publish a **public compare URL** on the Mantra Forge domain.

| Layer | Tool | Purpose |
|-------|------|---------|
| Orchestrator | `clone-pipeline` skill | End-to-end workflow + learnings |
| React build | `web-clone` (acentrist) | Playwright → Vite/React + `verify-clone.mjs` |
| Static mirror | `pixel-perfect-web-replica` | Fast HTML mirror |
| Reference pack | `site-clone` | DESIGN.md, routes, screenshots |
| Cross-check | `clone-verify` + webcloner | PASS/WARN/FAIL pixel diff |
| Public URL | `clone-publish` + `publish-hermes-clone.sh` | nginx HTTPS proxy |
| Similar UI | `open-design-*` skills | **Not** pixel clone — inspired rebuild |

## Install (once)

```bash
cd /opt/mantra-forge
sudo bash scripts/install-hermes-clone-skills.sh
systemctl restart hermes-gateway
```

Hermes skills installed under `~/.hermes/skills/`. Scripts copied to `~/.hermes/scripts/`.

## Pipeline B — full autonomous run

```bash
# As hermes
bash ~/.hermes/scripts/hermes-pipeline-b.sh https://linear.app linear-app
```

### Steps (what the script does)

1. `prepare-clone.mjs` — Playwright capture (desktop/tablet/mobile)
2. `create-contracts.mjs` — layout contracts
3. `assemble-vite-app.mjs` — Vite + React + Tailwind app
4. `npm install && npm run build`
5. `vite preview` on `127.0.0.1:3230`
6. `verify-clone.mjs` — strict thresholds + runtime checks
7. webcloner `compare.mjs` — 5% cross-check

### Output paths

```
~/projects/site-clones/<slug>/
├── pipeline-b.log
└── vite-run/
    ├── app/              # Vite project
    ├── verification/     # report.json + screenshots
    └── preview.log
```

## Verify — two tools, two strictness levels

### verify-clone.mjs (strict — primary for Pipeline B)

Exit 0 = PASS. Checks pixel diff **and** console errors, network failures, DOM checks.

**linear.app learnings (2026-07-02):**

| Viewport | First viewport | Full page | vp_passed |
|----------|----------------|-----------|-----------|
| desktop | 0.22% | 0.052% | FAIL |
| tablet | 0.01% | 0.097% | FAIL |
| mobile | 0.03% | 0.478% | FAIL |

Failure drivers: missing mirrored `.mp3` asset, React SVG DOM property warnings — not catastrophic visual drift.

### webcloner compare.mjs (looser — stakeholder-friendly)

```bash
cd ~/.hermes/tools/webcloner
node scripts/compare.mjs https://linear.app http://127.0.0.1:3230 --threshold 5
```

**linear.app:** PASS desktop ~0%, mobile 0.1%.

**Dependency pin:** `pixelmatch@5.3.0` (v6 breaks CJS `require`).

## Publish public compare URL

```bash
sudo bash /opt/mantra-forge/scripts/publish-hermes-clone.sh \
  linear-app \
  mantraroom.my.id \
  https://linear.app
```

| URL | Purpose |
|-----|---------|
| https://mantraroom.my.id/clone/linear/ | Live clone |
| https://mantraroom.my.id/clone/qa/linear-app/ | QA table + screenshots |
| https://linear.app | Original |

### Vite + nginx requirements

- `base: "/clone/<slug>/"` in `vite.config.js`
- `preview.allowedHosts: ["mantraroom.my.id"]` — without this, Vite returns 403
- nginx `proxy_pass` to `127.0.0.1:3230`

## Pipeline A — static mirror

```bash
python3 ~/.hermes/skills/pixel-perfect-web-replica/scripts/mirror_public_page.py \
  https://example.com \
  ~/projects/site-clones/example-com/replica
cd ~/projects/site-clones/example-com/replica && python3 -m http.server 8088
```

## Pipeline C — reference pack

Use `site-clone` skill → manual rebuild → `clone-verify`.

## VPS constraints

- **RAM:** 3.6 GB — one Playwright/browser job at a time
- **User:** `hermes` for agent work; `sudo` only for nginx publish
- **Ports:** preview `3230`, static `8088`
- **Kill stale:** `fuser -k 3230/tcp 8088/tcp`

## MCP stack

| MCP | Role |
|-----|------|
| tapsite | diff_pages, audit |
| chrome-devtools | DOM, network |
| browser-clone | computed CSS |
| chronus | API capture |
| open-design | disabled unless daemon on :7456 |

## Mantra Forge repo artifacts

| Path | Role |
|------|------|
| `.agents/skills/hermes-clone-pipeline/` | Hermes orchestrator skill |
| `.agents/skills/hermes-clone-publish/` | Public URL skill |
| `.agents/skills/admin-hermes-clone-ops/` | Superadmin skill |
| `scripts/hermes-pipeline-b.sh` | Pipeline B automation |
| `scripts/publish-hermes-clone.sh` | nginx publish |
| `scripts/install-hermes-clone-skills.sh` | VPS installer |
| `templates/hermes/SOUL-clone-workflows.md` | SOUL.md section for Hermes |

## In-app wiki

- **Wiki → Hermes Website Clone Pipeline** (`wiki-hermes-clone-pipeline`)
- **Operations → Hermes Agent on VPS** (cross-link)

## Hermes memory ritual

After each clone run, append to `~/.hermes/memories/MEMORY.md`:

- slug, original URL, public URL
- verify-clone PASS/FAIL + diff %
- webcloner verdict
- top gaps (assets, console, layout)
