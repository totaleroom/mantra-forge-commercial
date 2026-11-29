#!/usr/bin/env bash
# Install Hermes red-team / bug-hunting arsenal: Kali MCP client + Nova-Arsenal + skills.
# Run as root: sudo bash scripts/install-hermes-security-arsenal.sh
#
# References:
#   https://gitlab.com/kalilinux/packages/mcp-kali-server
#   https://github.com/Informant254/Nova-arsenal
#   https://github.com/MorDavid/BruteForceAI
#   https://github.com/x90skysn3k/brutespray
set -euo pipefail

HERMES_USER="${HERMES_USER:-hermes}"
HERMES_HOME="/home/${HERMES_USER}/.hermes"
REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TOOLS="${HERMES_HOME}/tools"
KALI_MCP_DIR="${TOOLS}/mcp-kali-server"
NOVA_DIR="${TOOLS}/Nova-arsenal"
SOUL="${HERMES_HOME}/SOUL.md"
SOUL_MARKER="## Security & red-team workflows"
SOUL_AUDIT_MARKER="## Security audit policy (operator-owned assets)"
SOUL_PENTEST_MARKER="## Pentest-mode (authorized login & service credential testing)"
SOUL_TIERS_MARKER="## Pentest operator tiers"
CONFIG_SNIPPET="${HERMES_HOME}/config-mcp-security.yaml.example"
BRUTEFORCE_DIR="${TOOLS}/BruteForceAI"
BRUTESPRAY_BIN="${TOOLS}/bin/brutespray"
BRUTESPRAY_WL="${TOOLS}/brutespray/wordlists"

install_skill_md() {
  local name="$1"
  local src="$2"
  install -d -o "$HERMES_USER" -g "$HERMES_USER" "${HERMES_HOME}/skills/${name}"
  install -m 0644 -o "$HERMES_USER" -g "$HERMES_USER" "${src}" "${HERMES_HOME}/skills/${name}/SKILL.md"
}

patch_soul_md() {
  if [[ ! -f "$SOUL" ]]; then
    echo "SOUL.md not found at $SOUL — skip patch"
    return 0
  fi
  if grep -qF "$SOUL_MARKER" "$SOUL" 2>/dev/null; then
    echo "SOUL.md already has security workflows section"
    return 0
  fi
  echo "" >> "$SOUL"
  cat "${REPO_ROOT}/templates/hermes/SOUL-security-workflows.md" >> "$SOUL"
  chown "$HERMES_USER:$HERMES_USER" "$SOUL"
  echo "Appended security workflows to SOUL.md"
}

patch_soul_audit_policy() {
  if [[ ! -f "$SOUL" ]]; then
    echo "SOUL.md not found at $SOUL — skip audit policy patch"
    return 0
  fi
  if grep -qF "$SOUL_AUDIT_MARKER" "$SOUL" 2>/dev/null; then
    echo "SOUL.md already has audit policy section"
    return 0
  fi
  echo "" >> "$SOUL"
  cat "${REPO_ROOT}/templates/hermes/SOUL-audit-policy.md" >> "$SOUL"
  chown "$HERMES_USER:$HERMES_USER" "$SOUL"
  echo "Appended audit policy to SOUL.md (reduces false refusals on owner audits)"
}

patch_soul_pentest_mode() {
  if [[ ! -f "$SOUL" ]]; then
    return 0
  fi
  if grep -qF "$SOUL_PENTEST_MARKER" "$SOUL" 2>/dev/null; then
    echo "SOUL.md already has pentest-mode section"
    return 0
  fi
  echo "" >> "$SOUL"
  cat "${REPO_ROOT}/templates/hermes/SOUL-pentest-mode.md" >> "$SOUL"
  chown "$HERMES_USER:$HERMES_USER" "$SOUL"
  echo "Appended pentest-mode policy to SOUL.md"
}

patch_soul_pentest_tiers() {
  if [[ ! -f "$SOUL" ]]; then
    return 0
  fi
  if grep -qF "$SOUL_TIERS_MARKER" "$SOUL" 2>/dev/null; then
    echo "SOUL.md already has pentest tiers section"
    return 0
  fi
  echo "" >> "$SOUL"
  cat "${REPO_ROOT}/templates/hermes/SOUL-pentest-tiers.md" >> "$SOUL"
  chown "$HERMES_USER:$HERMES_USER" "$SOUL"
  echo "Appended pentest tiers to SOUL.md"
}

echo "[1/9] Mantra Forge security skills"
install_skill_md "kali-pentest" "${REPO_ROOT}/.agents/skills/hermes-kali-pentest/SKILL.md"
install_skill_md "nova-arsenal" "${REPO_ROOT}/.agents/skills/hermes-nova-arsenal/SKILL.md"
install_skill_md "redteam-recon" "${REPO_ROOT}/.agents/skills/hermes-redteam-recon/SKILL.md"
install_skill_md "security-audit" "${REPO_ROOT}/.agents/skills/hermes-security-audit/SKILL.md"
install_skill_md "bruteforce-ai" "${REPO_ROOT}/.agents/skills/hermes-bruteforce-ai/SKILL.md"
install_skill_md "brutespray" "${REPO_ROOT}/.agents/skills/hermes-brutespray/SKILL.md"

