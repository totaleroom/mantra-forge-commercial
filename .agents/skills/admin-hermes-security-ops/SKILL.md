---
name: admin-hermes-security-ops
description: "Mantra Forge superadmin: install Kali MCP + Nova-Arsenal, configure red-team recon on co-hosted Hermes VPS."
version: 1.0.0
author: Mantra Forge
license: MIT
platforms: [linux]
metadata:
  mantra_forge:
    audience: admin
    tags: [hermes, vps, security, redteam, kali, nova, pentest, ops, superadmin]
    related_skills: [admin-hermes-clone-ops, mantra-vps-deployment]
prerequisites:
  commands: [bash, git, python3, docker]
---

# Admin — Hermes Security & Red-Team Operations

Superadmin playbook for **Kali MCP** + **Nova-Arsenal** on co-hosted Hermes VPS.

## References

| Project | URL | Role |
|---------|-----|------|
| MCP Kali Server | https://gitlab.com/kalilinux/packages/mcp-kali-server | nmap, metasploit, sqlmap, gobuster via MCP |
| Nova-Arsenal | https://github.com/Informant254/Nova-arsenal | 240+ tools, Burp/Metasploit APIs, swarm, OSINT, MCP export |

## Install (once per VPS)

```bash
cd /opt/mantra-forge
sudo bash scripts/install-hermes-clone-skills.sh       # prerequisite: clone stack
sudo bash scripts/install-hermes-security-arsenal.sh
```

Installs Hermes skills: `kali-pentest`, `nova-arsenal`, `redteam-recon`, `security-audit`.

## Configure MCP

1. On **Kali VM** (recommended separate host):

```bash
sudo apt install mcp-kali-server
kali-server-mcp   # listens 127.0.0.1:5000
```

2. From Hermes VPS — SSH tunnel:

```bash
ssh -f -N -L 5000:localhost:5000 user@KALI_IP
```

3. Merge into `/home/hermes/.hermes/config.yaml`:

```bash
cat /home/hermes/.hermes/config-mcp-security.yaml.example
# Copy kali + nova-arsenal blocks under mcp_servers:
```

4. Restart:

```bash
systemctl restart hermes-gateway
su - hermes -c "hermes mcp list"
su - hermes -c "hermes mcp test kali"
su - hermes -c "hermes mcp test nova-arsenal"
```

## Run authorized red-team recon

As **hermes** user (Telegram or `hermes-chat`):

```text
security-audit https://staging.example.com/app
```

Or generate a scoped prompt + run directory:

```bash
bash ~/.hermes/scripts/hermes-audit.sh https://staging.example.com/app
```

Full workflow:

```text
Authorized scope: staging.example.com
Run redteam-recon: clone → map APIs → nmap → nova swarm → report
```

Artifacts: `~/projects/security-runs/<slug>/`

## Architecture

```
                    ┌──────────────────┐
                    │  Hermes gateway  │
                    │  (Debian VPS)    │
                    └────────┬─────────┘
         ┌───────────────────┼───────────────────┐
         ▼                   ▼                   ▼
   clone MCP stack     kali MCP client    nova-arsenal MCP
   (tapsite/chronus)        │                   │
         │              SSH :5000          stdio/python
         ▼                   ▼                   ▼
   local Vite clone    Kali VM API      Nova tools/Burp/swarm
```

## Security rules

- Never scan `mantraroom.my.id` production without explicit order
- Kali API must not bind `0.0.0.0` on public internet
- Store reports under `security-runs/` — no credentials in Uteke
- One heavy browser + scan job at a time (RAM limit)

## Mantra Forge UI

Settings → Superadmin → **Bot diagnostics** — static + Puppeteer QA (defensive).  
Offensive scans run via **Hermes** skills, not the SaaS UI (unless bridge extended later).

## Docs

- `docs/ops/HERMES_SECURITY_ARSENAL.md`
- `docs/ops/VPS_HERMES_RUNBOOK.md` §4c
- Wiki: **Hermes Security Arsenal** (`wiki-hermes-security-arsenal`)
