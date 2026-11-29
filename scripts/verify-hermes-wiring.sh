#!/usr/bin/env bash
# Hermes VPS wiring audit — memory, Uteke, Obsidian, skills curator, MCP stack.
# Run as root: sudo bash scripts/verify-hermes-wiring.sh
set -euo pipefail

HERMES_USER="${HERMES_USER:-hermes}"
HERMES_HOME="/home/${HERMES_USER}/.hermes"
PASS=0
FAIL=0
WARN=0

ok()   { echo "  ✓ $1"; PASS=$((PASS + 1)); }
fail() { echo "  ✗ $1"; FAIL=$((FAIL + 1)); }
warn() { echo "  ⚠ $1"; WARN=$((WARN + 1)); }

run_hermes() { su - "$HERMES_USER" -c "$*"; }

echo "================================================="
echo "Hermes wiring audit — $(date -Is)"
echo "================================================="

echo ""
echo "[1] Built-in memory — MEMORY.md and USER.md"
if [[ -f "${HERMES_HOME}/memories/MEMORY.md" ]] && [[ -s "${HERMES_HOME}/memories/MEMORY.md" ]]; then
  MEM_BYTES=$(wc -c < "${HERMES_HOME}/memories/MEMORY.md")
  ok "MEMORY.md exists — ${MEM_BYTES} bytes"
else
  fail "MEMORY.md missing or empty"
fi
if [[ -f "${HERMES_HOME}/memories/USER.md" ]] && [[ -s "${HERMES_HOME}/memories/USER.md" ]]; then
  ok "USER.md exists"
else
  fail "USER.md missing or empty"
fi
if grep -q 'memory_enabled: true' "${HERMES_HOME}/config.yaml" 2>/dev/null; then
  ok "memory_enabled: true in config.yaml"
else
  warn "memory_enabled not true"
fi

echo ""
echo "[2] Uteke semantic memory"
UTEKE_TOKEN=$(grep '^UTEKE_AUTH_TOKEN=' "${HERMES_HOME}/.env" 2>/dev/null | cut -d= -f2- | tr -d ' "' || true)
if docker ps --format '{{.Names}}' | grep -qx uteke; then
  ok "uteke container running"
else
  fail "uteke container not running"
fi
if curl -fsS -o /dev/null "http://127.0.0.1:8767/health" 2>/dev/null; then
  ok "uteke health 200"
else
  fail "uteke health unreachable"
fi
if [[ -n "$UTEKE_TOKEN" ]]; then
  UTEKE_TOOLS=$(curl -sS -X POST "http://127.0.0.1:8767/mcp" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer ${UTEKE_TOKEN}" \
    -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}' \
    | python3 -c 'import sys,json; d=json.load(sys.stdin); print(len(d.get("result",{}).get("tools",[])))' 2>/dev/null || echo 0)
  if [[ "${UTEKE_TOOLS:-0}" -ge 10 ]]; then
    ok "uteke MCP tools: ${UTEKE_TOOLS}"
  else
    fail "uteke MCP tools: ${UTEKE_TOOLS:-0} — expected at least 10"
  fi
else
  fail "UTEKE_AUTH_TOKEN not set in ~/.hermes/.env"
fi

echo ""
echo "[3] Obsidian wiki MCP"
if docker ps --format '{{.Names}}' | grep -qx obsidian-mcp; then
  ok "obsidian-mcp container running"
else
  fail "obsidian-mcp container not running"
fi
OBS_TOOLS=$(curl -sS -X POST "http://127.0.0.1:3456/mcp" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}' 2>/dev/null \
  | python3 -c 'import sys,json; raw=sys.stdin.read(); tools=[]
for line in raw.splitlines():
    if line.startswith("data:"):
        d=json.loads(line[5:].strip()); tools=d.get("result",{}).get("tools",[]); break
print(len(tools))' 2>/dev/null || echo 0)
if [[ "${OBS_TOOLS:-0}" -ge 5 ]]; then
  ok "obsidian MCP tools: ${OBS_TOOLS}"
else
  fail "obsidian MCP tools: ${OBS_TOOLS:-0}"
fi
OBS_UID=$(docker inspect obsidian-mcp --format '{{.Config.User}}' 2>/dev/null || echo "")
if [[ "$OBS_UID" == "999:994" ]] || [[ "$OBS_UID" == "hermes" ]]; then
  ok "obsidian container runs as hermes uid 999:994"
else
  warn "obsidian container user=${OBS_UID:-default} — writes may fail; use --user 999:994"
fi
if [[ -d /home/hermes/vaults/mantra-wiki ]]; then
  ok "vault mounted: /home/hermes/vaults/mantra-wiki"
else
  fail "vault directory missing"
fi

echo ""
echo "[4] Skill auto-generation — curator"
CURATOR=$(run_hermes "hermes curator status 2>&1" | head -1 || true)
if echo "$CURATOR" | grep -qi enabled; then
  ok "curator enabled"
else
  warn "curator: ${CURATOR:-unknown}"
fi
AGENT_SKILLS=$(run_hermes "hermes curator status 2>&1" | sed -n 's/.*agent-created skills: \([0-9]*\).*/\1/p' | head -1 || echo 0)
if [[ "${AGENT_SKILLS:-0}" -gt 0 ]]; then
  ok "agent-created skills: ${AGENT_SKILLS}"
else
  warn "no agent-created skills yet"
fi
if grep -q 'creation_nudge_interval:' "${HERMES_HOME}/config.yaml" 2>/dev/null; then
  ok "skills.creation_nudge_interval configured"
else
  warn "creation_nudge_interval not set"
fi

echo ""
echo "[5] Gateway + MCP stack"
if systemctl is-active --quiet hermes-gateway; then
  ok "hermes-gateway active"
else
  fail "hermes-gateway not active"
fi
MCP_COUNT=$(run_hermes "hermes mcp list 2>/dev/null" | grep -c '✓ enabled' || true)
if [[ "${MCP_COUNT:-0}" -ge 10 ]]; then
  ok "MCP servers enabled: ${MCP_COUNT}"
else
  warn "MCP servers enabled: ${MCP_COUNT:-0}"
fi

echo ""
echo "[6] Mantra AI Dashboard MCP"
MF_TOKEN=$(grep '^HERMES_INTERNAL_TOKEN=' /opt/mantra-forge/.env 2>/dev/null | cut -d= -f2- | tr -d ' "' || true)
DASH_TOKEN=$(grep '^HERMES_INTERNAL_TOKEN=' /home/hermes/projects/mantra-ai-dashboard/.env 2>/dev/null | cut -d= -f2- | tr -d ' "' || true)
if [[ -n "$MF_TOKEN" ]] && [[ "$MF_TOKEN" == "$DASH_TOKEN" ]]; then
  ok "dashboard HERMES_INTERNAL_TOKEN matches Mantra Forge"
else
  fail "dashboard token missing or mismatched"
fi
if curl -fsS "http://127.0.0.1:3002/api/mcp" -H "Authorization: Bearer ${MF_TOKEN}" >/dev/null 2>&1; then
  ok "dashboard /api/mcp reachable"
else
  fail "dashboard /api/mcp unreachable or unauthorized"
fi

echo ""
echo "[7] Syncthing — vault sync"
if systemctl is-active --quiet syncthing@hermes; then
  ok "syncthing@hermes active"
else
  warn "syncthing@hermes not active"
fi

echo ""
echo "================================================="
echo "Results: ${PASS} passed, ${FAIL} failed, ${WARN} warnings"
echo "================================================="
[[ "$FAIL" -eq 0 ]]
