#!/usr/bin/env bash
# Safe Hermes Agent update on VPS — preserves config, skills, MCP, cron, memories.
# Does NOT touch Mantra Forge (/opt/mantra-forge).
#
# Usage (as root):
#   sudo bash scripts/safe-hermes-update.sh
#   sudo bash scripts/safe-hermes-update.sh --check    # dry-run: show pending update only
#   sudo bash scripts/safe-hermes-update.sh --no-skills # skip Mantra skill reinstall
#
set -euo pipefail

HERMES_USER="${HERMES_USER:-hermes}"
HERMES_HOME="/home/${HERMES_USER}/.hermes"
REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
if [[ ! -f "${REPO_ROOT}/scripts/install-hermes-clone-skills.sh" ]]; then
  REPO_ROOT="/opt/mantra-forge"
fi
STAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP_DIR="${HERMES_HOME}/backups"
CHECK_ONLY=false
REINSTALL_SKILLS=true

for arg in "$@"; do
  case "$arg" in
    --check) CHECK_ONLY=true ;;
    --no-skills) REINSTALL_SKILLS=false ;;
    -h|--help)
      echo "Usage: sudo bash scripts/safe-hermes-update.sh [--check] [--no-skills]"
      exit 0
      ;;
    *) echo "Unknown arg: $arg" >&2; exit 1 ;;
  esac
done

if [[ "$(id -u)" -ne 0 ]]; then
  echo "Run as root: sudo bash $0"
  exit 1
fi

if ! id "$HERMES_USER" &>/dev/null; then
  echo "User $HERMES_USER not found"
  exit 1
fi

run_hermes() {
  su - "$HERMES_USER" -c "$*"
}

echo "================================================="
echo "Hermes safe update — ${STAMP}"
echo "Hermes home: ${HERMES_HOME}"
echo "Mantra Forge: NOT touched"
echo "================================================="

echo ""
echo "[1/7] Pre-flight"
run_hermes "hermes version"
run_hermes "hermes update --check" || true

if $CHECK_ONLY; then
  echo ""
  echo "Check-only mode — no changes made."
  exit 0
fi

echo ""
echo "[2/7] Full configuration backup"
install -d -o "$HERMES_USER" -g "$HERMES_USER" "$BACKUP_DIR"
BACKUP_ZIP="${BACKUP_DIR}/pre-update-${STAMP}.zip"
run_hermes "hermes backup -o '${BACKUP_ZIP}' -l 'pre-update-${STAMP}'"
echo "  → ${BACKUP_ZIP}"

echo ""
echo "[3/7] Critical file snapshots"
SNAP="${BACKUP_DIR}/snapshot-${STAMP}"
install -d -o "$HERMES_USER" -g "$HERMES_USER" "$SNAP"
for f in config.yaml .env SOUL.md auth.json channel_directory.json; do
  if [[ -f "${HERMES_HOME}/${f}" ]]; then
    cp -a "${HERMES_HOME}/${f}" "${SNAP}/"
    chown "$HERMES_USER:$HERMES_USER" "${SNAP}/${f}"
  fi
done
for d in memories cron skills mcp-servers tools scripts; do
  if [[ -d "${HERMES_HOME}/${d}" ]]; then
    cp -a "${HERMES_HOME}/${d}" "${SNAP}/"
    chown -R "$HERMES_USER:$HERMES_USER" "${SNAP}/${d}"
  fi
done
echo "  → ${SNAP}/"

echo ""
echo "[4/7] Enable pre-update backup in config (idempotent)"
if grep -q 'pre_update_backup: false' "${HERMES_HOME}/config.yaml" 2>/dev/null; then
  sed -i 's/pre_update_backup: false/pre_update_backup: true/' "${HERMES_HOME}/config.yaml"
  chown "$HERMES_USER:$HERMES_USER" "${HERMES_HOME}/config.yaml"
fi

echo ""
echo "[5/7] hermes update (git pull + deps, with built-in backup)"
run_hermes "hermes update --backup -y"

echo ""
echo "[6/7] Reinstall Mantra Forge Hermes skills (idempotent)"
if $REINSTALL_SKILLS && [[ -d "${REPO_ROOT}/scripts" ]]; then
  bash "${REPO_ROOT}/scripts/install-hermes-clone-skills.sh"
  bash "${REPO_ROOT}/scripts/install-hermes-security-arsenal.sh"
else
  echo "  Skipped skill reinstall"
fi

echo ""
echo "[7/7] Restart gateway + verify"
systemctl restart hermes-gateway
sleep 4

if ! systemctl is-active --quiet hermes-gateway; then
  echo "ERROR: hermes-gateway failed to start"
  journalctl -u hermes-gateway -n 30 --no-pager
  echo ""
  echo "Rollback: restore from ${BACKUP_ZIP}"
  echo "  su - hermes -c \"hermes import '${BACKUP_ZIP}'\""
  exit 1
fi

run_hermes "hermes version"
run_hermes "hermes doctor" | head -35
run_hermes "hermes mcp list" | head -20
run_hermes "hermes skills list" | head -15

echo ""
echo "================================================="
echo "Hermes update complete."
echo "Backup: ${BACKUP_ZIP}"
echo "Snapshot: ${SNAP}/"
echo "Gateway: $(systemctl is-active hermes-gateway)"
echo ""
echo "If something broke, restore:"
echo "  su - hermes -c \"hermes import '${BACKUP_ZIP}'\""
echo "  systemctl restart hermes-gateway"
echo "================================================="
