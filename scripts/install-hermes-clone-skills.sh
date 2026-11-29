#!/usr/bin/env bash
# Install Hermes clone pipeline: skills, tools, scripts, SOUL.md hooks.
# Run as root: sudo bash scripts/install-hermes-clone-skills.sh
set -euo pipefail

HERMES_USER="${HERMES_USER:-hermes}"
HERMES_HOME="/home/${HERMES_USER}/.hermes"
REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TOOLS="${HERMES_HOME}/tools"
SCRIPTS="${HERMES_HOME}/scripts"
WEBCLONER="${TOOLS}/webcloner"
WEB_CLONE_REPO="${TOOLS}/web-clone-skills"
PIXEL_REPO="${TOOLS}/pixel-perfect-web-replica"
SITE_CLONES="/home/${HERMES_USER}/projects/site-clones"
SOUL="${HERMES_HOME}/SOUL.md"
SOUL_MARKER="## Website clone workflows (Pipeline B)"

install_skill_md() {
  local name="$1"
  local src="$2"
  install -d -o "$HERMES_USER" -g "$HERMES_USER" "${HERMES_HOME}/skills/${name}"
  install -m 0644 -o "$HERMES_USER" -g "$HERMES_USER" "${src}" "${HERMES_HOME}/skills/${name}/SKILL.md"
}

link_skill_tree() {
  local name="$1"
  local target="$2"
  local link="${HERMES_HOME}/skills/${name}"
  rm -rf "$link"
  ln -sfn "$target" "$link"
  chown -h "$HERMES_USER:$HERMES_USER" "$link"
}

install_hermes_script() {
  local src="$1"
  local name="$2"
  install -d -o "$HERMES_USER" -g "$HERMES_USER" "$SCRIPTS"
  install -m 0755 -o "$HERMES_USER" -g "$HERMES_USER" "${src}" "${SCRIPTS}/${name}"
}

patch_soul_md() {
  if [[ ! -f "$SOUL" ]]; then
    echo "SOUL.md not found at $SOUL — skip patch"
    return 0
  fi
  if grep -qF "$SOUL_MARKER" "$SOUL" 2>/dev/null; then
    echo "SOUL.md already has clone workflows section"
    return 0
  fi
  echo "" >> "$SOUL"
  cat "${REPO_ROOT}/templates/hermes/SOUL-clone-workflows.md" >> "$SOUL"
  chown "$HERMES_USER:$HERMES_USER" "$SOUL"
  echo "Appended clone workflows to SOUL.md"
}

echo "[1/9] Mantra Forge orchestrator skills"
install_skill_md "site-clone" "${REPO_ROOT}/.agents/skills/hermes-site-clone/SKILL.md"
install_skill_md "clone-verify" "${REPO_ROOT}/.agents/skills/hermes-clone-verify/SKILL.md"
install_skill_md "clone-pipeline" "${REPO_ROOT}/.agents/skills/hermes-clone-pipeline/SKILL.md"
install_skill_md "clone-publish" "${REPO_ROOT}/.agents/skills/hermes-clone-publish/SKILL.md"

echo "[2/9] Hermes automation scripts"
install_hermes_script "${REPO_ROOT}/scripts/hermes-pipeline-b.sh" "hermes-pipeline-b.sh"
install_hermes_script "${REPO_ROOT}/scripts/publish-hermes-clone.sh" "publish-hermes-clone.sh"

echo "[3/9] acentrist/web-clone-skills (Vite React clone + verify-clone.mjs)"
mkdir -p "$TOOLS"
chown "$HERMES_USER:$HERMES_USER" "$TOOLS"
if [[ ! -d "${WEB_CLONE_REPO}/.git" ]]; then
  su - "$HERMES_USER" -c "git clone --depth 1 https://github.com/acentrist/web-clone-skills.git ${WEB_CLONE_REPO}"
fi
link_skill_tree "web-clone" "${WEB_CLONE_REPO}/web-clone"
su - "$HERMES_USER" -c "cd ${WEB_CLONE_REPO}/web-clone && sh setup.sh"
su - "$HERMES_USER" -c "cd ${WEB_CLONE_REPO}/web-clone && npm install --no-audit --no-fund"

echo "[4/9] Core-Mate/Pixel-Perfect-Web-Replica (static mirror + QA)"
if [[ ! -d "${PIXEL_REPO}/.git" ]]; then
  su - "$HERMES_USER" -c "git clone --depth 1 https://github.com/Core-Mate/Pixel-Perfect-Web-Replica.git ${PIXEL_REPO}"
fi
link_skill_tree "pixel-perfect-web-replica" "${PIXEL_REPO}"

echo "[5/9] webcloner (pixelmatch compare.mjs)"
if [[ ! -d "${WEBCLONER}/.git" ]]; then
  su - "$HERMES_USER" -c "git clone --depth 1 https://github.com/veyralabsgroup/webcloner.git ${WEBCLONER}"
fi
su - "$HERMES_USER" -c "cd ${WEBCLONER} && npm install --no-audit --no-fund playwright pixelmatch@5.3.0 pngjs@7.0.0"
su - "$HERMES_USER" -c "cd ${WEBCLONER} && npx playwright install chromium" || true

echo "[6/9] Playwright for web-clone skill"
su - "$HERMES_USER" -c "cd ${WEB_CLONE_REPO}/web-clone && npx playwright install chromium" || true

echo "[7/9] Workspace directories"
mkdir -p "$SITE_CLONES" "/home/${HERMES_USER}/projects/web-clone-runs"
chown -R "$HERMES_USER:$HERMES_USER" "$SITE_CLONES" "/home/${HERMES_USER}/projects/web-clone-runs"

echo "[8/9] SOUL.md clone workflow hooks"
patch_soul_md

echo "[9/9] Verify skills + MCP"
su - "$HERMES_USER" -c "hermes skills list 2>/dev/null | grep -iE 'clone-pipeline|clone-publish|site-clone|clone-verify|web-clone|pixel-perfect' || true"
su - "$HERMES_USER" -c "ls -la ${SCRIPTS}/hermes-pipeline-b.sh ${SCRIPTS}/publish-hermes-clone.sh 2>/dev/null || true"

echo ""
echo "Done. Clone pipeline installed:"
echo "  skills: clone-pipeline, clone-publish, site-clone, clone-verify, web-clone, pixel-perfect-web-replica"
echo "  scripts: ${SCRIPTS}/hermes-pipeline-b.sh, ${SCRIPTS}/publish-hermes-clone.sh"
echo "  tools:  ${WEBCLONER}"
echo "  docs:   ${REPO_ROOT}/docs/ops/HERMES_CLONE_PIPELINE.md"
echo "  admin:  ${REPO_ROOT}/.agents/skills/admin-hermes-clone-ops/SKILL.md"
echo ""
echo "Pipeline B:  su - hermes -c 'bash ~/.hermes/scripts/hermes-pipeline-b.sh https://linear.app linear-app'"
echo "Publish:     sudo bash ${REPO_ROOT}/scripts/publish-hermes-clone.sh linear-app mantraroom.my.id https://linear.app"
echo ""
echo "Security arsenal (Kali MCP + Nova-Arsenal):"
echo "  sudo bash ${REPO_ROOT}/scripts/install-hermes-security-arsenal.sh"
echo "  docs:   ${REPO_ROOT}/docs/ops/HERMES_SECURITY_ARSENAL.md"
