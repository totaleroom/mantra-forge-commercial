---
type: PRODUCT
project: MindGraph
status: MVP
owner: Product
---

# MindGraph — Product Requirements Document

> **One-liner:** ADHD-friendly note-taking app that recalls users' memories and connects related notes through a personal knowledge graph.

## 1. Problem Statement

People with ADHD experience rapid, fragmented thinking — they capture dozens of thoughts a day but lose the threads connecting them. Existing note apps treat each note as an island: search is keyword-exact, organization is manual, and forgotten notes stay forgotten. The cognitive cost of filing, tagging, and retrieving notes is exactly the friction ADHD users cannot sustain.

**MindGraph** flips the model: capture is zero-friction, and the app itself remembers. Every note is embedded into a per-user vector space and a concept graph, so the app can surface the right note at the right time — even months later, even when the user has no idea what to search for.

## 2. Target Users & Personas

### Persona A — "Scattered Thinker" Sam (Primary)
- 28, software engineer, recently diagnosed with ADHD
- Captures 20-50 thoughts a day across Apple Notes, Slack DMs, voice memos
- Pain: "I know I wrote this down somewhere… I just can't find it"
- Goal: One capture surface that remembers for them

### Persona B — "Creative Threader" Maya
- 34, writer and educator, on medication for ADHD
- Loves non-linear thinking but loses good ideas in the noise
- Pain: Notes are isolated; the connections live only in her head
- Goal: See how today's thought connects to last month's idea

### Persona C — "Late-Diagnosed" Leo
- 41, project manager, diagnosed at 39
- Struggles with daily review habits; abandions apps that demand curation
- Pain: Productivity apps assume executive function he doesn't have
- Goal: An app that does the recall work for him, on a gentle cadence

## 3. MVP Features (10)

| # | Feature | Priority | Tier | Success Metric |
|---|---------|----------|------|----------------|
| 1 | Zero-friction capture (text / voice / image) | P0 | Free | < 5s from app open to saved note |
| 2 | AI memory recall (semantic + conceptual graph search) | P0 | Free | Recall precision\@5 ≥ 0.7 (user-labeled) |
| 3 | Auto-link related notes (concept extraction + co-occurrence) | P0 | Free | ≥ 3 useful links surfaced per note |
| 4 | Daily memory recall session (proactive resurface) | P0 | Free | ≥ 40% of resurfaced notes opened |
| 5 | Graph visualization (concept clusters + note nodes) | P1 | Pro | Session length ≥ 90s |
| 6 | ADHD-friendly UX (focus mode, gentle nudges) | P0 | Free | SUS score ≥ 80 |
| 7 | Passkey auth + email/password fallback | P0 | Free | < 15s to sign up |
| 8 | Offline capture queue (mobile web) | P1 | Pro | Zero lost notes on flaky network |
| 9 | Note pinning + soft archive | P1 | Free | Pinned notes bypass daily recall prioritization |
| 10 | Recall session engagement metrics | P2 | Pro | Opened vs dismissed ratio ≥ 2:1 |

## 4. Non-Goals (MVP)

- **Real-time collaboration** — MindGraph is a single-player memory aid, not a shared workspace.
- **Manual folders/tags** — The app's value is automatic organization; manual curation is an anti-goal.
- **Long-form editor** — MindGraph is for quick capture, not essay writing. Bodies are capped at 8,000 chars.
- **Custom embedding models** — MVP uses OpenAI text-embedding-3-large exclusively. BYO-model is post-MVP.
- **End-to-end encryption** — MVP relies on Postgres at-rest encryption + per-user isolation; pgcrypto is post-MVP.
- **Native mobile apps** — Mobile web (PWA) first; native apps are post-MVP.

## 5. Success Metrics

| Metric | Target (90 days post-launch) |
|--------|------------------------------|
| Weekly active users | 50 |
| Notes captured per active user per week | ≥ 20 |
| Daily recall session open rate | ≥ 50% of users |
| Recall precision\@5 (user-labeled "this was useful") | ≥ 0.7 |
| Note recall search latency (p95) | < 800 ms |
| Embedding cost per active user per month | < $0.40 |
| Day-30 retention | ≥ 35% |
| NPS | ≥ 40 |

## 6. User Flow (Happy Path)

1. **Sign up** with email + password; passkey enrollment prompt at first login.
2. **Capture a note** — open app, type or speak, hit enter. Note is saved in < 1s; embedding + concept extraction happen async.
3. **Search a memory** — type "that conversation about focus modes". App returns top 5 semantically + graph-expanded notes in < 800ms.
4. **Open daily recall** — push nudge at user's chosen hour. 5-10 forgotten notes resurface with the connecting concepts highlighted.
5. **Explore the graph** — tap any concept to see related concepts and the notes that mention them.

## 7. Unhappy Paths

- **Embedding API fails** → note is saved with `embedding=null`; a background worker retries every 60s until success. Note is still searchable by keyword until embedding lands.
- **Whisper transcription fails** → voice note is saved as raw audio URL; user sees a "transcribing…" badge; manual retry button available.
- **Daily recall cron misses a day** → on next app open, the user gets yesterday's session bundled with today's, with a gentle "yesterday's memories" header.
- **User exceeds free-tier note limit** → soft paywall; existing notes stay accessible; new captures queued locally and synced on upgrade.

## 8. Tier Gating

| Tier | Price | Limits |
|------|-------|--------|
| Free | $0 | ≤ 200 notes / month, ≤ 50 recalls / month, basic graph viz |
| Pro | $9 / month | Unlimited notes, advanced graph viz, offline capture, engagement metrics |
| Team (post-MVP) | $29 / month | Shared graphs (post-MVP feature, not in scope) |

## 9. Accessibility & ADHD-Specific UX Rules

- **Focus mode** (default on): one note at a time, no list visible while writing.
- **Calm motion**: Framer Motion spring transitions only; no flashing, no auto-scroll.
- **Gentle nudges**: daily recall is opt-in and at user-chosen hour; default 9am local.
- **Low-color palette**: muted desaturated tokens; bright accent reserved for one CTA per screen.
- **Keyboard-first**: every action has a shortcut; `Cmd+K` opens recall search from anywhere.
- **No streaks, no gamification**: streak shame is an ADHD anti-pattern.

## 10. Open Questions

- Should daily recall be a push notification (requires platform integration) or in-app banner on next open? **Decision: in-app banner for MVP; push is post-MVP.**
- What's the right concept extraction granularity — single words, keyphrases, or LLM-generated topic labels? **Decision: GPT-4o-mini keyphrase extraction (2-4 word labels) for MVP.**
- How do we handle notes the user explicitly says "forget this"? **Decision: soft archive flag; hard delete + embedding purge is post-MVP.**

---
*Generated by Mantra Forge. Source of truth: `.agent/data/schema.md`, `.agent/api/internal-conventions.md`.*
