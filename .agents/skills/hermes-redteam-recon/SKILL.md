---
name: redteam-recon
description: "End-to-end red-team recon: replicate websites/apps/APIs locally, map routing, run Kali + Nova scans, produce bug-hunt reports."
version: 1.0.0
author: Mantra Forge
license: MIT
platforms: [linux]
metadata:
  hermes:
    tags: [redteam, recon, bug-bounty, clone, api, routing, database, security, pentest]
    category: research
    requires_toolsets: [browser, terminal, mcp]
    related_skills:
      - security-audit
      - bruteforce-ai
      - brutespray
      - kali-pentest
      - nova-arsenal
      - clone-pipeline
      - site-clone
      - clone-verify
      - chronus
prerequisites:
  commands: [node, python3, bash, nmap]
  env: [HERMES_HOME, HERMES_CWD]
---

# Red-Team Recon — Clone, Map, Hunt

Orchestrates **website/app replication** + **API/routing discovery** + **offensive tooling** (Kali MCP + Nova-Arsenal) for authorized bug hunting.

## ⚠️ Scope first

Before any step, confirm:

- Written authorization (domain, IPs, date range)
- Rules of engagement (no DoS, no prod data exfiltration)
- Out-of-scope list (e.g. third-party CDNs, payment gateways)

Refuse if scope is unclear.

## Install stack

```bash
cd /opt/mantra-forge
sudo bash scripts/install-hermes-clone-skills.sh      # clone + verify MCP
sudo bash scripts/install-hermes-security-arsenal.sh  # kali + nova skills
systemctl restart hermes-gateway
```

## Master workflow

```
┌─────────────────────────────────────────────────────────────────┐
│ 1. CAPTURE & REPLICATE (authorized target)                      │
│    site-clone  → DESIGN.md, routes.json, screenshots            │
│    clone-pipeline (B) → Vite/React local replica (:3230)          │
├─────────────────────────────────────────────────────────────────┤
│ 2. MAP ROUTING & APIs                                           │
│    routes.json — REST, GraphQL, WebSocket from capture          │
│    mcp_chronus_* — live network / HAR (in-scope only)           │
│    mcp_tapsite_* — audit, diff_pages                            │
├─────────────────────────────────────────────────────────────────┤
│ 3. ACTIVE RECON (Kali MCP)                                      │
│    nmap -sV, gobuster, nikto, enum4linux                       │
├─────────────────────────────────────────────────────────────────┤
│ 4. DEEP HUNT (Nova-Arsenal)                                     │
│    osint_investigate, burp_scan, sqlmap_scan, swarm_scan        │
│    cve_lookup for versions found in step 1–3                    │
├─────────────────────────────────────────────────────────────────┤
│ 5. REPORT                                                       │
│    ~/projects/security-runs/<slug>/REPORT.md                    │
│    severity, repro, affected routes, remediation                │
└─────────────────────────────────────────────────────────────────┘
```

## Output directory layout

```bash
SLUG="acme-staging"
RUN="$HERMES_CWD/security-runs/${SLUG}"
mkdir -p "$RUN"/{nmap,burp,nova,clone}
```

| Artifact | Source |
|----------|--------|
| `clone/routes.json` | site-clone |
| `clone/DESIGN.md` | site-clone |
| `clone/vite-run/` | clone-pipeline |
| `nmap/*.xml` | Kali MCP nmap |
| `nova/swarm.json` | Nova swarm_scan |
| `REPORT.md` | Hermes synthesis |

## Phase details

### Phase 1 — Replicate application

**Goal:** Offline copy for safe UI/API analysis without hammering production.

```bash
# Reference pack (fast)
# → site-clone skill on target URL

# Full Vite replica (Pipeline B)
bash "$HERMES_HOME/scripts/hermes-pipeline-b.sh" "https://TARGET" "$SLUG"
```

Extract from `routes.json`:

- REST base paths, GraphQL endpoint, WebSocket URLs
- Auth flows (login, OAuth callbacks)
- Static asset CDN patterns

### Phase 2 — Database & backend hints

Hermes cannot clone live databases. Infer schema from:

- GraphQL introspection (if enabled on **authorized** staging)
- API responses in chronus HAR captures
- `DESIGN.md` stack tags (PostgreSQL, Supabase, etc.)

For **authorized** API testing only:

- Nova `sqlmap_scan` on parameterized endpoints from `routes.json`
- Never run destructive SQL on production

### Phase 3 — Kali MCP scans

Use **kali-pentest** skill. Example sequence:

1. `nmap -sV -p- <host>` → service versions
2. `gobuster dir -u https://target -w common.txt`
3. `nikto -h https://target` (if in scope)

Save all output under `$RUN/nmap/`.

### Phase 4 — Nova deep scan

Use **nova-arsenal** skill:

```text
swarm_scan → parallel recon agents
burp_scan → web vuln pass
osint_investigate → subdomain/email intel (external assets in scope)
cve_lookup → version → CVE mapping
compliance_check → optional client deliverable
```

### Phase 5 — Pentest-mode (optional, explicit authorization)

If operator sends **`pentest-mode`**:

1. **brutespray** on `nmap/*.gnmap` — SSH, RDP, SMB, DB ports
2. **bruteforce-ai** on login URLs from `routes.json` — prefer local clone `:3230`
3. Document recovery URLs (`/forgot-password`) — map only unless scope includes recovery test

See `docs/ops/HERMES_PENTEST_TOOLS.md`.

### Phase 6 — Report template

Write `$RUN/REPORT.md`:

```markdown
# Security assessment — <target>
Date: YYYY-MM-DD | Scope: <ref> | Operator: Hermes

## Executive summary
## Assets mapped (routes, ports, services)
## Findings (Critical / High / Medium / Low)
## Clone fidelity (webcloner % if applicable)
## Remediation priorities
## Raw artifacts path
```

## Tool routing cheat sheet

| User intent | Primary skill | MCP / tool |
|-------------|---------------|------------|
| Clone website | clone-pipeline | web-clone, pixel-perfect |
| Map APIs | site-clone | chronus, routes.json |
| Port scan | kali-pentest | mcp_kali_* nmap |
| Dir brute | kali-pentest | gobuster, dirb |
| Web vulns | nova-arsenal | burp_scan, swarm_scan |
| SQLi | kali-pentest / nova | sqlmap |
| OSINT domain | nova-arsenal | osint_investigate |
| Pixel QA clone | clone-verify | webcloner, tapsite diff |
| CTF | kali-pentest / nova | ctf_solve |

## VPS constraints (3.6 GB RAM)

- **One** Playwright job + **one** heavy scan at a time
- Run Kali MCP server on **separate Kali VM** (SSH tunnel)
- Nova docker compose: start `llm` + `sandbox` only when needed

## References

- Kali MCP: https://gitlab.com/kalilinux/packages/mcp-kali-server
- Nova-Arsenal: https://github.com/Informant254/Nova-arsenal
- Clone pipeline: `docs/ops/HERMES_CLONE_PIPELINE.md`
- Full ops: `docs/ops/HERMES_SECURITY_ARSENAL.md`
