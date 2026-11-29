# Intent capture, feedback cards, and knowledge handover

> Product spec for proactive user intent, disciplined pack updates, and employee handover verification.

## Problem

Mantra Forge previously inferred user goals from heuristics (`directiveClarity.js`) and applied chatbot file output immediately during streaming. That led to:

- Wrong assumptions when onboarding skipped explicit questions
- No durable record of user guidance outside MCP learning paths
- Wasted work when resigning employees left without verified handoff docs

## Principles

1. **Ask, don't guess** — Onboarding and handover collect verbatim answers in `UserIntentProfile` / `HandoverSession`.
2. **Propose → approve → apply** — Chatbot XML file output opens `PackChangeReviewPanel`; nothing writes to the pack until the user applies.
3. **Verify against reality** — Handover verifier cross-checks `KNOWLEDGE_HANDOVER.md` against minimal code snapshots and pack docs; reports % readiness, not false confidence.

## User flows

### Onboarding intent wizard

After `FirstRunTour`, signed-in users without a completed `UserIntentProfile` see `OnboardingIntentWizard`:

1. Choose persona: creator, developer, handover leaver, handover receiver
2. Answer explicit questions (`src/data/intentCaptureQuestions.js`)
3. Save to `POST /api/intent/profile`

Skipped state is stored in `localStorage` (`mantra_intent_wizard_done`).

### Feedback cards

`FeedbackCard` posts to `POST /api/telemetry/feedback` with:

- `comment` — user text verbatim
- `source` — `onboarding | post_generate | post_edit | chatbot | handover | feedback_card`
- Optional 1–5 rating

Stored in `LearningFeedback` with `workspaceId` isolation.

### Chatbot pack updates (complete packs)

When the assistant emits `<file path="...">` blocks:

1. Stream shows **Proposed** (not auto-applied)
2. On stream end, `PackChangeReviewPanel` lists files
3. User selects files and clicks **Apply** → `savePack` + `syncActivePackToServer`

Same pattern as `MergePreviewDialog` for single-file code blocks.

### Knowledge handover & Agent Handoff (v2.0)

On **Home**, `HandoverPanel`:

1. **Role Selection**:
   - `agent_checkpoint`: Multi-agent session checkpointing (A2A handoff protocol), task status, and 1-click prompt export.
   - `leaver`: Capture offboarding engineer tribal knowledge and owned systems.
   - `receiver`: Validate incoming handover artifacts and code snapshots.
2. Optional minimal code snapshot (`// path` blocks)
3. **Save draft** → `HandoverSession` (workspace-scoped)
4. **Verify context** → `handoverVerifier` + persisted `verifyReport`
5. **A2A Prompt Export** → 1-Click copy formatted prompt for Cursor / Claude Code / OpenCode.

Output document templates:
- `AGENT_HANDOFF.md` (`agent_handoff` file key): Machine-executable frontmatter metadata, multi-agent contracts, Mermaid task DAG, and session checkpoint protocols.
- `KNOWLEDGE_HANDOVER.md` (`knowledge_handover` file key): Verbatim capture of systems, WIP, runbooks, and tribal knowledge.

#### Readiness score & Status Badges

| Score | Status Badge | Meaning |
|-------|--------------|---------|
| ≥ 70 | `● READY FOR AGENT` | Machine verifiable exit criteria aligned. Agent or veteran can proceed with `AGENT_HANDOFF.md` + build-order phase 0. |
| 40–69 | `▲ NEEDS CLARIFICATION` | Partial alignment. Close documented gaps before autonomous code execution. |
| < 40 | `✕ BLOCKED` | Critical systems or architecture specifications missing. Do not start implementation. |

Verifier checks: systems vs code/doc tokens, in-progress items, tribal knowledge, runbooks, domain entities in PRD/schema.

## API

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/intent/profile` | Current user intent profile |
| POST | `/api/intent/profile` | Upsert persona + answers |
| GET | `/api/handover/sessions` | List sessions (workspace filter) |
| POST | `/api/handover/sessions` | Create handover session |
| PATCH | `/api/handover/sessions/:id` | Update answers / snapshots |
| POST | `/api/handover/sessions/:id/verify` | Run verifier, save report |
| POST | `/api/telemetry/feedback` | Extended with `comment`, `source` |

## Schema

- `UserIntentProfile` — one per user, `persona`, `answers` JSON, `goals`
- `HandoverSession` — per workspace, `leaverAnswers`, `codeSnapshot`, `verifyReport`
- `LearningFeedback.comment`, `LearningFeedback.source`

## Files

| Area | Key files |
|------|-----------|
| Questions | `src/data/intentCaptureQuestions.js` |
| Verifier | `src/lib/handoverVerifier.js`, `server/lib/handoverVerifier.ts` |
| UI | `OnboardingIntentWizard`, `FeedbackCard`, `PackChangeReviewPanel`, `HandoverPanel` |
| Chatbot | `ChatbotPanel.jsx` — approval gate |
| Pack | `KNOWLEDGE_HANDOVER.md` via `buildKnowledgeHandoverMarkdown` |

## Acceptance criteria

- [ ] New user sees intent wizard after tour (if signed in)
- [ ] Feedback card persists comment + source to DB
- [ ] Chatbot file proposals require explicit Apply
- [ ] Handover verify returns score + gaps list
- [ ] All handover/intent writes filter by `workspaceId`
