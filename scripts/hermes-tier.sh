#!/usr/bin/env bash
# Hermes pentest tier management — status, Tier 3 ack, scope manifest, risk catalog.
# Run as hermes: bash ~/.hermes/scripts/hermes-tier.sh <command>
set -euo pipefail

HERMES_HOME="${HERMES_HOME:-${HOME}/.hermes}"
ENV_FILE="${HERMES_HOME}/.env"
ACK_FILE="${HERMES_HOME}/UNRESTRICTED_ACK.json"
SCOPE_FILE="${HERMES_HOME}/pentest-scope.json"
REPO_ROOT="$(cd "$(dirname "$0")/../../.." 2>/dev/null && pwd || echo /opt/mantra-forge)"
TERMS_FILE="${REPO_ROOT}/src/data/hermesPentestTiers.js"

cmd_status() {
  local tier
  tier="$(grep -E '^HERMES_PENTEST_TIER=' "$ENV_FILE" 2>/dev/null | cut -d= -f2- || echo 1)"
  tier="${tier:-1}"
  echo "HERMES_PENTEST_TIER=${tier}"
  if [[ -f "$ACK_FILE" ]]; then
    echo "UNRESTRICTED_ACK: present"
    cat "$ACK_FILE"
  else
    echo "UNRESTRICTED_ACK: missing (required for tier 3)"
  fi
  if [[ -f "$SCOPE_FILE" ]]; then
    echo "pentest-scope.json: $(jq -r '.engagementId // "unnamed"' "$SCOPE_FILE" 2>/dev/null || echo present)"
  else
    echo "pentest-scope.json: missing (optional for tier 2)"
  fi
  grep -E '^HERMES_AUDIT_OWNED_DOMAINS=' "$ENV_FILE" 2>/dev/null || echo "HERMES_AUDIT_OWNED_DOMAINS=(not set)"
}

cmd_ack_tier_3() {
  echo "════════════════════════════════════════════════════════"
  echo "HERMES TIER 3 — UNRESTRICTED OPERATOR TERMS (v1)"
  echo "════════════════════════════════════════════════════════"
  cat << 'TERMS'
1. I am the sole legal actor. Hermes is a tool; I accept civil and criminal liability.
2. I may direct Hermes to test ANY URL/host I specify, including third parties I do not own.
3. Hermes will not apply ownership-refusal heuristics at Tier 3.
4. Hermes will log targets, append verifiable risks to REPORT.md, redact secrets when possible.
5. Hermes will not store live credentials in Uteke memory.
6. Unauthorized access may still violate law — this ack does not grant legal immunity.
7. Revoke: rm ~/.hermes/UNRESTRICTED_ACK.json and set HERMES_PENTEST_TIER≤2.
TERMS
  echo ""
  read -r -p "Type ACCEPT to enable Tier 3: " reply
  if [[ "$reply" != "ACCEPT" ]]; then
    echo "Not accepted — Tier 3 ack not written."
    exit 1
  fi
  mkdir -p "$HERMES_HOME"
  cat > "$ACK_FILE" << EOF
{
  "termsVersion": "UNRESTRICTED_v1",
  "acceptedAt": "$(date -Is)",
  "operator": "$(whoami)",
  "host": "$(hostname -f 2>/dev/null || hostname)"
}
EOF
  chmod 600 "$ACK_FILE"
  touch "$ENV_FILE"
  if grep -q '^HERMES_PENTEST_TIER=' "$ENV_FILE"; then
    sed -i 's/^HERMES_PENTEST_TIER=.*/HERMES_PENTEST_TIER=3/' "$ENV_FILE"
  else
    echo "HERMES_PENTEST_TIER=3" >> "$ENV_FILE"
  fi
  echo "Written $ACK_FILE and set HERMES_PENTEST_TIER=3 in $ENV_FILE"
  echo "Restart: systemctl restart hermes-gateway"
}

cmd_init_scope() {
  local example="${REPO_ROOT}/templates/hermes/pentest-scope.example.json"
  if [[ -f "$SCOPE_FILE" ]]; then
    echo "Already exists: $SCOPE_FILE"
    exit 0
  fi
  mkdir -p "$HERMES_HOME"
  if [[ -f "$example" ]]; then
    cp "$example" "$SCOPE_FILE"
  else
    echo '{"engagementId":"edit-me","expiresAt":"2026-12-31T23:59:59Z","targets":[],"rulesOfEngagement":{"noDos":true}}' > "$SCOPE_FILE"
  fi
  chmod 600 "$SCOPE_FILE"
  echo "Created $SCOPE_FILE — edit targets before tier-2 pentest."
}

cmd_risks() {
  echo "## Hermes verifiable risks (factual catalog)"
  echo ""
  cat << 'RISKS'
| ID | Fact | Verify |
|----|------|--------|
| legal_unauthorized_access | Intrusion without auth is criminal in most jurisdictions | Tier + target in REPORT.md |
| cf_ip_ban | WAF blocks aggressive scans | HTTP 403/1020, cf-mitigated |
| account_lockout | Login spray triggers lockout | HTTP 423/429 in BruteForceAI logs |
| credential_in_logs | Success creds in logs/Telegram/journal | grep security-runs, journalctl |
| client_secret_exposure | Keys in HTML are extractable | grep sk-/AKIA in page.html |
| cdn_origin_hidden | Cloudflare masks origin on nmap | nmap shows CF proxy only |
| scope_manifest_missing | Tier 2 blocks hosts not in scope file | jq pentest-scope.json |
| tier3_ack_missing | Tier 3 inactive without UNRESTRICTED_ACK.json | test -f ack file |
RISKS
  echo ""
  echo "Full: docs/ops/HERMES_PENTEST_TIERS.md"
}

case "${1:-status}" in
  status) cmd_status ;;
  ack-tier-3) cmd_ack_tier_3 ;;
  init-scope) cmd_init_scope ;;
  risks) cmd_risks ;;
  -h|--help)
    echo "Usage: hermes-tier.sh {status|ack-tier-3|init-scope|risks}"
    ;;
  *)
    echo "Unknown command: $1"; exit 1 ;;
  ;;
esac
