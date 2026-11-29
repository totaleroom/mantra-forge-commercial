# Subscription Tiers & File Gates

> **Documentation follows the application.** When prose disagrees with code, trust the files listed below — especially `landingCopy.js` for what we sell today.

> **Canonical sources:** `src/lib/tierFileGate.js`, `src/data/settingsConstants.js`, `src/data/landingCopy.js`

## Product tiers (what we ship)

Mantra Forge has **two customer-facing plans**:

| Tier | Price (landing) | Pack output |
|------|-----------------|-------------|
| **Free** | $0 | **5 preview files** — validate quality before upgrade |
| **Team** | $8.80/mo (see `landingCopy.js`) | Full context pack (~25–35 files) + harness, telemetry CI, MCP |

Landing, pricing UI, and Polar checkout surface **Free** and **Team** only (`src/data/landingCopy.js` → `pricing.tiers`).

### Superadmin (not a billing tier)

`admin@mantra.com` and emails in `SUPERADMIN_EMAILS` bypass all gates (`role === 'admin'` or whitelist). Emergency bypass: `Ctrl+Shift+A`. This is operational access, not a plan customers purchase.

## Free tier — exact file keys (`FREE_FILE_KEYS`)

| Key | Typical path | Description |
|-----|----------------|-------------|
| `agent_handoff` | `AGENT_HANDOFF.md` | Handoff v2.0 (Frontmatter metadata, multi-agent contracts, Mermaid task DAG, and A2A session checkpoints) |
| `agent_index` | `.agent/INDEX.md` | Single Source of Truth context manifest |
| `agents_md` | `AGENTS.md` | IDE agent execution rules |
| `prd` | `.agent/product/product-requirements.md` | Product requirements document |
| `schema_md` | `.agent/data/schema.md` | Schema and data architecture spec |

## Team tier — what unlocks

When `billingTier === 'team'` (or superadmin), `tierFileGate.js` allows the full file map subject to stack filters. Team-only feature flags in `DEFAULT_TIER_FEATURES.team`:

| Capability | Free | Team |
|------------|:----:|:----:|
| PRD + schema (preview) | ✅ | ✅ |
| Full agent context + scaffold | ❌ | ✅ |
| Tag pills / Golden Paths / Ayu | ❌ | ✅ |
| LLM AI Pick (`canRunLlmTagPick`) | ❌ | ✅ (requires `goldenPaths` feature flag) |
| Heuristic stack preview (`stackResolver`) | ✅ | ✅ |
| MCP console (`/api/mcp`) | ❌ | ✅ |
| Pack history (3-day) | local only | ✅ |
| Self-learning harness (`harness_ts`) | ❌ | ✅ |
| Telemetry CI (`infra_cicd`) | ❌ | ✅ |
| Cost optimizer RAG (`rag_ts`) | ❌ | ✅ |

Engine runtime (token limits, MCP allowances) uses **two buckets** in `DEF_DEV_FLAGS`: `free` and `team`. Paid users resolve to the `team` bucket (`src/lib/devFlags.js` → `resolveDevFlagTier`).

## Legacy `pro` in code (do not document as a product tier)

Some code paths still reference `pro` for backward compatibility:

- `tierFileGate.js`, `tierConfig.ts`, Polar webhooks, admin cockpit dropdown
- `resolveDevFlagTier()` maps `pro` → **team** engine bucket at runtime
- **No Pro plan on the landing page** — do not add a third pricing column or Pro marketing copy

When editing tiers, prefer **free / team** in user-facing strings. Only touch `pro` branches when fixing legacy billing or admin tools.

## Code touchpoints

1. `src/lib/tierFileGate.js` — file-level gates
2. `src/data/settingsConstants.js` — `DEFAULT_TIER_FEATURES`, superadmin emails
3. `src/data/landingCopy.js` — marketing (Free + Team)
4. `server/routes/billing.ts` + `webhooks.ts` — Polar.sh
5. `server/lib/tierConfig.ts` — persisted `config/tier-features.json`

## Agent rules

- Never hardcode tier limits in JSX — use `tierFileGate` / `settingsConstants`
- Every pack save must include `workspaceId`
- Update this file (and PRD tier tables) when product gates change — **docs follow the app**
