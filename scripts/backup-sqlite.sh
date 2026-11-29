#!/bin/bash
# Daily SQLite backup for Mantra Forge production (install via cron on VPS).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DB="${ROOT}/prisma/dev.db"
DEST_DIR="${BACKUP_DIR:-/opt/backups/mantra-forge}"
DEST="${DEST_DIR}/mantra-$(date +%F).db"

if [ ! -f "$DB" ]; then
  echo "[backup] database not found: $DB" >&2
  exit 1
fi

mkdir -p "$DEST_DIR"
chmod 700 "$DEST_DIR"
sqlite3 "$DB" ".backup \"$DEST\""
chmod 600 "$DEST"
find "$DEST_DIR" -name "mantra-*.db" -mtime +14 -delete
echo "[backup] saved $DEST ($(du -h "$DEST" | cut -f1))"
