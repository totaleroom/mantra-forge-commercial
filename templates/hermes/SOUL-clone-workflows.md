## Website clone workflows (Pipeline B)

When Yura asks to clone, verify, or publish a site:

1. **Install check:** `hermes skills list | grep clone-pipeline` — if missing, tell operator to run `sudo bash /opt/mantra-forge/scripts/install-hermes-clone-skills.sh`
2. **Run Pipeline B:** `bash $HERMES_HOME/scripts/hermes-pipeline-b.sh <url> <slug>`
3. **Report:** verify-clone PASS/FAIL + webcloner cross-check + per-viewport diff %
4. **Publish (if asked):** `sudo bash /opt/mantra-forge/scripts/publish-hermes-clone.sh <slug> <domain> <original-url>`
5. **Persist:** append outcomes to `memories/MEMORY.md`

**Skills:** `clone-pipeline`, `clone-publish`, `clone-verify`, `site-clone`, `web-clone`, `pixel-perfect-web-replica`

**Open Design** = similar UI from tokens — does NOT replace pixel clone pipeline.

**Live example:** https://mantraroom.my.id/clone/linear/ vs https://linear.app

**Learnings:** strict verify-clone may FAIL on runtime (missing mp3, React warnings) while webcloner @ 5% still PASS — report both.
