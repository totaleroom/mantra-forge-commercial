# Hermes Security Arsenal — Red Team & Bug Hunting

> **Audience:** Hermes operators and Mantra Forge superadmins.  
> **Co-host:** Hermes on `/home/hermes/.hermes` · Mantra Forge on `/opt/mantra-forge`

Extends Hermes with **authorized** offensive security: replicate targets locally, map APIs/routing, run Kali + Nova scans, produce reports.

## References

| Tool | URL | Integration |
|------|-----|-------------|
| **MCP Kali Server** | https://gitlab.com/kalilinux/packages/mcp-kali-server | stdio MCP client → Kali API `:5000` |
| **Nova-Arsenal** | https://github.com/Informant254/Nova-arsenal | stdio MCP + optional Docker dashboard |

## Quick install

```bash
cd /opt/mantra-forge
sudo bash scripts/install-hermes-clone-skills.sh      # clone + verify (prerequisite)
sudo bash scripts/install-hermes-security-arsenal.sh
```

Hermes skills installed:

| Skill | Purpose |
|-------|---------|
| `security-audit` | **One-shot audit:** exposed keys, credentials, dashboards, ports, API map |
| `bruteforce-ai` | **Pentest-mode:** LLM web login test ([BruteForceAI](https://github.com/MorDavid/BruteForceAI)) |
| `brutespray` | **Pentest-mode:** service default creds from nmap ([brutespray](https://github.com/x90skysn3k/brutespray)) |
| `redteam-recon` | Master workflow: clone → map → scan → report |
| `kali-pentest` | Kali MCP (nmap, gobuster, sqlmap, metasploit, …) |
| `nova-arsenal` | Nova MCP (burp, swarm, osint, CVE, CTF) |

## Quick audit (one line)

**Telegram / hermes-chat:**

```text
security-audit https://example.com/app
```

**CLI** (generates run dir + paste-ready prompt):

```bash
su - hermes -c 'bash ~/.hermes/scripts/hermes-audit.sh https://example.com/app'
# Optional alias after install: hermes-audit https://example.com/app
```

Creates `~/projects/security-runs/<slug>/` with `AUDIT_PROMPT.md`, `TELEGRAM_ONELINER.txt`, and targets `REPORT.md`.

**Auto-send to hermes-chat:** `HERMES_AUDIT_SEND=1 bash ~/.hermes/scripts/hermes-audit.sh <url>`

## Audit policy (owner vs third party)

Hermes is configured to **run passive owner audits** without generic safety refusals when you own the domain. It still **refuses** credential theft, login bypass, and third-party breaches.

| Allowed (your sites) | Refused (always) |
|----------------------|------------------|
| Passive recon, API map, exposed keys in **your** source | Credentials to access **someone else's** service |
| Linked **your** GitHub repos + public leak scan | Brute force, auth bypass, sqlmap exploit (default) |
| nmap, robots.txt, DNS, WHOIS | Using found keys to access APIs/data |

Full policy: `docs/ops/HERMES_AUDIT_POLICY.md` · SOUL patch: `templates/hermes/SOUL-audit-policy.md`

Optional allowlist in `/home/hermes/.hermes/.env`:

```bash
HERMES_AUDIT_OWNED_DOMAINS=deintegra.com,mantraroom.my.id
```

Pentest tools (login + service creds): `docs/ops/HERMES_PENTEST_TOOLS.md` — requires explicit **`pentest-mode`** trigger.

**Operator tiers (0–3):** `docs/ops/HERMES_PENTEST_TIERS.md` — Tier 3 unrestricted requires `hermes-tier.sh ack-tier-3`.

## MCP configuration

Example blocks live at:

```
/home/hermes/.hermes/config-mcp-security.yaml.example
```

Merge under `mcp_servers:` in `config.yaml`, then:

```bash
systemctl restart hermes-gateway
su - hermes -c "hermes mcp test kali"
su - hermes -c "hermes mcp test nova-arsenal"
```

### Kali MCP — two-part architecture

1. **Server** (on Kali Linux):

```bash
sudo apt install mcp-kali-server
kali-server-mcp
# API: http://127.0.0.1:5000
```

2. **Client** (on Hermes VPS, installed by script):

```bash
~/.hermes/tools/mcp-kali-server/client.py --server http://127.0.0.1:5000
```

**Secure remote access** — SSH tunnel from Hermes VPS:

```bash
ssh -f -N -L 5000:localhost:5000 kali-user@KALI_IP
```

Never expose port 5000 on the public internet.

**Local fallback (no Kali VM):** the install script can enable `kali-mcp-server.service` on the Hermes VPS (nmap only unless you install more tools on Debian). Template: `templates/hermes/kali-mcp-server.service`.

### Nova-Arsenal — MCP stdio

Installed to `~/.hermes/tools/Nova-arsenal`. MCP entry runs:

```bash
python -c "from nova_arsenal.mcp import run_server; import asyncio; asyncio.run(run_server())"
```

**Optional Docker stack** (dashboard + API):

```bash
cd ~/.hermes/tools/Nova-arsenal
cp config/.env.example .env   # LLM API keys required
docker compose up -d
# Dashboard: http://localhost:3000
# API MCP:   http://localhost:8000/api/mcp/*
```

## End-to-end red-team workflow

See skill `redteam-recon`. Summary:

| Phase | Tools | Output |
|-------|-------|--------|
| 1. Replicate app | `clone-pipeline`, `site-clone` | `routes.json`, local Vite app |
| 2. Map APIs/routing | `chronus`, `tapsite`, routes.json | HAR, endpoint list |
| 3. Port/service scan | Kali MCP `nmap` | `security-runs/<slug>/nmap/` |
| 4. Web vuln hunt | Nova `burp_scan`, `swarm_scan` | findings JSON |
| 5. Report | Hermes synthesis | `REPORT.md` |

**Database replication:** Hermes clones **UI and API surface**, not live DB dumps. Infer schema from API/GraphQL; test SQLi only on authorized endpoints.

## Kali MCP tools (representative)

- Nmap, Gobuster, Dirb, Nikto, enum4linux
- sqlmap, Metasploit, Hydra, WPScan
- Raw shell for `curl`, `ffuf`, custom scripts

## Nova MCP tools

| Tool | Description |
|------|-------------|
| `nmap_scan` | Structured Nmap |
| `burp_scan` | Burp Suite integration |
| `sqlmap_scan` | SQL injection |
| `osint_investigate` | Domain OSINT chain |
| `cve_lookup` | Version → CVE |
| `payload_generate` | Shells/webshells (authorized pentest) |
| `swarm_scan` | Multi-agent parallel scan |
| `ctf_solve` | CTF automation |
| `compliance_check` | PCI/SOC2/ISO mapping |

## Combine with clone pipeline

Red-team recon **builds on** the existing clone stack:

```
install-hermes-clone-skills.sh  →  tapsite, chronus, web-clone, webcloner
install-hermes-security-arsenal.sh  →  kali, nova, redteam-recon, bruteforce-ai, brutespray
```

Example — authorized staging clone + scan:

```bash
su - hermes
bash ~/.hermes/scripts/hermes-pipeline-b.sh https://staging.example.com acme-staging
# Then via Hermes: "redteam-recon on acme-staging per scope doc XYZ"
```

## Authorized use policy

- Written scope required before active scanning
- No testing of `mantraroom.my.id` production without explicit superadmin order
- Prefer local clones over live production traffic
- No credential storage in Uteke; reports in `~/projects/security-runs/`

## VPS sizing (3.6 GB RAM)

- Run **Kali server on separate VM** when possible
- One Playwright clone + one heavy scan at a time
- Nova Docker: start services on demand, `docker compose down` when idle

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| `hermes mcp test kali` fails | SSH tunnel up? `kali-server-mcp` running on Kali? |
| Nova MCP import error | `cd Nova-arsenal && .venv/bin/pip install -e .` |
| OOM during clone+scan | Serialize jobs; kill stale `:3230` / `:8088` |
| Skills missing | Re-run `install-hermes-security-arsenal.sh`; restart gateway |

## Related docs

- `docs/ops/VPS_HERMES_RUNBOOK.md` — gateway, Telegram, existing MCP
- `docs/ops/HERMES_CLONE_PIPELINE.md` — Pipeline B, verify, publish
- `.agents/skills/admin-hermes-security-ops/SKILL.md` — superadmin playbook
