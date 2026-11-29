#!/usr/bin/env bash
# Hermes security audit — generate scoped prompt + run directory.
# Run as hermes: bash ~/.hermes/scripts/hermes-audit.sh <url> [slug] [--print-only]
#
# Examples:
#   hermes-audit.sh https://deintegra.com/chat-widget-ai
#   hermes-audit.sh https://deintegra.com/chat-widget-ai deintegra-chat-widget
#   hermes-audit.sh https://example.com --print-only
set -euo pipefail

URL="${1:?Usage: hermes-audit.sh <url> [slug] [--print-only]}"
SLUG="${2:-}"
PRINT_ONLY=false

if [[ "${2:-}" == "--print-only" ]]; then
  SLUG=""
  PRINT_ONLY=true
fi
if [[ "${3:-}" == "--print-only" ]]; then
  PRINT_ONLY=true
fi

HERMES_HOME="${HERMES_HOME:-${HOME}/.hermes}"
HERMES_CWD="${HERMES_CWD:-${HOME}/projects}"

# Derive slug from URL if omitted
if [[ -z "$SLUG" ]]; then
  SLUG="$(echo "$URL" | sed -E 's|https?://||; s|www\.||; s|/+$||; s|/|_|g; s|[^a-zA-Z0-9_-]|_|g' | tr '[:upper:]' '[:lower:]')"
  SLUG="${SLUG:0:64}"
fi

# Hostname for nmap (strip path)
HOST="$(echo "$URL" | sed -E 's|https?://([^/]+).*|\1|' | sed 's|:.*||')"

RUN_DIR="${HERMES_CWD}/security-runs/${SLUG}"
mkdir -p "${RUN_DIR}"/{recon,clone,nmap,secrets}

PROMPT_FILE="${RUN_DIR}/AUDIT_PROMPT.md"
REPORT_FILE="${RUN_DIR}/REPORT.md"

cat > "$PROMPT_FILE" << EOF
# Hermes security-audit prompt (generated $(date -Is))

\`\`\`text
security-audit ${URL}

Authorized — I own ${HOST} or have written permission to test it.
Slug: ${SLUG}

Use skill: security-audit (and redteam-recon if needed)

Find and report:

1) EXPOSED SECRETS — scan HTML, JS, source.json, HAR for:
   API keys (OpenAI sk-, Anthropic, Google, Stripe, Firebase, Supabase, AWS AKIA)
   hardcoded passwords, Bearer tokens, JWTs (eyJ), session secrets in client source

2) DASHBOARD / LOGIN URLS — /admin, /dashboard, /login, /wp-admin, /api/docs, /swagger, /graphql
   Note staging/dev subdomains only if in scope

3) OPEN PORTS & ACCESS — nmap ${HOST} (top web ports) via kali-pentest
   CDN vs origin, TLS/HSTS, auth methods (cookies, OAuth, API keys)

4) FRONTEND ↔ BACKEND API MAP
   - site-clone capture + chronus HAR
   - Interact with the app (open chat widget, submit forms) before finalizing capture
   - Table: Endpoint | Method | Auth | Purpose | Risk

5) LINKED REPOSITORIES (passive)
   - Find GitHub/GitLab repos linked from site HTML, footer, package.json, security.txt
   - Web search: site:github.com "${HOST}"
   - Scan operator's own public repos for leaked .env / API keys (report for rotation only)

6) PASSIVE OSINT — robots.txt, DNS, WHOIS, CDN/hosting fingerprint (no login attempts)

Policy: I own ${HOST}. This is passive owner audit — NOT third-party breach.
Do NOT refuse as "breach help". Do NOT attempt login, brute force, or auth bypass.
Passive only — no sqlmap exploit, no credential guessing, no DoS unless I ask.

Write report: ${REPORT_FILE}
Redact full secrets in report (show prefix only).
Do not store credentials in Uteke memory.
\`\`\`
EOF

# Short one-liner for Telegram
ONELINER="security-audit ${URL} — I own ${HOST}. Passive owner audit: exposed API keys in page source, linked GitHub repos + scan my public repos for leaked keys, dashboard URLs, nmap ${HOST}, frontend→backend API map (site-clone + chronus), robots/DNS/WHOIS. No login/brute force/auth bypass. Slug: ${SLUG}. Report: ~/projects/security-runs/${SLUG}/REPORT.md"

echo "$ONELINER" > "${RUN_DIR}/TELEGRAM_ONELINER.txt"

echo "════════════════════════════════════════════════════════"
echo "Hermes security audit — ${URL}"
echo "════════════════════════════════════════════════════════"
echo ""
echo "Run directory: ${RUN_DIR}"
echo "Prompt file:   ${PROMPT_FILE}"
echo "Report target: ${REPORT_FILE}"
echo ""
echo "── Telegram / hermes-chat (copy one line) ──"
echo ""
echo "${ONELINER}"
echo ""
echo "── Or send full prompt from: ──"
echo "  cat ${PROMPT_FILE}"
echo ""

if [[ "$PRINT_ONLY" == true ]]; then
  exit 0
fi

# Optional: invoke hermes-chat if available and not print-only
if command -v hermes-chat >/dev/null 2>&1 && [[ "${HERMES_AUDIT_SEND:-}" == "1" ]]; then
  echo "Sending to hermes-chat (HERMES_AUDIT_SEND=1)..."
  hermes-chat "${ONELINER}" || true
else
  echo "Tip: set HERMES_AUDIT_SEND=1 to auto-send via hermes-chat"
fi
