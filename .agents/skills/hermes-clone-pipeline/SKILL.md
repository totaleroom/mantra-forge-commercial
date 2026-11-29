---
name: clone-pipeline
description: "Autonomous Pipeline B: clone URL → Vite/React build → verify-clone → optional public publish. Full learnings from linear.app run."
version: 2.0.0
author: Mantra Forge
license: MIT
platforms: [linux]
metadata:
  hermes:
    tags: [web, clone, pipeline, verify, pixel, diff, vite, react, build, publish, nginx, linear]
    category: research
    requires_toolsets: [browser, terminal]
    related_skills:
      - site-clone
      - clone-verify
      - clone-publish
      - web-clone
      - pixel-perfect-web-replica
prerequisites:
  commands: [node, python3, npm, bash]
  env: [HERMES_HOME, HERMES_CWD]
---

# Clone Pipeline — Autonomous End-to-End (v2)

You can run the **full Pipeline B** without human help: capture → build → verify → (optional) public URL.

**Open Design does NOT replace this.** Use Open Design only *after* capture for a *similar* UI from tokens.

## When user asks

- "clone this site", "pixel perfect", "duplicate linear.app", "Pipeline B"
- "is the clone the same?", "verify clone", "publish clone URL"
- "compare original vs rebuild"

→ Use this skill. Pick pipeline A/B/C below.

## One-command Pipeline B (preferred)

```bash
bash "$HERMES_HOME/scripts/hermes-pipeline-b.sh" "https://linear.app" linear-app
```

Logs: `$HERMES_CWD/site-clones/<slug>/pipeline-b.log`  
Output: `$HERMES_CWD/site-clones/<slug>/vite-run/`

**Completion criteria (report to user):**
1. Build succeeded (`vite-run/app/dist/` exists)
2. `verify-clone.mjs` exit code (strict — may FAIL on runtime/console while visuals are close)
3. webcloner cross-check (`compare.mjs` at 5% threshold — looser PASS/WARN/FAIL)
4. Summarize per-viewport diff % from `verification/report.json`

### Known learnings (linear.app 2026-07-02)

| Check | Result | Meaning |
|-------|--------|---------|
| webcloner @ 5% | **PASS** (~0% desktop, 0.1% mobile) | Visually very close |
| verify-clone strict | **FAIL** | Often runtime: missing mirrored `.mp3`, React SVG DOM warnings |
| Desktop first viewport | 0.22% diff | Below human-noticeable; may still fail strict threshold |
| RAM | 3.6 GB VPS | **One** Playwright/browser job at a time |

**Do not claim "pixel perfect" if verify-clone failed** — say "visually close, strict verify failed on runtime/assets" and cite numbers.

## Manual Pipeline B steps

```bash
URL="https://linear.app"
SLUG="linear-app"
SKILL_DIR="$HERMES_HOME/skills/web-clone"
RUN_DIR="$HERMES_CWD/site-clones/${SLUG}/vite-run"

fuser -k 3230/tcp 8088/tcp 2>/dev/null || true

node "$SKILL_DIR/scripts/prepare-clone.mjs" "$URL" \
  --run-dir "$RUN_DIR" \
  --viewports desktop=1440x1200,tablet=768x1024,mobile=390x844 \
  --wait 4000

node "$SKILL_DIR/scripts/create-contracts.mjs" \
  --source "$RUN_DIR/source.json" --out "$RUN_DIR/contracts"

node "$SKILL_DIR/scripts/assemble-vite-app.mjs" \
  --run-dir "$RUN_DIR" --output "$RUN_DIR/app" --project-name "$SLUG"

cd "$RUN_DIR/app" && npm install --no-audit --no-fund && npm run build
nohup npm run preview -- --host 127.0.0.1 --port 3230 > "$RUN_DIR/preview.log" 2>&1 &

node "$SKILL_DIR/scripts/verify-clone.mjs" \
  --run-dir "$RUN_DIR" \
  --app-url http://127.0.0.1:3230 \
  --out "$RUN_DIR/verification" \
  --viewports all --motion
```

## Pipeline A — static mirror (fast)

```bash
URL="https://example.com"
OUT="$HERMES_CWD/site-clones/example-com/replica"
python3 "$HERMES_HOME/skills/pixel-perfect-web-replica/scripts/mirror_public_page.py" "$URL" "$OUT"
cd "$OUT" && python3 -m http.server 8088
```

## Pipeline C — reference pack only

Run skill **site-clone** → then user rebuilds → **clone-verify**.

## Cross-check diff (always run after B)

```bash
cd "$HERMES_HOME/tools/webcloner"
node scripts/compare.mjs "<original-url>" "http://127.0.0.1:3230" --threshold 5
# Artifacts: docs/qa/report.json (cwd = webcloner)
```

**Deps:** `playwright pixelmatch@5.3.0 pngjs@7.0.0` in webcloner (pixelmatch v6 breaks CJS).

## Publish public URL (after B)

User wants to **see** clone vs original in browser:

```bash
# Requires root — nginx on Mantra Forge domain
sudo bash /opt/mantra-forge/scripts/publish-hermes-clone.sh linear-app mantraroom.my.id https://linear.app
```

Or skill **clone-publish**. Example live URLs:
- Clone: `https://mantraroom.my.id/clone/linear/`
- QA: `https://mantraroom.my.id/clone/qa/linear-app/`

## Skill stack (install once)

```bash
sudo bash /opt/mantra-forge/scripts/install-hermes-clone-skills.sh
systemctl restart hermes-gateway
```

| Skill | Source |
|-------|--------|
| clone-pipeline | Mantra Forge `.agents/skills/hermes-clone-pipeline/` |
| clone-publish | Mantra Forge `.agents/skills/hermes-clone-publish/` |
| web-clone | github.com/acentrist/web-clone-skills |
| pixel-perfect-web-replica | github.com/Core-Mate/Pixel-Perfect-Web-Replica |
| webcloner | github.com/veyralabsgroup/webcloner |

## MCP helpers

| MCP | Use |
|-----|-----|
| tapsite | `diff_pages`, design audit |
| chrome-devtools | DOM, network, screenshots |
| browser-clone | computed CSS |
| chronus | API/stream capture |

`open-design` MCP: disabled unless OD daemon on `:7456`. Skills-only Open Design OK for *similar* rebuilds.

## VPS constraints

- User: `hermes` only (never root for agent work)
- `WorkingDirectory`: `/home/hermes/projects`
- Kill stale: `fuser -k 3230/tcp 8088/tcp`
- Preview port: `3230`, static: `8088`

## Report template (Telegram / chat)

```
Pipeline B: <url> → <slug>
Build: OK | verify-clone: PASS/FAIL
Visual: desktop X% | tablet Y% | mobile Z% (first viewport)
webcloner: PASS/WARN/FAIL @ 5%
Public: https://<domain>/clone/<slug>/ (if published)
Gaps: <top 3 — assets, console, layout>
```

## Persist learnings

After each run, append outcomes to `memories/MEMORY.md` (slug, URLs, pass/fail, diff %).
