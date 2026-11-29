---
name: nova-arsenal
description: "Nova-Arsenal autonomous security platform: 240+ tools, Burp/Metasploit/SQLmap APIs, OSINT chains, swarm scans, CVE research, CTF solver via MCP."
version: 1.0.0
author: Mantra Forge
license: MIT
platforms: [linux]
metadata:
  hermes:
    tags: [security, nova, burp, metasploit, osint, swarm, cve, ctf, bug-bounty, redteam]
    category: research
    requires_toolsets: [terminal, mcp, browser]
    related_skills: [kali-pentest, redteam-recon, clone-verify]
    references:
      - https://github.com/Informant254/Nova-arsenal
prerequisites:
  commands: [python3, docker]
  env: [HERMES_HOME]
---

# Nova-Arsenal Security Platform

**Nova-Arsenal** is an autonomous security research platform with native Burp, Metasploit, Nmap, and SQLmap integrations, plus MCP export for Hermes.

**Repository:** https://github.com/Informant254/Nova-arsenal

## ⚠️ Ethical use only

Authorized security research and bug bounty **only**. Nova includes safe exploitation guardrails — still require written scope before scanning.

## Install

```bash
cd /opt/mantra-forge
sudo bash scripts/install-hermes-security-arsenal.sh
```

### Option A — MCP stdio (Hermes native)

Merge `nova-arsenal` block from `~/.hermes/config-mcp-security.yaml.example` into `config.yaml`.

```bash
systemctl restart hermes-gateway
hermes mcp test nova-arsenal
```

### Option B — Docker dashboard + API

```bash
cd ~/.hermes/tools/Nova-arsenal
cp config/.env.example .env   # add LLM API keys
docker compose up -d
open http://localhost:3000    # dashboard
# API: http://localhost:8000 — GET /api/mcp/tools
```

## MCP tools exposed to Hermes

| MCP tool | Purpose |
|----------|---------|
| `nmap_scan` | Structured Nmap scans |
| `burp_scan` | Burp Suite active/passive scans |
| `sqlmap_scan` | SQL injection testing |
| `osint_investigate` | 7-phase OSINT chain (subdomains, emails, breaches) |
| `cve_lookup` | CVE research for detected versions |
| `payload_generate` | Reverse shells, webshells (authorized pentest) |
| `compliance_check` | Map findings → PCI/SOC2/ISO/NIST |
| `ctf_solve` | CTF challenge automation |
| `swarm_scan` | Multi-agent parallel recon/exploit/validate |

Invoke as `mcp_nova-arsenal_<tool>` (verify with `hermes mcp test nova-arsenal`).

## When user asks

- "full security scan", "swarm scan", "OSINT on domain"
- "Burp scan this app", "check CVEs for nginx 1.18"
- "correlate findings from nmap and burp"
- "solve this CTF web challenge"
- Replicate + hunt bugs on **authorized** staging/local clones

→ Use **nova-arsenal**. Pair with **redteam-recon** for end-to-end workflows.

## Recommended workflows

### Bug bounty — web app (authorized)

1. **clone-pipeline** → local Vite replica on `:3230`
2. `swarm_scan` or `burp_scan` against **staging URL** or local clone
3. `cve_lookup` for stack versions from clone `DESIGN.md` / headers
4. Write `~/projects/security-runs/<slug>/NOVA_REPORT.md`

### API / routing discovery

1. **site-clone** → `routes.json` (GraphQL, REST, WebSocket endpoints)
2. **chronus** MCP (existing) — network capture on live site (if in scope)
3. `nmap_scan` + `sqlmap_scan` on discovered API hosts
4. Cross-tool correlation via Nova (multi-source confirmed vulns boosted)

### Database / backend replication

Nova does not clone databases — use:

1. **site-clone** + **chronus** for API schema hints
2. Local rebuild from `routes.json` + OpenAPI if captured
3. `sqlmap_scan` only on **authorized** endpoints with permission

## vs Kali MCP

| Use Nova when | Use Kali MCP when |
|---------------|-------------------|
| Burp, swarm, OSINT chains, CVE correlation | Raw Kali tools, CTF, msfconsole, hydra |
| Structured multi-agent reports | Quick one-off terminal commands |
| Compliance mapping | Classic pentest tool familiarity |

Often run **both**: Nova for orchestration, Kali for specific tool depth.

## Troubleshooting

| Issue | Fix |
|-------|-----|
| MCP nova fails to start | `cd Nova-arsenal && .venv/bin/pip install -e .` |
| No LLM for Nova agent | Set API keys in `Nova-arsenal/.env` |
| Burp/Metasploit unavailable | Start external tools or use Docker compose profile |
| RAM pressure on 3.6GB VPS | One heavy job at a time; prefer Kali on separate VM |

## Docs

- `docs/ops/HERMES_SECURITY_ARSENAL.md`
- Nova README: https://github.com/Informant254/Nova-arsenal
