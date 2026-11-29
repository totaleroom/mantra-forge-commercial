---
name: admin-hermes-clone-ops
description: "Mantra Forge superadmin: install, run Pipeline B, verify, and publish Hermes website clones on co-hosted VPS."
version: 1.0.0
author: Mantra Forge
license: MIT
platforms: [linux]
metadata:
  mantra_forge:
    audience: admin
    tags: [hermes, vps, clone, pipeline, verify, publish, ops, superadmin]
    related_skills: [mantra-vps-deployment]
prerequisites:
  commands: [bash, git, npm, nginx]
---

# Admin — Hermes Clone Operations (Mantra Forge)

Superadmin playbook for co-hosted **Mantra Forge + Hermes** VPS. Canonical docs: `docs/ops/HERMES_CLONE_PIPELINE.md`.

## Who uses this

- `admin@mantra.com` / superadmin role
- Operators editing in-app wiki: **Wiki → Hermes Website Clone Pipeline**
- AI agents deploying clone stack from Mantra Forge repo

## Install clone stack (once per VPS)

```bash
cd /opt/mantra-forge
sudo bash scripts/install-hermes-clone-skills.sh
systemctl restart hermes-gateway
```

Installs Hermes skills: `clone-pipeline`, `clone-publish`, `site-clone`, `clone-verify`, `web-clone`, `pixel-perfect-web-replica`, webcloner tools, and copies scripts to `~/.hermes/scripts/`.

## Run Pipeline B (linear.app or any URL)

As **hermes** user:

```bash
bash ~/.hermes/scripts/hermes-pipeline-b.sh https://linear.app linear-app
```

As **root** (publish after verify):

```bash
sudo bash /opt/mantra-forge/scripts/publish-hermes-clone.sh \
  linear-app mantraroom.my.id https://linear.app
```

## Public URLs (example deployment)

| Resource | URL |
|----------|-----|
| Clone | https://mantraroom.my.id/clone/linear/ |
| QA gallery | https://mantraroom.my.id/clone/qa/linear-app/ |
| Original | https://linear.app |

## Architecture

```
User URL
  → web-clone prepare-clone (Playwright)
  → assemble-vite-app (React/Tailwind)
  → verify-clone.mjs (strict)
  → webcloner compare.mjs (5% cross-check)
  → publish-hermes-clone.sh (nginx HTTPS)
```

**Open Design** = similar UI from tokens (complementary, not replacement).

## Verification interpretation

| Tool | Strictness | linear.app result |
|------|------------|-------------------|
| verify-clone.mjs | High (runtime + pixel) | FAIL (missing mp3, React warnings) |
| webcloner compare | 5% threshold | PASS (~0% visual diff) |

Report both to stakeholders — strict FAIL with loose PASS means "looks the same, automation nitpicks."

## In-app documentation

- Wiki: `wiki-hermes-clone-pipeline`
- Operations: `ops-hermes-agent-runbook` (updated)
- Repo: `docs/ops/VPS_HERMES_RUNBOOK.md`, `docs/ops/HERMES_CLONE_PIPELINE.md`

## Golden rules

1. Hermes runs as `hermes` — never as root for clone work
2. Mantra Forge PM2 stack separate from Hermes gateway
3. One Playwright job at a time on 3.6 GB RAM VPS
4. webcloner needs `pixelmatch@5.3.0` (not v6)
5. Vite public proxy needs `allowedHosts` + `base` path

## Telegram / Hermes autonomy

Hermes should handle end-to-end via skills `clone-pipeline` and `clone-publish` without Cursor. Seed `SOUL.md` with clone workflow section (installed by `install-hermes-clone-skills.sh`).

## Troubleshooting

| Issue | Action |
|-------|--------|
| Skills missing | Re-run `install-hermes-clone-skills.sh` |
| MCP tapsite timeout | Cold `npx` start — retry `hermes mcp test tapsite` |
| verify-clone FAIL, looks fine | Check `network_failures`, re-run prepare with `--wait 8000` |
| Public 403 | Republish — Vite host allowlist |
