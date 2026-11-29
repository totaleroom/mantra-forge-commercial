# Mantra Forge — Alignment Blueprint, Roadmap, & Execution Spec
*Transforming Mantra Forge into a True Autonomous Agentic App Builder (Lovable, v0, Replit, DeerFlow Grade)*

---

## 1. Executive Summary & Root Cause Alignment

### A. Current Disconnect (Apa yang Kurang?)
1. **Generic Boilerplate Output**: Intent user yang spesifik dan kompleks (misal: "Aplikasi Project Tracker 2 Orang dengan CPM, WBS, Predecessor FS/SS/FF/SF, Velocity, dan Email Alerts") menghasilkan scaffolding generik (*"Project Data Explorer"* dengan 1 text box) bukan aplikasi yang berwujud sesuai domain intent.
2. **Sub-Agent Swarm Belum Agresif Meng-upgrade Intent**: Swarm intelligence (Expander, Challenger, Strategist) berjalan di background, namun user belum disuguhi aksi satu-klik yang secara otomatis merombak intent kasar menjadi *Hardened Enterprise Specification* sebelum blueprint dibuat.
3. **Plan Blueprint vs Autonomous Build Gap**: Blueprint yang dihasilkan belum menangkap multi-entity schema yang kaya (WBS hierarchy, float erosion, member velocity, alert logs), sehingga code generation di sandbox tidak memiliki blueprint domain yang cukup mendalam untuk dirender.
4. **SaaS Persistence & Code Control**: Hasil build sandbox masih ephemeral (in-memory & temporary `/tmp/`) tanpa terikat ke akun pengguna yang login, dan belum ada tab inspeksi code viewer, export source code ZIP lengkap, serta direct push to GitHub.

### B. The North Star Target (Lovable / v0 / DeerFlow Experience)
1. **Raw Intent $\rightarrow$ Autonomous Sub-Agent Brainstorm**:
   - Mengetik ide kasar $\rightarrow$ Sub-agent mendeteksi arketipe domain secara presisi.
   - Tombol proaktif *"Enhance & Expand Intent"* otomatis menyempurnakan prompt menjadi spesifikasi enterprise lengkap dengan user stories, acceptance criteria, dan edge cases.
2. **Plan Blueprint**:
   - Menghasilkan arsitektur visual (Floorplan Canvas) + Multi-Entity Data Contracts + REST/GraphQL API map + UI Component Tree.
3. **Approve & Autonomous Build**:
   - Men-generate **Full Working Prototype** (bukan placeholder teks):
     - Interactive Dummy Frontend (Gantt timeline bars, CPM path highlights, velocity KPI cards, simulated email notification toasts).
     - Reactive Mock Backend (Endpoints fungsional dengan in-memory store dan seed data realistis).
4. **User Workspace Persistence & Developer Handoff**:
   - Setiap build tersimpan otomatis di database pengguna (`agentic_projects` terhubung ke `userId`).
   - Tab **Preview** (Live Sandbox) bersanding dengan Tab **Code** (Monaco / File Tree viewer).
   - Tombol **Export ZIP** (full codebase siap `npm install && npm start`).
   - Tombol **Push to GitHub** (sinkronisasi langsung ke remote repo pengguna).

---

## 2. Core Architecture Roadmap (4 Phases)

### Phase 1: Deep Intent Brainstorm & Dynamic Domain Archetypes
- **Tujuan**: Memastikan setiap intent user diterjemahkan secara komprehensif sebelum di-generate.
- **Komponen**:
  1. `server/lib/agentic/intentBrainstormEngine.ts`:
     - Tambahkan Domain Archetypes tingkat enterprise:
       - *Project Management & Critical Path Tracker (WBS, Gantt, FS/SS/FF/SF, Velocity)*
       - *Multi-Tenant B2B SaaS & Admin Portals*
       - *Financial / Quant / Trading Dashboards*
       - *AI Copilot / RAG Knowledge Workspaces*
       - *E-Commerce & Supply Chain Logistics*
     - Sediakan `autoEnhancePrompt()` yang menghasilkan PRD terstruktur saat user klik *"Enhance Intent"*.
  2. `src/components/studio/IntentBrainstormDock.jsx`:
     - Tampilkan tombol proaktif *"Apply Enhanced Enterprise Spec"* tepat di atas/bawah textarea intent.
     - Tampilkan *"Architecture Decisions Taken"* yang otomatis menambahkan constraint ke prompt.

