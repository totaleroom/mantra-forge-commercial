---
name: site-clone
description: "Clone/dissect a live website into editable HTML/CSS/assets + API route map for AI agent reference."
version: 1.0.0
author: Mantra Forge VPS setup
license: MIT
platforms: [linux]
metadata:
  hermes:
    tags: [web, clone, fork, css, api, routes, reference, design, reverse-engineering]
    category: research
    requires_toolsets: [browser, terminal]
    related_skills: [clone-pipeline, web-clone, pixel-perfect-web-replica, crawl4ai, clone-verify]
prerequisites:
  commands: [python3, node, npx]
---

# Site Clone — Live URL → Editable Reference Pack

Turn any public URL into a **local reference pack** Hermes (or Cursor/Claude) can use to build similar sites.

Output root: `$HERMES_CWD/site-clones/<slug>/` (default `~/projects/site-clones/`).

## Deliverables per clone

```
site-clones/<slug>/
├── README.md           # Summary: stack, routes, design tokens
├── CLONE.md            # How to edit + what was captured
├── DESIGN.md           # Tokens (colors, type, spacing) — Open Design compatible
├── routes.json         # Discovered API/fetch/XHR paths
├── network/            # Saved HAR-like request dumps (when MCP available)
├── html/
│   └── index.html      # Main page snapshot
├── css/
│   ├── computed.json   # Key selectors → computed styles
│   └── stylesheets/    # Linked CSS files
├── assets/             # Images, fonts (URLs + downloads when allowed)
└── markdown/
    └── page.md         # Crawl4AI markdown for LLM context
```

## Tool routing (use the best available)

| Step | Primary tool | Fallback |
|------|--------------|----------|
| Navigate + network | `mcp_chrome-devtools_*` or `mcp_rc-devtools_*` | `browser_navigate` + `browser_console` |
| CSS / layout extract | `mcp_browser-clone_*` (browser-mcp) | `mcp_tapsite_*` design tools |
| Design tokens / report | `mcp_tapsite_*` `export_design_report` | Manual from computed CSS |
| API / streaming endpoints | `mcp_chronus_*` | Network log from rc-devtools |
| Full text content | `crawl_url.py` | `web_extract` (if API key set) |
| Pixel-accurate React build | skill **`web-clone`** (acentrist) | `verify-clone.mjs` |
| Static HTML mirror | skill **`pixel-perfect-web-replica`** | `mirror_public_page.py` |
| Rebuild *similar* UI (not pixel copy) | `open-design-*` + `DESIGN.md` | `popular-web-designs` |

For full capture → build → run → diff, load skill **`clone-pipeline`** first.

## Workflow

1. **Confirm scope** with user (single page vs bounded crawl, respect robots/ToS).
2. **Create slug** from domain + path: `mantraroom-my-id-home`.
3. **Capture layer**
   - Navigate with chrome-devtools or rc-devtools MCP
   - List network requests; save API calls to `routes.json`
   - Extract CSS via browser-clone MCP or tapsite
4. **Content layer** — run Crawl4AI markdown into `markdown/page.md`
5. **Synthesize** `DESIGN.md` (tokens) and `README.md` (architecture map)
6. **Verify** — run skill `clone-verify` after any local rebuild

## Commands

```bash
PY="$HERMES_HOME/hermes-agent/venv/bin/python3"
CLONE_ROOT="$HERMES_CWD/site-clones"
mkdir -p "$CLONE_ROOT/<slug>"/{html,css,assets,markdown,network}

# Markdown capture
$PY $HERMES_HOME/scripts/crawl_url.py "https://example.com" > "$CLONE_ROOT/<slug>/markdown/page.md"
```

## Ethics & limits

- Only clone sites you own or have permission to analyze.
- Do not exfiltrate auth-gated/private data.
- One browser MCP session at a time on this VPS (3.6GB RAM).
- Cap deep crawls: `--max-pages 10` default.

## Handoff to coding agents

Tell the user the pack path. Cursor/Claude can read `DESIGN.md`, `routes.json`, and `html/` to rebuild a similar app.
