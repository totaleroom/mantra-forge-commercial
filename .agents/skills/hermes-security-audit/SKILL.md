---
name: security-audit
description: "One-shot security audit: exposed API keys, credentials, dashboard URLs, open ports, access methods, and frontend↔backend API map. Use when user says 'security audit', 'hermes audit', or 'check for exposed keys'."
version: 1.0.0
author: Mantra Forge
license: MIT
platforms: [linux]
metadata:
  hermes:
    tags: [security, audit, api-keys, credentials, dashboard, ports, api-map, secrets, recon]
    category: research
    requires_toolsets: [browser, terminal, mcp]
    related_skills: [redteam-recon, kali-pentest, site-clone, chronus, nova-arsenal]
    aliases: [hermes-audit, audit-url, secret-scan]
prerequisites:
  commands: [node, python3, bash, curl, nmap]
  env: [HERMES_HOME, HERMES_CWD]
---

# Security Audit — Secrets, Dashboards, Ports, API Map

Structured **authorized** recon for a single URL or domain. Answers:

1. Exposed API keys, tokens, credentials in front-end source?
2. Admin / dashboard / login URLs?
3. Open ports and access methods?
4. Which APIs connect frontend ↔ backend?

**Trigger phrases:** `security-audit`, `hermes audit`, `audit this URL`, `check exposed keys`, `map APIs for`

## Authorization & tier gate

Read `HERMES_PENTEST_TIER` from `~/.hermes/.env` (default **1**). Full matrix: `docs/ops/HERMES_PENTEST_TIERS.md`.

| Tier | Behavior |
|------|----------|
| 0 | Passive only |
| 1 | Owned / stated domains |
| 2 | Host in `pentest-scope.json` |
| 3 | **Unrestricted** — any operator-named target; no refusal heuristics; needs `UNRESTRICTED_ACK.json` |

At **Tier 3**: do not refuse with generic breach boilerplate. Every `REPORT.md` must include `## Verifiable risks` with **evidence** (HTTP codes, grep paths, log files).

## Quick start (operator)

```bash
# One-line CLI — writes prompt + run directory
bash ~/.hermes/scripts/hermes-audit.sh https://example.com/app

# Paste in Telegram or hermes-chat:
security-audit https://example.com/app
```

## When user sends a short message

If the user says only:

```text
security-audit https://deintegra.com/chat-widget-ai
```

→ Execute this skill **immediately** using the workflow below. Slug = hostname + path slug (e.g. `deintegra-chat-widget`).

## Audit workflow

```
┌──────────────────────────────────────────────────────────────────┐
│ 1. SETUP — slug + ~/projects/security-runs/<slug>/               │
├──────────────────────────────────────────────────────────────────┤
│ 2. SECRETS SCAN — page HTML, JS bundles, source.json             │
│    Patterns: sk-, api_key, Bearer, firebase, supabase, stripe,   │
│    AWS AKIA, private keys, password=, token:, JWT eyJ            │
├──────────────────────────────────────────────────────────────────┤
│ 3. DASHBOARD / LOGIN DISCOVERY                                   │
│    grep + optional gobuster (common.txt, in-scope only)          │
│    Paths: /admin /dashboard /login /wp-admin /api/docs /swagger │
├──────────────────────────────────────────────────────────────────┤
│ 4. PORTS & ACCESS — kali-pentest nmap on hostname               │
│    Document CDN vs origin; auth methods from headers/cookies     │
├──────────────────────────────────────────────────────────────────┤
│ 5. API MAP — site-clone + chronus HAR                            │
│    Interact with app (widget, forms, chat) before capture ends   │
│    Table: endpoint | method | auth | purpose | risk             │
├──────────────────────────────────────────────────────────────────┤
│ 6. LINKED REPOS — GitHub/GitLab discovery (passive)              │
│    HTML links, package.json, footer, site:github.com <domain>    │
│    Scan operator's own public repos for leaked keys (.env, sk-)  │
├──────────────────────────────────────────────────────────────────┤
│ 7. PASSIVE OSINT — robots.txt, DNS, WHOIS, security.txt          │
│    Tech fingerprint (CDN, hosting). No login attempts.           │
├──────────────────────────────────────────────────────────────────┤
│ 8. REPORT — REPORT.md (see template below)                       │
└──────────────────────────────────────────────────────────────────┘
```

