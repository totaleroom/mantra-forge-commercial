#!/usr/bin/env bash
# Run brutespray on authorized nmap gnmap/xml output.
# Usage: hermes-brutespray.sh --gnmap <file> --slug <slug> [--spray] [--host ssh://IP:22]
set -euo pipefail

HERMES_HOME="${HERMES_HOME:-${HOME}/.hermes}"
HERMES_CWD="${HERMES_CWD:-${HOME}/projects}"
BRUTESPRAY="${HERMES_HOME}/tools/bin/brutespray"
GNMAP=""
SLUG=""
SPRAY=false
HOST=""
COMBO=""
USER_FILE=""
PASS_FILE=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --gnmap) GNMAP="$2"; shift 2 ;;
    --slug) SLUG="$2"; shift 2 ;;
    --spray) SPRAY=true; shift ;;
    --host) HOST="$2"; shift 2 ;;
    --combo|-C) COMBO="$2"; shift 2 ;;
    --users) USER_FILE="$2"; shift 2 ;;
    --passwords) PASS_FILE="$2"; shift 2 ;;
    -h|--help)
      echo "Usage: hermes-brutespray.sh --gnmap <file.gnmap> --slug <name> [--spray]"
      echo "   or: hermes-brutespray.sh --host ssh://IP:22 --slug <name> -C user:pass"
      exit 0
      ;;
    *) echo "Unknown arg: $1"; exit 1 ;;
  esac
done

[[ -x "$BRUTESPRAY" ]] || { echo "brutespray not found at $BRUTESPRAY — run install-hermes-security-arsenal.sh"; exit 1; }
[[ -n "$SLUG" ]] || { echo "--slug required"; exit 1; }

OUT="${HERMES_CWD}/security-runs/${SLUG}/brutespray"
mkdir -p "$OUT"
LOG="${OUT}/brutespray-$(date +%Y%m%d-%H%M%S).log"

echo "=== brutespray pentest-mode $(date -Is) slug=$SLUG ===" | tee -a "$LOG"
echo "⚠️  Authorized targets only" | tee -a "$LOG"

ARGS=()
if [[ -n "$HOST" ]]; then
  ARGS+=(-H "$HOST")
elif [[ -n "$GNMAP" ]]; then
  [[ -f "$GNMAP" ]] || { echo "gnmap not found: $GNMAP"; exit 1; }
  ARGS+=(-f "$GNMAP")
else
  echo "Provide --gnmap or --host"; exit 1
fi

if [[ -n "$COMBO" ]]; then
  ARGS+=(-C "$COMBO")
else
  USER_FILE="${USER_FILE:-${HERMES_HOME}/tools/brutespray/wordlists/users-small.txt}"
  PASS_FILE="${PASS_FILE:-${HERMES_HOME}/tools/brutespray/wordlists/passwords-small.txt}"
  ARGS+=(-u "$USER_FILE" -p "$PASS_FILE")
fi

if [[ "$SPRAY" == true ]]; then
  ARGS+=(--spray --spray-delay 30)
fi

set -x
"$BRUTESPRAY" "${ARGS[@]}" 2>&1 | tee -a "$LOG"
set +x

echo "Log: $LOG"
