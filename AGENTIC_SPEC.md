# SPEC: Unified Live Autonomous Agentic App Forge V2
Target: Mantra Forge (`/home/hermes/orca/workspaces/mantra-forge/feat-live-agentic-builder`)
Author: Hermes Orchestrator
Assignee: Dirac Coding Agent (Orca ADE)

## Objective
Rombak total paradigma Mantra Forge dari "Static Prompt / File Generator" menjadi "Live Autonomous Agentic App Forge" modern (selevel v0 / Lovable / Bolt / Cursor Agent):
1. **Kill Legacy Flow**: Root `/` dan `/workspace` harus 100% menggunakan Studio V2 Autonomous Engine sebagai antarmuka default. Tidak ada lagi form multi-step kuno dengan parameter pills yang membingungkan.
2. **True Interactive Builder Canvas**:
   - Left Panel (30%): Conversational AI Agent input dengan multi-turn prompt / patch command, model reasoning toggle, dan real-time execution DAG status.
   - Middle Panel (40%): Live Interactive Architecture Blueprint Viewer (Floorplan nodes, live routes, data contracts, and reference shelves).
   - Right Panel (30%): Real-time Ephemeral Sandbox Iframe preview yang langsung me-render aplikasi hasil kompilasi, lengkap dengan live streaming logs dan hot-reload trigger.
3. **End-to-End Build Loop Connection**:
   - Tombol `▶ Auto Build` di Studio V2 harus benar-benar memanggil `/api/agentic/build`, men-scaffold file nyata ke workspace sandbox, men-spawn container / InstaBox runner, memverifikasi kesehatan endpoint via health check, dan menyematkan preview URL ke Sandbox frame.
   - Dukungan multi-turn edit: Pengguna bisa memberikan feedback revisi atau perintah patch ("Ganti warna aksen jadi hijau dan tambah auth Google") dan engine melakukan patch secara inkremental pada sandbox yang aktif.
4. **Export & Handoff**:
   - Tetap sediakan tombol satu-klik "Export AI Context Pack" dan "Handoff to IDE (Cursor / Claude Code)" langsung dari header studio tanpa harus bolak-balik ke tab Library.

## Execution Rules for Dirac
- Jalankan test Vitest untuk memastikan tidak ada regresi (`npm run test`).
- Pastikan build Vite dan TypeScript server berjalan bersih (`npm run build`).
- Laporkan perubahan file secara spesifik.
