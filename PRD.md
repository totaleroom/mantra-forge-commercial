# Mantra Forge — Product Requirements Document (PRD)

## 1. Product Vision

Mantra Forge turns a natural-language product idea into an implementation-ready AI Context Pack, architecture blueprint, interactive UI preview, and agent handoff bundle — usable immediately without friction and extensible with any BYOK LLM provider.

## 2. Primary User Journey

1. **Discover (`/`)**: First-time visitors land on a clear Warm Modernist landing page featuring an interactive 3-scenario Hero Demo (`SaaS CRM`, `E-Commerce Store`, `AI Copilot`) with live switching between `Ide & Stack`, `Context Pack`, and `Live Preview`.
2. **Launch Studio (`/studio`)**: Clicking `"Buka Studio"` or `"Coba Skenario Ini di Studio"` opens **Studio V3** immediately in **Demo Mode** — zero forced login wall, zero mandatory API key modal on arrival.
3. **4-Mode Studio V3 Workflow**:
   - **Mode 1 — Ide & Stack**: Describe the product idea, pick or customize a synergistic tech stack (or click AI Pick), and generate instantaneously via Demo Mode or live BYOK LLM.
   - **Mode 2 — Spec & Blueprint**: Refine requirements via Socratic clarification questions, edit the synthesized PRD, and inspect the interactive Architecture Graph & IR validation checks.
   - **Mode 3 — Files & Code**: Browse generated files (`CLAUDE.md`, `.cursorrules`, `AGENTS.md`, `PRD.md`, `schema.prisma`, `src/App.tsx`), edit in CodeMirror 6, monitor the live Quality Score (`0–100`), and apply contextual AI patches.
   - **Mode 4 — Preview & Handoff**: Inspect the responsive live HTML mockup in a strictly sandboxed frame, track phased Build Tasks, download a complete ZIP bundle, push to GitHub (when signed in), or copy MCP/CLI handoff config.
4. **Docs (`/docs`)**: Read guides and release notes publicly without signing in.

## 3. Non-Functional Requirements

- **Performance**: Landing page and Studio V3 Demo Mode interactive in <1s without network LLM latency.
- **Security**: Strict multi-tenant isolation, `HttpOnly` auth sessions, sandboxed `srcDoc` preview without `allow-same-origin`, per-user AI proxy rate limiting.
- **Maintainability**: Modular components (<350 LOC per file where practical), 0 ESLint errors, passing Vitest & Node unit tests.
