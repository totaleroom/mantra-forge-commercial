# 🤝 Panduan Kontribusi Mantra Forge (Contributing Guidelines)

Selamat datang di proyek **Mantra Forge**! Dokumen kontribusi ini dirancang secara ketat demi menjaga standar rekayasa kode, stabilitas runtime, dan integritas arsitektur tetap pada performa puncak tingkat tinggi.

Sebelum Anda membuka *Pull Request* (PR) atau melaporkan masalah (*issue*), harap baca panduan operasional ini dengan seksama.

---

## 1. Standar Konvensi Commit (Conventional Commits)

Seluruh pesan komit git di proyek ini wajib mematuhi standar penulisan **Conventional Commits v1.0.0** untuk memfasilitasi pembuatan log perubahan (*changelog*) otomatis:

```text
<type>(<scope>): <description>

[body]

[footer]
```

### Jenis Komit yang Diizinkan (`type`):
*   `feat`: Penambahan fitur fungsionalitas baru (misalnya, `feat(auth): add magic link support`).
*   `fix`: Perbaikan bug atau celah runtime (misalnya, `fix(db): prevent SQLite locked under write queue`).
*   `docs`: Pembaruan atau penulisan dokumentasi (misalnya, `docs(readme): add system overview diagram`).
*   `style`: Perubahan visual, estetika, formatting kode tanpa mengubah logic (misalnya, `style(ui): fix sidebar scrollbar visualizer`).
*   `refactor`: Perubahan kode yang tidak menambah fitur maupun memperbaiki bug (misalnya, `refactor(constants): modularize static lists from React view`).
*   `test`: Penambahan pengujian unit, integrasi, atau stres pengujian (misalnya, `test(rag): add offline token budget simulator`).
*   `chore`: Pemeliharaan konfigurasi dependensi atau alur build CI/CD (misalnya, `chore(deps): update prisma client engine`).

---

## 2. Alur Percabangan & Pengembangan Git (Branching Model)

Mantra Forge menggunakan model percabangan berbasis rilis terstruktur untuk mencegah kerusakan kode di branch utama:

```text
main (Release) <─────── dev (Stable development) <─────── feature/xyz (Active dev)
```

1.  **`main`**: Branch produksi utama. Hanya menerima penggabungan (*merge*) dari branch `dev` setelah melalui verifikasi build 100% dan lolos stress-testing.
2.  **`dev`**: Branch integrasi pengembang. Seluruh fitur baru digabungkan ke sini terlebih dahulu.
3.  **`feature/`**: Branch kerja untuk fitur baru (misalnya, `feature/magic-link`). Dibuat dengan percabangan dari `dev`.
4.  **`hotfix/`**: Branch darurat untuk menambal kerentanan keamanan di produksi. Dibuat langsung dari `main` dan digabungkan kembali ke `main` dan `dev` setelah lolos verifikasi.

---

## 3. Standar Kualitas Pengodean (Coding Standards)

Setiap kontributor wajib mematuhi standar pengodean perfeksionis (POV OCD Dev) berikut:

*   **Pemisahan Konstanta**: Jangan pernah menulis data konfigurasi statis raksasa (array/object) di dalam file tampilan React. Gunakan berkas pembantu modular terpisah di bawah direktori `src/data/` (seperti yang telah kita lakukan pada `configConstants.js`).
*   **TypeScript Strict Mode**: Seluruh kode backend di folder `server/` dan orkestrator `.agent/` wajib ditulis menggunakan TypeScript dengan penulisan tipe data yang eksplisit. Hindari penggunaan tipe data `any` secara serampangan.
*   **Pengamanan SQLite Concurrency**: Kueri penulisan database baru yang berisiko konkurensi tinggi wajib dikemas menggunakan `enqueueWrite(() => prisma.$transaction(...))` via `server/lib/concurrency/writeQueue.ts` (serialisasi tulisan in-process dengan retry `SQLITE_BUSY`/`P2034`/`P2024`), dan mematuhi pool `connection_limit=8` serta mode WAL + `busy_timeout=5000` yang sudah diterapkan saat boot.
*   **Exception Safety**:
    *   Setiap pemanggilan API jaringan atau I/O database wajib dibungkus di dalam blok `try-catch`.
    *   Setiap verifikasi tanda tangan digital (webhook/token) wajib menggunakan timing-safe functions.

---

## 4. Kriteria Kelayakan Pull Request (PR Checklist)

Sebelum Anda mengajukan penggabungan kode, pastikan PR Anda telah memenuhi seluruh kriteria berikut:

- [ ] Kode bebas dari kesalahan linting (`npm run lint` berjalan dengan sukses tanpa error).
- [ ] Kompilasi build produksi berjalan 100% tanpa kesalahan (`npm run build` sukses).
- [ ] Tidak ada penulisan kunci rahasia (*API Keys* atau *secrets*) yang bocor di dalam repositori git.
- [ ] Pengujian konkurensi database lokal lolos tanpa deadlock (`node scratch/test_backend_concurrency.cjs` sukses).
- [ ] Pesan commit mematuhi aturan Conventional Commits.
- [ ] PR menyertakan deskripsi yang jelas mengenai masalah apa yang diselesaikan dan dokumentasi visual (screenshot/recording) jika ada perubahan antarmuka UI.
