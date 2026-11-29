# Unified Frontend Refactor Roadmap — Mantra Forge SaaS

> **Author:** Hermes Orchestrator
> **Target:** Mantra Forge (`/home/hermes/orca/workspaces/mantra-forge/feat-live-agentic-builder` & `/opt/mantra-forge`)
> **Goal:** Menggabungkan Studio V2, Stack Picker, File Editor, Onboarding, dan SaaS Login Portal ke dalam Satu Arsitektur Frontend Terpadu (Unified Agentic IDE).

---

## 1. Analisa Masalah & Visi Arsitektur

### Masalah Saat Ini:
1. **Split-Brain (Dua Dunia Terpisah):**
   - Di satu sisi ada `Studio V2` (`/studio-v2`) yang fokus pada autonomous prompt, node graph, dan sandbox.
   - Di sisi lain ada `Workspace / Forge` (`/editor`) yang memiliki parameter pills kaku, form bertingkat, tab *Forge, Editor, Library*.
   - User merasa kebingungan karena pengalaman pengguna terpecah (disjointed).
2. **Onboarding Terasa Mengganggu (Intrusive):**
   - Modal popup "Describe your product" muncul menutupi layar dan menghalangi navigasi.
   - Tidak ada alur onboarding yang mendidik user tentang cara memilih stack secara mulus.
3. **Auth Portal Belum Terasa SaaS:**
   - Tidak ada persistent header auth status (Guest vs Signed-In user profile).
   - Pengguna tidak memiliki akses cepat ke Workspace Selector, API keys, dan tim.

### Visi Arsitektur Terpadu (The Unified Agentic IDE):
Mengadopsi pola modern standar industri (seperti Lovable, v0, Cursor, Replit):
* **Satu Studio Tunggal:** Tidak ada navigasi bolak-balik antar aplikasi berbeda.
* **4 Mode View yang Saling Terintegrasi dalam 1 Toolbar Atas:**
  1. `[⚡ Genesis / Intent]` — Prompt spec, archetype selection, parameter pills (Scale, App Type, DB, Auth).
  2. `[📐 Architecture Graph]` — Interactive node-edge topology, floorplan, data contracts, and reference tokens.
  3. `[💻 Code & Files]` — File explorer (`.agent/`, `src/`, `prisma/`) + syntax editor dengan dirty-draft persistence.
  4. `[▶ Live Sandbox]` — Hot-reload iframe runtime + streaming boot logs.
* **Onboarding Berbasis Template (Interactive Gallery):**
  - Kartu inspirasi 1-klik (WhatsApp CRM, Telemetry SaaS, E-Commerce, PWA) yang mengedukasi pengguna baru mengapa stack tersebut dipilih.
* **SaaS Header & Auth Portal:**
  - Status akun di kanan atas: Login modal, workspace switcher, status kuota, dan cloud sync indicator.

---

## 2. Roadmap Eksekusi (4 Fase)

### Fase 1: Unified SaaS Navigation Shell & Auth Portal
- [ ] Buat `StudioHeaderBar.jsx` terpadu:
  - Brand Logo + Project Name (inline editable).
  - Mode Switcher Tab Group (`Genesis & Stack` | `Blueprint Graph` | `Code Editor` | `Live Sandbox`).
  - Status runtime pill (`InstaBox: Ready`, `Cloud Synced`).
  - Quick Actions (`Export ZIP`, `Deploy`).
  - Auth Profile Dropdown (`Sign In`, `User Profile`, `Workspace Settings`, `Logout`).
- [ ] Buat `AuthModal.jsx` popup yang tidak me-redirect halaman sehingga user tidak kehilangan state/draft saat login.

### Fase 2: Penggabungan Studio V2 Canvas + File Editor
- [ ] Refactor `StudioV2Layout.jsx` menjadi `UnifiedStudioLayout.jsx`.
- [ ] Integrasikan `CodeEditor` dan `FileList` langsung ke dalam panel canvas:
  - Pengguna bisa beralih dari visual graph ke visual code editor hanya dengan satu klik tab tanpa berpindah rute URL.
  - Editor terhubung dengan dirty-draft localStorage (`Store.set`).
- [ ] Sambungkan chat / prompt bar multi-turn agar bisa mengedit file spesifik (`patch` file).

### Fase 3: Modern Onboarding & Stack Educational Selector
- [ ] Gantikan `FirstRunTour` modal kaku dengan `ProjectGenesisWizard.jsx`:
  - **Langkah 1:** Pemilihan Template Populer (WhatsApp AI CRM, SaaS Multi-Tenant, Micro PWA, Blank).
  - **Langkah 2:** Rekomendasi Stack Cerdas dengan visual pills terpadu (Penjelasan interaktif: Kenapa SQLite vs PostgreSQL? Kenapa Better-Auth vs Supabase?).
  - **Langkah 3:** Konfirmasi & Ignite Studio.
- [ ] Simpan preferensi onboarding ke user profile / local storage secara transparan.

### Fase 4: Build Verification, Regresi Test, & Live Cutover
- [ ] Jalankan Vitest suite (`npm run test`) memastikan semua 36 test lama tetap lulus 100%.
- [ ] Buat unit test baru untuk komponen `UnifiedStudioLayout` dan `AuthModal`.
- [ ] Build client & server (`npm run build`).
- [ ] Deploy ke `/opt/mantra-forge/` dan restart PM2.
- [ ] Ambil screenshot verifikasi mobile dan desktop.

---

## 3. Checklist Detail Tugas (Bite-Sized Actionable Tasks)

### Task 1: Desain & Bangun Unified Top Shell Header
- [x] Rancang interface header yang menampung Auth Profile, Mode Switcher, dan Export Button.
- [ ] Buat `src/components/studio/UnifiedHeader.jsx`.
- [ ] Sambungkan state `authClient.useSession()` ke dropdown profil.

### Task 2: Integrasi Code Editor ke dalam Panel Studio
- [ ] Mount `CodeEditor.jsx` ke dalam mode view Studio.
- [ ] Buat panel split: Kiri (File Explorer + Code), Kanan (Live Sandbox Preview).
- [ ] Pastikan file pack (seperti `prisma/schema.prisma`, `CLAUDE.md`, `.agent/INDEX.md`) dapat langsung diedit di browser.

### Task 3: Integrasi Parameter Stack Picker ke Panel Genesis
- [ ] Pindahkan pills parameter dari `HomeView.jsx` ke panel samping Genesis Studio.
- [ ] Pastikan tombol pills (`SCALE`, `APP TYPE`, `DATABASE`) memperbarui blueprint arsitektur secara real-time.

### Task 4: Template-Driven New User Onboarding
- [ ] Bangun komponen `TemplateCatalogModal.jsx` untuk user baru.
- [ ] Sediakan 4 preset siap pakai dengan konfigurasi stack terbaik.

### Task 5: Testing & Production Deployment
- [ ] Verifikasi `npm test`.
- [ ] Verifikasi `npm run build`.
- [ ] Deploy ke production dan uji responsivitas mobile (390px) & desktop (1440px).
