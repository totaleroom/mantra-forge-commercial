#!/usr/bin/env bash
# Hermes Pipeline B: URL → Playwright capture → Vite/React build → verify-clone.mjs
# Run as hermes: bash ~/.hermes/scripts/hermes-pipeline-b.sh <url> [slug]
# Example: bash hermes-pipeline-b.sh https://linear.app linear-app
set -euo pipefail

URL="${1:?Usage: hermes-pipeline-b.sh <url> [slug]}"
SLUG="${2:-$(echo "$URL" | sed -E 's|https?://||; s|www\.||; s|/.*||; s|\.|_|g')}"
HERMES_HOME="${HERMES_HOME:-$HOME/.hermes}"
HERMES_CWD="${HERMES_CWD:-$HOME/projects}"
SKILL_DIR="$HERMES_HOME/skills/web-clone"
RUN_DIR="$HERMES_CWD/site-clones/${SLUG}/vite-run"
LOG="$HERMES_CWD/site-clones/${SLUG}/pipeline-b.log"
PREVIEW_PORT="${PREVIEW_PORT:-3230}"

mkdir -p "$(dirname "$LOG")"
exec > >(tee -a "$LOG") 2>&1
echo "=== Pipeline B start $(date -Is) url=$URL slug=$SLUG ==="

fuser -k "${PREVIEW_PORT}/tcp" 2>/dev/null || true

cd "$SKILL_DIR"
[[ -f setup.sh ]] && sh setup.sh

echo "[1/6] prepare-clone"
node scripts/prepare-clone.mjs "$URL" \
  --run-dir "$RUN_DIR" \
  --viewports desktop=1440x1200,tablet=768x1024,mobile=390x844 \
  --wait "${CLONE_WAIT_MS:-4000}"

echo "[2/6] create-contracts"
node scripts/create-contracts.mjs \
  --source "$RUN_DIR/source.json" --out "$RUN_DIR/contracts"

echo "[3/6] assemble-vite-app"
node scripts/assemble-vite-app.mjs \
  --run-dir "$RUN_DIR" --output "$RUN_DIR/app" --project-name "$SLUG"

echo "[4/6] npm install + build"
cd "$RUN_DIR/app"
npm install --no-audit --no-fund
npm run build

echo "[5/6] preview server :${PREVIEW_PORT}"
fuser -k "${PREVIEW_PORT}/tcp" 2>/dev/null || true
nohup npm run preview -- --host 127.0.0.1 --port "$PREVIEW_PORT" > "$RUN_DIR/preview.log" 2>&1 &
for _ in $(seq 1 60); do
  if curl -sf "http://127.0.0.1:${PREVIEW_PORT}/" >/dev/null 2>&1; then
    echo "preview server up"
    break
  fi
  sleep 2
done

echo "[6/6] verify-clone"
cd "$SKILL_DIR"
set +e
node scripts/verify-clone.mjs \
  --run-dir "$RUN_DIR" \
  --app-url "http://127.0.0.1:${PREVIEW_PORT}" \
  --out "$RUN_DIR/verification" \
  --viewports all --motion
VERIFY_EXIT=$?
set -e

echo "[cross-check] webcloner compare"
WEBCLONER="$HERMES_HOME/tools/webcloner"
if [[ -f "$WEBCLONER/scripts/compare.mjs" ]]; then
  cd "$WEBCLONER"
  node scripts/compare.mjs "$URL" "http://127.0.0.1:${PREVIEW_PORT}" --threshold 5 || true
fi

if [[ "$VERIFY_EXIT" -eq 0 ]]; then
  echo "=== Pipeline B PASS $(date -Is) ==="
else
  echo "=== Pipeline B verify-clone FAIL (see $RUN_DIR/verification/report.json) $(date -Is) ==="
  python3 - << PY || true
import json
r = json.load(open("$RUN_DIR/verification/report.json"))
print("passed:", r.get("passed"))
for vp in r.get("viewports", []):
    n = vp["viewport"]["name"]
    v = vp.get("visual", {})
    print(f"  {n}: vp_passed={vp.get('passed')} first={v.get('first_viewport_mismatch',0)*100:.2f}% full={v.get('full_page_mismatch',0)*100:.3f}%")
PY
  exit "$VERIFY_EXIT"
fi
