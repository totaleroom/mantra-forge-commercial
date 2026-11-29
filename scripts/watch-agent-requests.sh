#!/usr/bin/env bash
# Watcher: polls node_modules/.agents/ for new request_*.json files and logs them.
# Tracks seen IDs in a state file so we only log each request once.
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WATCH_DIR="$ROOT/node_modules/.agents"
SEEN_FILE="${TMPDIR:-/tmp}/mantra-watcher-seen.txt"
LOG_FILE="${TMPDIR:-/tmp}/mantra-watcher.log"
mkdir -p "$WATCH_DIR"
: > "$SEEN_FILE"
: > "$LOG_FILE"
echo "[watcher] started — watching $WATCH_DIR" | tee -a "$LOG_FILE"
while true; do
  for f in "$WATCH_DIR"/request_*.json; do
    [ -e "$f" ] || continue
    id=$(basename "$f" .json)
    if ! grep -qx "$id" "$SEEN_FILE" 2>/dev/null; then
      echo "$id" >> "$SEEN_FILE"
      ts=$(date -u +%H:%M:%S)
      echo "[$ts] NEW_REQUEST $id" | tee -a "$LOG_FILE"
    fi
  done
  sleep 1
done
