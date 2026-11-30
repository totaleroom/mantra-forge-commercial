/**
 * General-purpose example product brief presets across diverse industries.
 * Mantra Forge works for ANY software domain; these are purely optional starting examples.
 */

export const BRIEF_PRESETS = [
  {
    id: 'pos-kopi',
    label: 'POS & Inventori Kafe',
    category: 'Retail & F&B',
    projectName: 'KopiKawan POS',
    brief: `# KopiKawan POS — Sistem Kasir Multi-Cabang & Inventori Bahan Baku

## 1. Visi Produk
Bangun aplikasi kasir (Point of Sale) dan manajemen stok bahan baku untuk jaringan kedai kopi 5–30 cabang yang tetap responsif saat jam sibuk dan dapat diakses dari tablet kasir maupun desktop pemilik.

## 2. Fitur Utama
- Kasir cepat: kategori menu, modifier (es/gula/topping), split bill, struk digital & thermal, pembayaran tunai + QRIS.
- Resep (BOM) otomatis memotong stok bahan baku (biji kopi, susu, sirup) setiap transaksi selesai.
- Transfer stok antar cabang, stock opname harian, dan peringatan bahan hampir habis.
- Shift kasir (open/close register), rekap kas harian, dan laporan laba rugi per cabang.
- Akses berbasis peran: Owner, Manajer Cabang, Barista/Kasir, dan Gudang Pusat.`,
  },
  {
    id: 'klinik-telemed',
    label: 'Klinik & Rekam Medis',
    category: 'Healthcare',
    projectName: 'MedikaFlow Clinic',
    brief: `# MedikaFlow Clinic — Manajemen Antrean, Rekam Medis & Telekonsultasi

## 1. Visi Produk
Platform operasional klinik rawat jalan dengan pendaftaran pasien online, rekam medis elektronik (EMR), resep farmasi, dan penagihan tindakan dalam satu workspace aman.

## 2. Fitur Utama
- Booking janji temu pasien berdasarkan poli & jadwal dokter dengan notifikasi pengingat antrean.
- Rekam medis terstruktur (SOAP notes, alergi, riwayat kunjungan, lampiran hasil lab) dengan jejak audit lengkap.
- Modul farmasi untuk tebus resep, kontrol stok obat & tanggal kedaluwarsa.
- Kasir klinik: billing tindakan + obat, invoice PDF, dan dukungan pembayaran QRIS/VA.
- Isolasi data ketat per cabang klinik serta RBAC untuk Admin, Dokter, Perawat, Apoteker, dan Pasien.`,
  },
  {
    id: 'saas-crm',
    label: 'SaaS CRM & Invoice',
    category: 'B2B SaaS',
    projectName: 'LancarCRM',
    brief: `# LancarCRM — CRM Pipeline Penjualan, Tiket Support & Penagihan Otomatis

## 1. Visi Produk
Aplikasi B2B SaaS multi-tenant untuk tim penjualan dan customer success agensi/UMKM guna melacak prospek, penawaran harga, kontrak langganan, hingga penagihan invoice berulang.

## 2. Fitur Utama
- Workspace terisolasi per organisasi (multi-tenant) dengan undangan anggota tim dan peran RBAC.
- Pipeline Kanban prospek (Lead -> Qualified -> Proposal -> Won/Lost) dengan nilai deal & probabilitas.
- Generator penawaran & invoice PDF otomatis lengkap dengan status pembayaran dan pengingat jatuh tempo.
- Kotak masuk tiket dukungan pelanggan terhubung ke profil akun perusahaan.
- Dashboard analitik konversi bulanan, MRR, dan ekspor laporan CSV/Excel.`,
  },
  {
    id: 'ecommerce-vendor',
    label: 'Marketplace Multi-Vendor',
    category: 'E-Commerce',
    projectName: 'KaryaLoka Market',
    brief: `# KaryaLoka Market — Marketplace Produk Kerajinan & UMKM Multi-Vendor

## 1. Visi Produk
Platform e-commerce terkurasi yang menghubungkan pengrajin lokal dengan pembeli ritel dan grosir, dilengkapi manajemen katalog toko, escrow pembayaran, dan pelacakan pengiriman.

## 2. Fitur Utama
- Portal penjual (vendor) untuk kelola produk, varian SKU, harga grosir, dan stok real-time.
- Katalog pembeli dengan pencarian cepat, filter kategori, keranjang multi-toko, dan checkout terpadu.
- Integrasi payment gateway (QRIS, Virtual Account, e-wallet) dengan pencairan saldo vendor setelah pesanan dikonfirmasi.
- Manajemen komplain/retur barang, ulasan terverifikasi, dan panel moderasi admin.`,
  },
  {
    id: 'project-tracker',
    label: 'Project Tracker (Contoh: Totale)',
    category: 'Productivity',
    projectName: 'Totale Tracker',
    brief: `# BUILD A PREMIUM PROJECT MANAGEMENT & TRACKING APPLICATION - Totale Tracker

## 1. ROLE & MISSION
Build a premium, production-ready Project Management and Project Tracking application combining:
- Project overview & task management of Asana
- Workflow flexibility of Monday.com
- Scheduling & dependency capabilities (FS/SS/FF/SF, predecessors, lag/lead, critical path) of Microsoft Project
- Practical calendar & focus experience of Notion Calendar
- Monochrome white, calm, anti-AI-slop visual language of Meta Astryx

I am a non-technical product owner. Make sensible product and technical decisions independently.

## 2. CORE FUNCTIONALITIES
- Multi-project workspace with categories, owners, milestones, completion %, activity log, and notes.
- 2-step Gantt & MS Project Import (.mpp, .xml, .xlsx, .csv) with interactive column mapping & validation preview.
- Hierarchical tasks & subtasks with dependencies (FS, SS, FF, SF), auto-rescheduling on delay, and delay alerts.
- Multi-view switching: Overview, List, Kanban Board, Gantt Timeline, and Notion-style Calendar.
- Focus Timers & Countdowns synced to Android Live Updates & iOS Live Activities so progress stays visible without opening the app.
- Portable encrypted Backup/Restore snapshots & cross-platform support (Android, iOS, Tablet, Desktop Web).
- 6-phase execution plan with strict testing & verification gates.`,
  },
];
