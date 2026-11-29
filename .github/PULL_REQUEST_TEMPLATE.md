## 🚀 Pull Request: Usulan Perubahan Kode (Proposed Changes)

### 📝 Deskripsi (Description)
*   **Masalah yang Diselesaikan**: [Tuliskan secara singkat masalah atau isu yang diperbaiki]
*   **Solusi Teknis**: [Jelaskan pendekatan teknis yang digunakan untuk menyelesaikan masalah]
*   **Dampak Arsitektur**: [Apakah perubahan ini memengaruhi Tier 1/2/3 Context, skema database, atau otentikasi?]

---

### 🛡️ Evaluasi Keamanan & Keandalan (Security & Reliability Check)
- [ ] **Data Isolation**: Jika ada akses database baru, apakah kueri sudah difilter berdasarkan `workspaceId` untuk mencegah kebocoran data multi-tenant?
- [ ] **BYOK Protection**: Apakah ada variabel API Key yang disimpan di server? (Kunci API wajib diisolasi di sisi klien LocalStorage).
- [ ] **Webhook Validation**: Apakah tanda tangan API divalidasi dengan timing-safe functions?
- [ ] **SQLite Concurrency**: Apakah kueri penulisan database baru memakai `enqueueWrite` + `prisma.$transaction`? Pool default: `connection_limit=8` (lihat `.env.example`).

---

### 🧪 Hasil Pengujian (Test Results)

#### 1. Pengujian Sintaks & Build Lokal
```bash
# Hasil eksekusi build produksi:
npm run build
# [Tempel log keberhasilan build di bawah ini]
```

#### 2. Pengujian Konkurensi Database
```bash
# Jalankan pengujian stres backend:
node scratch/test_backend_concurrency.cjs
# [Tempel metrik hasil pengujian stres di bawah ini]
```

---

### 📋 Checklist PR
- [ ] Pesan commit mematuhi aturan **Conventional Commits v1.0.0**.
- [ ] Berkas `.env` atau database SQLite lokal (`dev.db`) **TIDAK** ikut terdorong/masuk ke area staging.
- [ ] Seluruh dokumentasi terkait (`README.md`, `ARCHITECTURE.md`, dsb.) telah diperbarui jika ada perubahan antarmuka atau endpoint API baru.
- [ ] Tidak ada penambahan tipe data `any` tanpa alasan yang sangat mendasar pada file TypeScript.
