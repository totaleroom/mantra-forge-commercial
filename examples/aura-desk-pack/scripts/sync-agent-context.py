#!/usr/bin/env python3
"""Compile .agent/ knowledge into IDE rule files. Run after editing .agent/."""
import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
AGENT = ROOT / ".agent"
INDEX = AGENT / "INDEX.md"

def read(path: Path) -> str:
    return path.read_text(encoding="utf-8") if path.exists() else ""

def compile_claude(index: str) -> str:
    return f"""# Aura Desk — Claude Code context

Read `.agent/INDEX.md` first. Follow build-order phases in order.

## Grounding
- Schema: `.agent/data/schema.md`
- API: `.agent/api/internal-conventions.md`
- Style: `.agent/conventions/code-style.md`

---
{{index_excerpt}}
""".replace("{index_excerpt}", index[:4000])

def compile_agents(index: str) -> str:
    return f"""# AGENTS.md — Aura Desk

## Before you code
1. Open `.agent/INDEX.md`
2. Execute `.agent/build-order/00-bootstrap.md` through `03-frontend.md`
3. Never hallucinate packages — use only what is in package.json

## Index excerpt
{{index_excerpt}}
""".replace("{index_excerpt}", index[:3000])

def compile_cursor() -> str:
    return """---
description: Mantra Forge project grounding rules
globs: ["**/*"]
alwaysApply: true
---

# Grounding protocol
1. Read .agent/INDEX.md before structural changes
2. Schema changes require updating .agent/data/schema.md first
3. Multi-tenant: filter all DB queries by workspaceId
4. No placeholder code — ship compilable TypeScript
"""

def main():
    index = read(INDEX)
    (ROOT / "CLAUDE.md").write_text(compile_claude(index), encoding="utf-8")
    (ROOT / "AGENTS.md").write_text(compile_agents(index), encoding="utf-8")
    cursor_dir = ROOT / ".cursor" / "rules"
    cursor_dir.mkdir(parents=True, exist_ok=True)
    (cursor_dir / "mantra-project.mdc").write_text(compile_cursor(), encoding="utf-8")
    (ROOT / ".windsurfrules").write_text(
        "Read .agent/INDEX.md first. Follow .agent/build-order phases. No dependency hallucinations.",
        encoding="utf-8",
    )
    (ROOT / ".clinerules").write_text(
        "Read .agent/INDEX.md first. Follow .agent/build-order phases.",
        encoding="utf-8",
    )
    print("✓ Compiled CLAUDE.md, AGENTS.md, .cursor/rules, .windsurfrules, .clinerules")

if __name__ == "__main__":
    main()