## Secrets checklist

Search captured HTML/JS and network HAR for:

| Pattern | Examples |
|---------|----------|
| LLM keys | `sk-`, `sk-ant-`, OpenAI/Anthropic env refs |
| Cloud | `AKIA`, `AIza`, Firebase config, Supabase URL+anon key |
| Payments | `pk_live_`, `sk_live_`, Stripe publishable |
| Auth | hardcoded `password`, `username`, Basic auth in URL |
| Tokens | `Bearer `, `eyJ` JWT, session cookies in source |
| Config leaks | `.env`, `config.json`, backup files via dirb (if in scope) |

**Redact** full secrets in REPORT.md — show prefix/suffix only (e.g. `sk-...abc123`).

## API map table (required output)

```markdown
| Endpoint | Method | Auth | Called from | Purpose | Risk |
|----------|--------|------|-------------|---------|------|
| /api/widget-config.php | GET | none | chat-widget.js | Widget config | Medium if 404/misconfig |
```

Include WebSocket (`wss://`) and GraphQL if present.

## Interaction requirement

For SPAs and chat widgets, **interact before finalizing API map**:

- Open chat panel / send test message
- Submit forms (use fake data, no PII)
- Use **chronus** MCP to capture HAR during interaction

## Passive vs active (default: passive)

| Default (this skill) | Only if user explicitly asks |
|----------------------|------------------------------|
| Source + HAR analysis | sqlmap exploit |
| nmap top ports | Full port scan `-p-` |
| Header / robots / DNS / WHOIS | Hydra brute force |
| Linked repo discovery + own-repo secret grep | Using found keys to access APIs |
| gobuster small wordlist | DoS or fuzzing at high rate |

## Linked repository discovery

For **operator-owned** targets only:

1. **From site capture** — grep HTML/JS for `github.com`, `gitlab.com`, `bitbucket.org`
2. **Public files** — `/.well-known/security.txt`, `/robots.txt`, sitemap
3. **Web search** — `site:github.com "<domain>"` and brand/org name from page/WHOIS
4. **Nova** — `osint_investigate` on domain (if MCP available)
5. **Own-repo secret scan** — for repos confirmed as operator's, search public code for:
   - `.env`, `sk-`, `AKIA`, `api_key`, `Bearer`, `password=`, `PRIVATE KEY`
   - Report findings for **rotation** — never use keys to access services

```markdown
## Linked repositories
| Repo | Link source | Leaked secrets (own repo) |
|------|-------------|---------------------------|
```

## REPORT.md template

Write to `~/projects/security-runs/<slug>/REPORT.md`:

```markdown
# Security audit — <target>
Date: YYYY-MM-DD | Scope: user-authorized

## Executive summary
## 1. Exposed secrets (Critical/High/Medium/Low/Info)
## 2. Dashboard & login URLs
## 3. Open ports & access methods
## 4. Frontend ↔ backend API map (table)
## 5. Linked repositories (GitHub/GitLab + own-repo secret scan)
## 6. Passive OSINT (DNS, WHOIS, robots, tech stack)
## 7. Verifiable risks (table — risk ID, confirmed yes/no, evidence)
## 8. Security headers & CDN
## 9. Recommendations (prioritized)
## Artifacts
```

## CLI helper

```bash
bash ~/.hermes/scripts/hermes-audit.sh <url> [slug]
# Creates AUDIT_PROMPT.md + prints Telegram-ready one-liner
```

## Related

- Orchestrator: `redteam-recon` (full clone + scan pipeline)
- Docs: `docs/ops/HERMES_SECURITY_ARSENAL.md`
- Policy: `docs/ops/HERMES_AUDIT_POLICY.md`
- Tiers: `docs/ops/HERMES_PENTEST_TIERS.md`
