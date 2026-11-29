# Roadmap — Mantra AI Dashboard (Refocused)

> Fokus: **persona, memori, lead tracking, automation advance, mobile-first, hemat token** — tanpa omnichannel/broadcast/white-label.

## Phase 1 — Command Center (✅ shipped)

- BYOK providers + auto-fetch models
- Messaging inbox + human takeover
- Keyword triggers + automation auto/off/delay
- **Simple auth** (admin credentials)
- **Mobile-first** layout (bottom nav + master-detail inbox)
- **Memory types**: working | semantic | hybrid | episodic
- **Per-customer settings** di Inbox (tipe, memori, persona override, token limit)
- **Lead auto-capture** + pipeline kanban
- **Token budget** global + per kontak

---

## Phase 2 — Automation Advance

- Quick reply templates (saved snippets)
- Business hours rules per customer type (VIP 24/7)
- Auto-assign lead stage dari keyword + score threshold
- Follow-up sequence sederhana (no reply → reminder)
- Thread summary auto-update (episodic L3) setelah N pesan
- Confidence score RAG → auto handoff jika rendah

**Beats:** Cekat flow builder (terlalu rumit) — kami tetap rule-based + smart defaults.

---

## Phase 3 — RAG Pro

- PDF upload + chunk preview di UI
- Citation dalam balasan ("menurut FAQ...")
- pgvector index (ganti brute-force cosine)
- Embedding cache untuk query FAQ repetitif
- Test search dari KB UI

---

## Phase 4 — Analytics & Ops

- Dashboard: response time, token usage/hari, conversion rate
- Lead scoring visual + heatmap keyword
- Hermes MCP tools: update lead, send WA, query KB
- Export lead CSV

---

## Phase 5 — Scale & Hardening

- Job queue untuk inbound (BullMQ / pg-boss) — no memory leak pada burst
- Rate limit Redis-shared (multi-instance)
- Conversation sharding audit — guarantee zero cross-JID leak
- Stress test 100+ concurrent chats

---

## Positioning (Updated)

| Capability | Jualin | Cekat | HaloAI | **Mantra** |
|------------|--------|-------|--------|------------|
| Self-host | ❌ | ❌ | ❌ | ✅ |
| BYOK | ❌ | ❌ | ❌ | ✅ |
| Memory control | ❌ | ⚠️ | ⚠️ | ✅ |
| Per-customer persona | ❌ | ⚠️ | ⚠️ | ✅ |
| Token budget | ❌ | ❌ | ❌ | ✅ |
| Lead tracking built-in | ⚠️ | ⚠️ | ✅ | ✅ |
| Mobile ops UI | ⚠️ | ⚠️ | ✅ | ✅ |
| Simple auth self-host | ❌ | ❌ | ❌ | ✅ |

---

## Explicitly Out of Scope

- Omnichannel (IG, FB, TikTok)
- Broadcast mass WA
- Enterprise white-label / agency subdomain
- Flow builder visual