install_hermes_script() {
  local src="$1"
  local name="$2"
  install -d -o "$HERMES_USER" -g "$HERMES_USER" "${HERMES_HOME}/scripts"
  install -m 0755 -o "$HERMES_USER" -g "$HERMES_USER" "${src}" "${HERMES_HOME}/scripts/${name}"
}
install_hermes_script "${REPO_ROOT}/scripts/hermes-audit.sh" "hermes-audit.sh"
install_hermes_script "${REPO_ROOT}/scripts/hermes-brutespray.sh" "hermes-brutespray.sh"
install_hermes_script "${REPO_ROOT}/scripts/hermes-tier.sh" "hermes-tier.sh"
install -m 0640 -o "$HERMES_USER" -g "$HERMES_USER" \
  "${REPO_ROOT}/templates/hermes/pentest-scope.example.json" "${HERMES_HOME}/pentest-scope.example.json"
mkdir -p "/home/${HERMES_USER}/bin"
chown "$HERMES_USER:$HERMES_USER" "/home/${HERMES_USER}/bin"
ln -sfn "${HERMES_HOME}/scripts/hermes-audit.sh" "/home/${HERMES_USER}/bin/hermes-audit" 2>/dev/null || true
chown -h "$HERMES_USER:$HERMES_USER" "/home/${HERMES_USER}/bin/hermes-audit" 2>/dev/null || true

echo "[2/9] MCP Kali Server client (GitLab / Kali upstream)"
mkdir -p "$TOOLS"
chown "$HERMES_USER:$HERMES_USER" "$TOOLS"
if [[ ! -d "${KALI_MCP_DIR}/.git" ]]; then
  # Upstream source referenced by Kali package; client.py bridges to kali-server-mcp API
  su - "$HERMES_USER" -c "git clone --depth 1 https://github.com/Wh0am123/MCP-Kali-Server.git ${KALI_MCP_DIR}" \
    || su - "$HERMES_USER" -c "git clone --depth 1 https://gitlab.com/kalilinux/packages/mcp-kali-server.git ${KALI_MCP_DIR}"
fi
su - "$HERMES_USER" -c "cd ${KALI_MCP_DIR} && python3 -m venv .venv && . .venv/bin/activate && pip install -q -r requirements.txt"

echo "[3/9] Nova-Arsenal (autonomous security research platform)"
if [[ ! -d "${NOVA_DIR}/.git" ]]; then
  su - "$HERMES_USER" -c "git clone --depth 1 https://github.com/Informant254/Nova-arsenal.git ${NOVA_DIR}"
fi
if [[ -f "${NOVA_DIR}/pyproject.toml" ]]; then
  su - "$HERMES_USER" -c "cd ${NOVA_DIR} && python3 -m venv .venv && . .venv/bin/activate && pip install -q -e '.[dev]' 2>/dev/null || pip install -q -e ." || true
fi

echo "[4/9] BruteForceAI (LLM login form analysis)"
if [[ ! -d "${BRUTEFORCE_DIR}/.git" ]]; then
  su - "$HERMES_USER" -c "git clone --depth 1 https://github.com/MorDavid/BruteForceAI.git ${BRUTEFORCE_DIR}"
fi
su - "$HERMES_USER" -c "cd ${BRUTEFORCE_DIR} && python3 -m venv .venv && . .venv/bin/activate && grep -v '^sqlite3' requirements.txt | pip install -q -r /dev/stdin" || true
su - "$HERMES_USER" -c "cd ${BRUTEFORCE_DIR} && . .venv/bin/activate && playwright install chromium" 2>/dev/null || true

echo "[5/9] Brutespray (service credential testing)"
install -d -o "$HERMES_USER" -g "$HERMES_USER" "${TOOLS}/bin" "${BRUTESPRAY_WL}"
if [[ ! -x "${BRUTESPRAY_BIN}" ]]; then
  BS_URL="https://github.com/x90skysn3k/brutespray/releases/latest/download/brutespray_Linux_x86_64.tar.gz"
  if su - "$HERMES_USER" -c "curl -fsSL '${BS_URL}' -o /tmp/brutespray.tgz" 2>/dev/null; then
    su - "$HERMES_USER" -c "tar -xzf /tmp/brutespray.tgz -C ${TOOLS}/bin brutespray 2>/dev/null || tar -xzf /tmp/brutespray.tgz -C ${TOOLS}/bin" || true
    chmod +x "${BRUTESPRAY_BIN}" 2>/dev/null || true
  fi
  if [[ ! -x "${BRUTESPRAY_BIN}" ]] && command -v go >/dev/null 2>&1; then
    su - "$HERMES_USER" -c "GOBIN=${TOOLS}/bin go install github.com/x90skysn3k/brutespray/v2@latest" || true
  fi
fi
# Small starter wordlists (staging/lab only)
cat > "${BRUTESPRAY_WL}/users-small.txt" << 'WL'
admin
root
administrator
test
user
WL
cat > "${BRUTESPRAY_WL}/passwords-small.txt" << 'WL'
admin
password
123456
root
test
changeme
WL
chown -R "$HERMES_USER:$HERMES_USER" "${TOOLS}/bin" "${BRUTESPRAY_WL}"

