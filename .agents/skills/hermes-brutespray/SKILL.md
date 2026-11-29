---
name: brutespray
description: "Brutespray — parallel default-credential testing on nmap-discovered services (SSH, FTP, RDP, SMB, MySQL, HTTP, 40+ protocols). Requires pentest-mode on authorized targets."
version: 1.0.0
author: Mantra Forge
license: MIT
platforms: [linux]
metadata:
  hermes:
    tags: [security, pentest, bruteforce, nmap, credentials, ssh, rdp, smb, redteam]
    category: research
    requires_toolsets: [terminal, mcp]
    related_skills: [kali-pentest, bruteforce-ai, redteam-recon, security-audit]
    references:
      - https://github.com/x90skysn3k/brutespray
prerequisites:
  commands: [brutespray, nmap]
  env: [HERMES_HOME, HERMES_CWD]
---

# Brutespray — Service Credential Testing

[Brutespray](https://github.com/x90skysn3k/brutespray) brute-forces default credentials on services discovered by Nmap (GNMAP/XML/JSON), Nessus, or direct host URLs. **40+ protocols**: SSH, FTP, RDP, SMB, MySQL, PostgreSQL, Redis, HTTP, WinRM, LDAP, etc.

## ⚠️ Pentest-mode only

Run only when operator says **`pentest-mode`** and owns the target or has written authorization.

**Not** part of default passive `security-audit`.

## Install

```bash
sudo bash scripts/install-hermes-security-arsenal.sh
```

Binary: `~/.hermes/tools/bin/brutespray` (Go release or `go install`)

## Typical workflow (after nmap)

### 1. Nmap with greppable output (Kali MCP or local)

```bash
nmap -sV -oA ~/projects/security-runs/<slug>/nmap/target <host>
```

### 2. Brutespray from gnmap

```bash
bash ~/.hermes/scripts/hermes-brutespray.sh \
  --gnmap ~/projects/security-runs/<slug>/nmap/target.gnmap \
  --slug <slug>
```

Or direct host:

```bash
brutespray -H ssh://10.0.0.1:22 -u admin -p ~/.hermes/tools/brutespray/pass-small.txt
```

### 3. Password spray (lockout-aware)

```bash
brutespray -f scan.gnmap --spray --spray-delay 30 -u users.txt -p passwords.txt
```

### 4. Reports

Output to `~/projects/security-runs/<slug>/brutespray/`:
- JSON/CSV summary
- Optional Metasploit RC / NetExec scripts

## Wrapper script

```bash
~/.hermes/scripts/hermes-brutespray.sh --gnmap <file> --slug <slug> [--spray]
```

Uses small embedded wordlists by default on authorized staging — operator can override with `--combo` or `-C user:pass`.

## When user asks

- "pentest-mode: test default creds on nmap results"
- "brutespray SSH/RDP from last scan"
- "spray passwords on discovered services (authorized staging)"

→ Use **brutespray** after **kali-pentest** nmap phase.

## vs BruteForceAI

| Tool | Best for |
|------|----------|
| **brutespray** | Network services from nmap (SSH, FTP, RDP, DB ports) |
| **bruteforce-ai** | Web login forms (LLM selector discovery + Playwright) |

Often run **both** in pentest-mode: nmap → brutespray on open services; site-clone → BruteForceAI on web login.

## vs Kali hydra (MCP)

Kali MCP includes `hydra`. Prefer **brutespray** when:
- You have gnmap/xml from nmap
- You need spray mode + resume + TUI
- You want 40+ protocol modules with one binary

## Safety defaults (Hermes)

- Max threads: low (5–10) unless operator raises
- Prefer **staging / lab IP** from scope doc
- Never spray production without explicit `pentest-mode` + rate limits
- Document all attempts in REPORT.md

## Docs

- `docs/ops/HERMES_PENTEST_TOOLS.md`
- Upstream: https://github.com/x90skysn3k/brutespray
