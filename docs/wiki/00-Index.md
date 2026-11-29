---
title: Mantra Wiki
tags: [wiki, index]
---

# Mantra Wiki

Personal knowledge base on the VPS — synced via **Syncthing**, writable by **Hermes** via Obsidian MCP.

## Sections

- [[Hermes/README|Hermes Agent]] — assessments, OSINT, learning notes, **memory & wiring**
- [[Hermes/Memory-Wiring|Memory, Skills & Obsidian Wiring]] — dual-layer memory, curator, verifikasi VPS
- [[Competitive-Analysis/Indonesian-WA-CRM-2026|Analisis Kompetitif WA CRM]] — 14 kompetitor Indonesia
- [[Competitive-Analysis/Memory-RAG-Blueprint|Blueprint Memori & RAG]] — 5 lapisan + agentic actions
- [[Mantra-AI-Dashboard/README|Mantra AI Dashboard]] — produk standalone chatbot (PRD v2)
- [[WhatsApp/GOWA-OPERATIONS|GOWA Operations]] — pairing, webhook, tenant hub
- `Journal/` — daily notes (Hermes can append via `get_daily_note`)

## Mantra AI Dashboard (baru)

Produk standalone untuk monitor & konfigurasi chatbot WA — **terpisah dari Mantra Forge**.

| Dokumen | Isi |
|---------|-----|
| [[Mantra-AI-Dashboard/PRD]] | PRD v2 — simplicity, bot config first |
| [[Mantra-AI-Dashboard/Architecture]] | Diagram & port |
| [[Mantra-AI-Dashboard/Hermes-Integration]] | API untuk Hermes poll |

Path kode: `/home/hermes/projects/mantra-ai-dashboard`

## How this vault works

| Layer | Role |
|-------|------|
| **Obsidian** (your devices) | Read/edit notes; Syncthing keeps vault in sync |
| **Syncthing** (VPS) | Always-on hub at `/home/hermes/vaults/mantra-wiki` |
| **obsidian-mcp** (VPS :3456) | Hermes reads/writes/search via MCP tools |
| **Uteke** | Semantic memory — use for recall; **wiki** for durable markdown |

## Hermes commands

```text
wiki save <title> — <content>
obsidian write Mantra-AI-Dashboard/notes.md
search vault for competitive analysis
read Mantra-AI-Dashboard/PRD
```
