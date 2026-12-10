# Mantra Forge v3.0 — Product Requirements Document (PRD)

## 1. Product Vision

Mantra Forge turns a natural-language product brief into a portable Cross-Builder Context Pack (`SPEC.md`, `DESIGN.md`, `HANDOFF.md`, `PRD.md`, Drizzle ORM schema, OpenAPI 3.1 contract), starter scaffolding, and a 24h hosted preview sandbox — usable immediately in zero-key Demo Mode or with any BYOK LLM provider.

## 2. Primary User Journey

1. **Discover (`/`)**: Visitors see two honest entry actions: launch Instant Demo Mode (`/studio?demo=saas-crm`) or connect BYOK AI (`/studio?mode=byok`), plus 4 interactive scenario presets (`SaaS CRM B2B`, `E-Commerce Store`, `AI Knowledge Copilot`, `Project Management`) and pricing tiers.
2. **Studio Stage 1 (`Brief`)**: Describe the product in plain text or start from a preset (`Full-Stack App` or `Autonomous Agent`), then either run Socratic Grill-Me or jump directly to the instant Demo Context Pack.
3. **Studio Stage 2 (`Socratic Grill-Me`)**: Answer or customize architectural interrogation questions (Pass 1 & Pass 2) so AI agents lock data isolation, auth, and edge-case invariants before coding.
4. **Studio Stage 3 (`Golden Stack & PRD`)**: Inspect and tune the 2026 Golden Stack layers, review trade-off & risk mitigations, inspect the `PRD.md`, and check the Spec Quality Score.
5. **Studio Stage 4 (`Bundle & Code`)**: Browse all generated context files and code in the lazy client-only CodeMirror 6 editor, inspect the Architecture Graph, apply surgical patches (`POST /api/studio/patch`), and download ZIP archives.
6. **Studio Stage 5 (`Live Sandbox & Handoff`)**: Publish a 24h self-hosted sandbox preview (`/p/:slug`), export `.tar.gz`, push a repository to GitHub with a one-time PAT, save packs to Cloud SQLite (`oRPC`), or synchronize to coding agents over `/mcp`.
7. **Docs (`/docs`) & Admin (`/admin`)**: Read live searchable platform docs & changelog from SQLite, and govern accounts (`active`, `pending`, `suspended`), telemetry, System DAG, and feature flags from the Admin Cockpit.

## 3. Non-Functional Requirements

- **Instant Responsiveness**: Full Demo Mode across Stages 1–5 renders deterministically without requiring external API keys or sign-in walls.
- **Strict Type Safety**: TypeScript 7 (`strict: true`, `allowJs: false`) across `src/` and `server/`, zero JS/JSX application source files.
- **Security**: Multi-tenant workspace scoping, signed `HttpOnly` Better Auth cookies, SSRF URL guards, non-root Docker execution (`uid=1000`), and `sandbox="allow-scripts allow-forms"` previews without `allow-same-origin`.
- **Quality Gates**: `bun run check` (`check:types`, `check:lint`, `format:check`, `test`) and `bun run build` must exit `0` cleanly.
