---
title: Hermes Memory, Skills & Obsidian Wiring
tags: [hermes, memory, uteke, obsidian, curator, wiring]
date: 2026-07-18
---

# Hermes Memory, Skills & Obsidian Wiring

> **Status VPS:** Diverifikasi 2026-07-18 — 18/18 checks passed.  
> **Canonical repo:** `docs/ops/HERMES_MEMORY_WIRING.md`

## Arsitektur memory (dual-layer)

Hermes punya **tiga penyimpanan** yang saling melengkapi — bukan duplikat:

```
Telegram / chat
      ↓
Hermes Gateway
      ├── MEMORY.md + USER.md     → profil, preferensi, batasan (selalu di-inject)
      ├── Uteke (namespace yura)  → fakta riset, keputusan, recall semantik
      └── Obsidian vault          → wiki markdown tahan lama (SOP, PRD, assessment)
```

| Lapisan | Path / endpoint | Kapan dipakai |
|---------|-----------------|---------------|
| **Hermes MEMORY** | `~/.hermes/memories/MEMORY.md` | Preferensi Yura, gaya komunikasi, aturan pentest |
| **Hermes USER** | `~/.hermes/memories/USER.md` | Profil identitas, timezone, tujuan |
| **Uteke** | `http://127.0.0.1:8767/mcp` | Recall di awal sesi; remember setelah riset/keputusan |
| **Obsidian** | `http://127.0.0.1:3456/mcp` | Wiki operasional: PRD, competitive analysis, SOP |

**Jangan simpan** password, API key, atau token di Uteke atau Obsidian.

### Ritual sesi (di `SOUL.md`)

**Awal sesi substantif:**
1. `uteke_recall` — `"active projects and recent decisions"` (namespace `yura`)
2. `uteke_recall` — `"standing research interests"` (namespace `yura`)

**Setelah riset / keputusan:**
- `uteke_remember` dengan tags (`project-name`, `decision`, `research`)
- Obsidian `write_note` / `append_note` untuk dokumen yang perlu dibaca manusia

### Config memory

```yaml
# ~/.hermes/config.yaml
memory:
  memory_enabled: true
  user_profile_enabled: true
  memory_char_limit: 2200
  user_char_limit: 1375
  nudge_interval: 10
  flush_min_turns: 6
```

---

## Auto-generate skill (Curator)

Hermes dapat **membuat skill sendiri** saat agent belajar pola kerja baru.

| Setting | Nilai VPS | Fungsi |
|---------|-----------|--------|
| `skills.creation_nudge_interval` | 15 | Agent diajak buat skill setiap ~15 turn |
| Curator | ENABLED | Review, archive, prune skill agent-created |
| Agent-created skills | 82 aktif | Contoh: `pentest-recon`, `competitive-research` |

```bash
su - hermes -c "hermes curator status"
su - hermes -c "hermes curator usage"   # telemetry semua skill
```

Curator **tidak menyentuh** bundled skill atau skill dari hub — hanya skill buatan agent.

---

## Obsidian vault

| Item | Nilai |
|------|-------|
| Vault path | `/home/hermes/vaults/mantra-wiki` |
| MCP | `obsidian-wiki` → `127.0.0.1:3456` |
| Sync | Syncthing (`syncthing@hermes`) |
| Tools | 8 — `read_note`, `write_note`, `search_notes`, dll. |

### Perbaikan write permission (2026-07-18)

Container `obsidian-mcp` default jalan sebagai user `node` (uid 1000). Vault milik `hermes` (uid 999) → **EACCES** saat write.

**Fix:** recreate container dengan `--user 999:994`:

```bash
docker stop obsidian-mcp && docker rm obsidian-mcp
docker run -d --name obsidian-mcp \
  --user 999:994 \
  -v /home/hermes/vaults/mantra-wiki:/vault \
  -p 127.0.0.1:3456:8787 \
  -e VAULT_PATH=/vault \
  -e VAULT_NAME=mantra-wiki \
  -e READ_ONLY=false \
  --restart unless-stopped \
  ghcr.io/kylemcd/obsidian-mcp:latest
```

---

## MCP stack (13 enabled)

`uteke` · `obsidian-wiki` · `kali` · `nova-arsenal` · `osint-tools` · `gowa-rest` · `mantra-dashboard` · `chronus` · `browser-clone` · `chrome-devtools` · `tapsite` · `rc-devtools` · `zernio`

### Mantra AI Dashboard token

Dashboard MCP (`:3002/api/mcp`) membutuhkan `HERMES_INTERNAL_TOKEN` yang **sama** dengan Mantra Forge:

```bash
# /home/hermes/projects/mantra-ai-dashboard/.env
HERMES_INTERNAL_TOKEN=<same as /opt/mantra-forge/.env>
systemctl restart mantra-ai-dashboard
```

---

## Verifikasi & update

```bash
# Audit wiring — harus 18/18 passed
sudo bash /opt/mantra-forge/scripts/verify-hermes-wiring.sh

# Update Hermes tanpa rusak config
sudo bash /opt/mantra-forge/scripts/safe-hermes-update.sh --check
sudo bash /opt/mantra-forge/scripts/safe-hermes-update.sh
```

## Troubleshooting

| Gejala | Penyebab | Fix |
|--------|----------|-----|
| Obsidian write EACCES | Container user ≠ hermes | `--user 999:994` pada docker |
| Uteke connection reset | Bind 127.0.0.1 di dalam container | `uteke-serve --host 0.0.0.0` |
| Dashboard MCP 401 | Token tidak di `.env` dashboard | Sync `HERMES_INTERNAL_TOKEN` + restart |
| Memory tidak ter-update | `memory_enabled: false` | Cek `config.yaml` |
| Skill tidak terbuat | Curator paused | `hermes curator resume` |

## Lihat juga

- [[../Mantra-AI-Dashboard/Hermes-Integration|Mantra AI Dashboard — Hermes Integration]]
- [[../Competitive-Analysis/Memory-RAG-Blueprint|Blueprint Memori & RAG]]
- Wiki in-app: **Hermes Memory & Wiring** (`wiki-hermes-memory-wiring`)
