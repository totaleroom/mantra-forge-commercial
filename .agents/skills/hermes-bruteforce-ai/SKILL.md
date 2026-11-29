---
name: bruteforce-ai
description: "BruteForceAI — LLM-powered login form analysis and authorized credential testing (Playwright). Requires explicit pentest-mode on operator-owned targets."
version: 1.0.0
author: Mantra Forge
license: MIT
platforms: [linux]
metadata:
  hermes:
    tags: [security, pentest, login, bruteforce, playwright, llm, recovery, redteam]
    category: research
    requires_toolsets: [browser, terminal]
    related_skills: [security-audit, redteam-recon, brutespray, site-clone, kali-pentest]
    references:
      - https://github.com/MorDavid/BruteForceAI
prerequisites:
  commands: [python3, playwright]
  env: [HERMES_HOME, HERMES_CWD]
---

# BruteForceAI — Authorized Login Pentest

[BruteForceAI](https://github.com/MorDavid/BruteForceAI) uses LLM analysis (Ollama/Groq) to discover login form selectors, then runs controlled brute-force or password-spray against **authorized** login pages.

## ⚠️ Pentest-mode only

Use **only** when the operator explicitly enables pentest:

- `pentest-mode` + operator owns the target, OR
- Written authorization for bug bounty / staging / local clone login URL

**Never** run on third-party production without scope. **Never** on Mantra Forge production without superadmin order.

Default `security-audit` stays **passive** — invoke this skill only when user asks for **login testing**, **recovery flow test**, or **pentest-mode**.

## Install

```bash
cd /opt/mantra-forge
sudo bash scripts/install-hermes-security-arsenal.sh
```

Tool path: `~/.hermes/tools/BruteForceAI/`  
Venv: `~/.hermes/tools/BruteForceAI/.venv`

## Workflow

### 1. Discover login surface (passive first)

- `security-audit` or `site-clone` → find `/login`, `/admin`, `/wp-login.php`, OAuth callbacks
- `clone-pipeline` → local replica login page for safer testing when possible

### 2. Stage 1 — LLM form analysis

```bash
cd ~/.hermes/tools/BruteForceAI
. .venv/bin/activate
python BruteForceAI.py analyze \
  --urls ~/projects/security-runs/<slug>/login-urls.txt \
  --llm-provider ollama \
  --llm-model llama3.2:3b \
  --skip-version-check
```

Or Groq (BYOK in operator `.env`, never commit keys):

```bash
python BruteForceAI.py analyze --urls login-urls.txt --llm-provider groq --llm-api-key "$GROQ_API_KEY"
```

### 3. Stage 2 — Authorized attack (low rate)

```bash
python BruteForceAI.py attack \
  --urls login-urls.txt \
  --usernames ~/projects/security-runs/<slug>/users.txt \
  --passwords ~/projects/security-runs/<slug>/passwords-small.txt \
  --threads 3 \
  --delay 10 \
  --jitter 3 \
  --mode passwordspray \
  --success-exit \
  --output ~/projects/security-runs/<slug>/bruteforce-ai/results.txt \
  --skip-version-check
```

Save SQLite log: `bruteforce.db` → copy to run dir.

### 4. Recovery / account flows

If scope includes password recovery:

- Map `/forgot-password`, `/reset`, `/recover` via `site-clone` + chronus
- Document token reset behavior (no mass enumeration)
- BruteForceAI **login only** — do not automate recovery abuse without explicit scope

## When user asks

- "pentest-mode login on **my** staging admin"
- "test default credentials on **local clone** login"
- "BruteForceAI analyze login form at …"
- "password spray authorized scope …"

→ Use **bruteforce-ai**. Refuse generic "hack this site" without ownership.

## LLM setup

| Provider | Setup |
|----------|--------|
| Ollama (local) | `ollama pull llama3.2:3b` on pentest host |
| Groq (cloud) | Operator sets `GROQ_API_KEY` in `~/.hermes/.env` |

## Integration with clone stack

```
site-clone → login URLs in routes.json
clone-pipeline → test against http://127.0.0.1:3230/login (local)
BruteForceAI analyze → attack on local/staging only
```

## Output

`~/projects/security-runs/<slug>/bruteforce-ai/`:
- `results.txt`, `bruteforce.db`, analysis JSON

## Legal

Educational / authorized testing only per upstream license. Report findings in REPORT.md — do not exfiltrate live creds to Uteke.

## Docs

- `docs/ops/HERMES_PENTEST_TOOLS.md`
- Upstream: https://github.com/MorDavid/BruteForceAI
