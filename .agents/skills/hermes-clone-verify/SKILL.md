---
name: clone-verify
description: "Pixel-diff QA for cloned sites — compare original URL vs local build using webcloner + tapsite."
version: 1.0.0
author: Mantra Forge VPS
license: MIT
platforms: [linux]
metadata:
  hermes:
    tags: [web, clone, verify, pixel, diff, qa, regression, webcloner, tapsite]
    category: research
    requires_toolsets: [browser, terminal]
    related_skills: [clone-pipeline, site-clone, web-clone, pixel-perfect-web-replica, crawl4ai]
prerequisites:
  commands: [node, npx]
---

# Clone Verify — Pixel Fidelity QA

Validate that a **local rebuild** matches the **original URL** before calling a clone "done".

## When to use

- After `site-clone` captured a reference pack
- After **`web-clone`** Vite build (`verify-clone.mjs` is primary; this skill is cross-check)
- After **`pixel-perfect-web-replica`** static mirror on `:8088`
- After rebuilding with Open Design, Cursor, or Vite
- User asks: "is it exact?", "pixel perfect?", "verify clone"

## Tool routing

| Step | Tool |
|------|------|
| Pixel diff (PASS/WARN/FAIL) | `webcloner` scripts via `terminal` |
| Cross-URL intelligence diff | `mcp_tapsite_tapsite_diff_pages` |
| Quality audit | `mcp_tapsite_tapsite_audit` |
| Screenshots | `mcp_chrome-devtools_*` or webcloner |

## Webcloner path

```
WEBCLONER=$HERMES_HOME/tools/webcloner
```

### Compare original vs local clone

```bash
cd $WEBCLONER
node scripts/compare.mjs \
  "https://linear.app" \
  "http://127.0.0.1:5173" \
  --threshold 5
# Artifacts: docs/qa/report.json, docs/qa/diff-*.png (relative to $WEBCLONER)
# Copy to pack: cp -r docs/qa "$HERMES_CWD/site-clones/linear-app/qa"
```

Outputs (typical):
- `docs/qa/diff-1440.png` — red pixels = differences
- `docs/qa/diff-390.png` — mobile viewport
- Verdict: **PASS** (<2% diff), **WARN** (2–10%), **FAIL** (>10%)

### Auto-fix loop (optional, burns tokens)

```bash
node scripts/visual-loop.mjs --max-rounds 4
```

## Tapsite MCP (no local build required)

Compare two live URLs:

```
mcp_tapsite_tapsite_diff_pages({ url_a: "https://linear.app", url_b: "http://localhost:5173" })
mcp_tapsite_tapsite_audit({ url: "http://localhost:5173" })
```

## Reference packs

Existing packs live at `~/projects/site-clones/<slug>/`.

Example: `linear-app` — DESIGN.md, routes.json, screenshots/app-ui.png

Save QA artifacts under `<slug>/qa/`.

## Completion criteria

1. Desktop (1440px) and mobile (390px) screenshots compared
2. Verdict recorded in `<slug>/qa/REPORT.md`
3. User told: match %, top 3 visual gaps, missing routes/assets