echo "[6/9] Workspace directories"
mkdir -p "/home/${HERMES_USER}/projects/security-runs" "/home/${HERMES_USER}/projects/nova-data"
chown -R "$HERMES_USER:$HERMES_USER" "/home/${HERMES_USER}/projects/security-runs" "/home/${HERMES_USER}/projects/nova-data"

echo "[7/9] MCP config snippet for ~/.hermes/config.yaml"
install -m 0640 -o "$HERMES_USER" -g "$HERMES_USER" \
  "${REPO_ROOT}/templates/hermes/config-mcp-security.yaml.example" "$CONFIG_SNIPPET"

if [[ -f "${REPO_ROOT}/templates/hermes/kali-mcp-server.service" ]]; then
  install -m 0644 "${REPO_ROOT}/templates/hermes/kali-mcp-server.service" /etc/systemd/system/kali-mcp-server.service
  systemctl daemon-reload
  systemctl enable kali-mcp-server.service 2>/dev/null || true
  if ! ss -tlnp 2>/dev/null | grep -q ':5000'; then
    systemctl start kali-mcp-server.service 2>/dev/null || true
  fi
  echo "kali-mcp-server.service installed (local API fallback on :5000)"
fi

echo "[8/9] SOUL.md security workflow hooks"
patch_soul_md
patch_soul_audit_policy
patch_soul_pentest_mode
patch_soul_pentest_tiers

# Default tier in .env if missing
if [[ -f "${HERMES_HOME}/.env" ]]; then
  grep -q '^HERMES_PENTEST_TIER=' "${HERMES_HOME}/.env" || echo "HERMES_PENTEST_TIER=1" >> "${HERMES_HOME}/.env"
else
  echo "HERMES_PENTEST_TIER=1" > "${HERMES_HOME}/.env"
  chown "$HERMES_USER:$HERMES_USER" "${HERMES_HOME}/.env"
  chmod 600 "${HERMES_HOME}/.env"
fi

echo "[9/9] Verify"
su - "$HERMES_USER" -c "hermes skills list 2>/dev/null | grep -iE 'kali-pentest|nova-arsenal|redteam-recon|security-audit|bruteforce-ai|brutespray' || true"
su - "$HERMES_USER" -c "test -x ${KALI_MCP_DIR}/client.py && echo 'Kali MCP client: OK' || echo 'Kali MCP client: missing client.py'"
su - "$HERMES_USER" -c "test -d ${NOVA_DIR} && echo 'Nova-Arsenal: OK' || echo 'Nova-Arsenal: missing'"
su - "$HERMES_USER" -c "test -f ${BRUTEFORCE_DIR}/BruteForceAI.py && echo 'BruteForceAI: OK' || echo 'BruteForceAI: missing'"
su - "$HERMES_USER" -c "test -x ${BRUTESPRAY_BIN} && echo 'Brutespray: OK' || echo 'Brutespray: missing (install go or download release)'"

echo ""
echo "════════════════════════════════════════════════════════"
echo "Hermes security arsenal installed"
echo "════════════════════════════════════════════════════════"
echo ""
echo "Next steps (operator):"
echo "  1. On a Kali machine: sudo apt install mcp-kali-server && kali-server-mcp"
echo "     Or: cd ${KALI_MCP_DIR} && ./server.py --ip 127.0.0.1"
echo "  2. SSH tunnel from Hermes VPS to Kali (recommended):"
echo "     ssh -L 5000:localhost:5000 user@KALI_IP"
echo "  3. Merge MCP entries from:"
echo "     ${CONFIG_SNIPPET}"
echo "     into ${HERMES_HOME}/config.yaml under mcp_servers:"
echo "  4. Optional Nova dashboard:"
echo "     cd ${NOVA_DIR} && cp config/.env.example .env && docker compose up -d"
echo "  5. Restart gateway:"
echo "     systemctl restart hermes-gateway"
echo ""
echo "Docs: ${REPO_ROOT}/docs/ops/HERMES_SECURITY_ARSENAL.md"
echo "Admin: ${REPO_ROOT}/.agents/skills/admin-hermes-security-ops/SKILL.md"
echo ""
echo "Quick audit:"
echo "  su - hermes -c 'bash ~/.hermes/scripts/hermes-audit.sh https://example.com'"
echo "  # or Telegram: security-audit https://example.com"
echo ""
echo "Pentest-mode (authorized login/service creds):"
echo "  Telegram: pentest-mode https://staging.example.com/login — I own this asset"
echo "  Docs: ${REPO_ROOT}/docs/ops/HERMES_PENTEST_TOOLS.md"
echo ""
echo "Operator tiers (0–3):"
echo "  bash ${HERMES_HOME}/scripts/hermes-tier.sh status"
echo "  bash ${HERMES_HOME}/scripts/hermes-tier.sh ack-tier-3   # unrestricted, explicit terms"
echo "  Docs: ${REPO_ROOT}/docs/ops/HERMES_PENTEST_TIERS.md"