### Phase 2: Domain-Aware Blueprint & Dynamic Multi-Entity Contract
- **Tujuan**: Blueprint Engine harus menghasilkan kontrak data dan komponen UI yang spesifik sesuai domain.
- **Komponen**:
  1. `server/lib/agentic/blueprintEngine.ts`:
     - Deteksi entitas turunan (Parent-Child WBS, Assignee Members, Dependency Links, Alert Logs).
     - Definisikan REST API khusus untuk operasi domain (misal: `/api/tasks/cpm-calculate`, `/api/alerts/simulate`, `/api/members/velocity`).
     - Hasilkan `uiComponents` contract: daftar komponen frontend yang harus dibuat (misal: `GanttTimeline`, `VelocityChart`, `CriticalPathIndicator`).

### Phase 3: Intent-Tailored Sandbox Scaffolding (Rich Working Prototype)
- **Tujuan**: Autonomous Build menghasilkan aplikasi dummy yang hidup, interaktif, dan visual sesuai intent.
- **Komponen**:
  1. `server/lib/agentic/scaffoldEngine.ts`:
     - Gantikan generic single card dengan **Domain App Renderers**:
       - Jika arketipe adalah *Project Tracker / CPM*: Render Gantt Chart interaktif (SVG canvas/flex bars), task status toggle, velocity metrics bar (P50/P85), dan visualisasi jalur kritis dengan warna merah/hijau.
       - Jika arketipe adalah *AI / Chat*: Render interaktif chat window dengan SSE mockup dan token counter.
       - Jika arketipe adalah *Dashboard / SaaS*: Render KPI summary cards, filterable data tables, dan modal dialogs.
     - Tambahkan realistic seed data langsung di backend sandbox.

### Phase 4: User Persistence, Code Reviewer, & Developer Handoff
- **Tujuan**: Persistensi per user di database, inspeksi source code, export ZIP, dan push to GitHub.
- **Komponen**:
  1. **Database Schema & Route**:
     - Buat endpoint `GET /api/agentic/projects` dan `POST /api/agentic/projects/save` untuk menyimpan project ke database sesuai `userId`.
  2. **File Explorer & Code Reviewer**:
     - Tambahkan Tab *"Code"* di sebelah *"Preview"* pada `StudioV2Layout.jsx`.
     - User bisa melihat file tree (`package.json`, `src/App.tsx`, `server.js`, `README.md`) dan membaca isinya via Monaco/Prism viewer.
  3. **Full Codebase Export**:
     - Endpoint `GET /api/agentic/sandbox/:id/export-zip` yang mengompres seluruh isi folder sandbox menjadi file `.zip` siap download.
  4. **GitHub Push Integration**:
     - Sambungkan `githubExportEngine.ts` agar user bisa klik *"Push to GitHub"*, memasukkan token/repo, dan commit kode secara instan.

---

## 3. Implementation Checklist & Verification Gates

- [ ] **Gate 1: Intent Expansion**:
  - Raw prompt kasar otomatis diperkaya oleh sub-agent swarm saat user mengetik.
  - Tombol *"Enhance with Swarm"* langsung menyusun intent tingkat enterprise ke textarea.
- [ ] **Gate 2: Rich Blueprint Generation**:
  - Blueprint menghasilkan minimal 3 entitas berelasi (misal: `Project`, `Task` dengan WBS/predecessors, `TeamMember` dengan velocity).
  - REST endpoints mencakup kalkulasi dan alert khusus.
- [ ] **Gate 3: Tailored Live Sandbox UI**:
  - Sandbox memuat UI spesifik sesuai intent (misal: visualisasi Gantt & CPM timeline untuk project tracker).
  - Data dapat ditambah dan dimodifikasi secara interaktif tanpa reload.
- [ ] **Gate 4: Code Viewer & Full Export**:
  - User dapat beralih ke tab *"Code"* untuk memeriksa source code aplikasi yang baru dibuat.
  - User dapat mengunduh seluruh project dalam format `.zip`.
- [ ] **Gate 5: User Persistence**:
  - Project tersimpan di daftar workspace user saat login.
