---
trigger: always_on
---

# Sistem Informasi MSDS Berbasis QR Code (Pabrik Sepatu)

## 1. Latar Belakang & Masalah
Pada industri manufaktur alas kaki (sepatu), lini produksi seperti *Cutting*, *Assembling*, dan *Finishing* menggunakan berbagai bahan kimia khusus (misalnya lem *polyurethane*, *primer*, cairan pelarut/*cleaner*, dan *hardener*). Pekerja wajib memiliki akses instan ke dokumen *Material Safety Data Sheet* (MSDS) untuk mematuhi standar K3 dan penanganan darurat (P3K).

**Kendala Operasional:**
* Penggunaan dokumen fisik kertas mudah rusak akibat paparan lem/cairan, tercecer, dan memicu pemborosan.
* Distribusi dokumen keselamatan sering tertahan di divisi *Procurement* saat material baru datang dari pemasok.
* Sebagian titik lantai pabrik berada di area tanpa sinyal seluler (*deadzone*), menyulitkan akses dokumen secara daring saat terjadi kecelakaan kerja.

---

## 2. Solusi & Konsep Sistem
Aplikasi web responsif berbasis Progressive Web App (PWA) yang mendigitalisasi distribusi lembar keselamatan berbasis **Lini Produksi (Production Line)** menggunakan **QR Code Label**.

* **Admin / Petugas K3 / Procurement**:
  1. Mengelola master data bahan kimia, piktogram bahaya GHS, tindakan P3K, APD wajib, dan mengunggah berkas PDF MSDS langsung ke Supabase Storage.
  2. Mengelola master lini produksi beserta lokasi spesifiknya di pabrik.
  3. Memetakan bahan kimia yang aktif digunakan pada lini produksi tertentu (relasi *many-to-many*).
  4. Menghasilkan dan mencetak stiker label QR code fisik ukuran $50 \times 30\text{ mm}$ untuk ditempelkan di stasiun kerja lini produksi.
* **Pekerja Lantai Produksi**:
  1. Memindai QR code di lini kerja untuk langsung membuka daftar bahan yang relevan di lini tersebut.
  2. Membaca ringkasan bahaya dan prosedur P3K darurat dalam hitungan detik tanpa hambatan login.
  3. Membuka berkas PDF MSDS resmi secara *inline preview* langsung di peramban tanpa mengunduh berkas ke penyimpanan ponsel.

---

## 3. Arsitektur Basis Data & Penyimpanan (Supabase)

Skema basis data relasional di Supabase[cite: 2]:

### A. Tabel `chemicals`
Menyimpan katalog bahan kimia dan instruksi keselamatannya[cite: 2]:
* `id` (`uuid`, Primary Key, default `gen_random_uuid()`)[cite: 2]
* `name` (`text`, Not Null) - Nama dagang/teknis material[cite: 2]
* `code` (`text`, Unique, Not Null) - Kode material internal/vendor[cite: 2]
* `category` (`text`) - Kategori (misal: *Primer*, *Adhesive*, *Hardener*)[cite: 2]
* `ghs_symbols` (`jsonb`) - Daftar kode piktogram bahaya GHS (misal: `["GHS02", "GHS07"]`)[cite: 2]
* `first_aid` (`jsonb`, Not Null) - Instruksi P3K (`inhalation`, `skin`, `eyes`, `ingestion`)[cite: 2]
* `ppe_required` (`jsonb`) - Daftar APD wajib (misal: `["Respirator", "Nitrile Gloves"]`)[cite: 2]
* `pdf_url` (`text`) - Tautan berkas publik di Supabase Storage[cite: 2]
* `created_at` (`timestamptz`, default `now()`)[cite: 2]

### B. Tabel `production_lines`
Menyimpan data lini kerja di lantai pabrik[cite: 2]:
* `id` (`uuid`, Primary Key, default `gen_random_uuid()`)[cite: 2]
* `name` (`text`, Not Null) - Nama lini (misal: *Assembling Line 1*)[cite: 2]
* `slug` (`text`, Unique, Not Null) - Identifier URL ramah scan (misal: `assembling-1`)[cite: 2]
* `location` (`text`) - Lokasi fisik di pabrik (misal: *Gedung A Lantai 2*)[cite: 2]
* `created_at` (`timestamptz`, default `now()`)[cite: 2]

### C. Tabel Pivot `line_chemicals`
Menghubungkan relasi banyak-ke-banyak antara lini produksi dan bahan kimia[cite: 2]:
* `line_id` (`uuid`, Foreign Key ke `production_lines.id` on delete cascade)[cite: 2]
* `chemical_id` (`uuid`, Foreign Key ke `chemicals.id` on delete cascade)[cite: 2]
* Primary Key: `(line_id, chemical_id)`[cite: 2]

### D. Supabase Storage (`msds-files`)
* Bucket publik khusus untuk menampung berkas dokumen PDF MSDS dari vendor dengan hak akses baca anonim.

---

## 4. Mekanisme Offline-First & Pemindaian

Sistem dirancang untuk mengakomodasi dua skenario lapangan:

```text
                               ┌─ Ada Sinyal/Internet ──► Kamera Bawaan HP ──► Buka URL Langsung
                               │
Scan QR Code (URL Fisik) ──────┤
                               │
                               └─ Area Deadzone ────────► Buka Web-App (PWA) ──► Scanner Kamera Internal ──► Render Cache Lokal

Kondisi Normal (Ada Jaringan Internet):Format isi QR code adalah tautan URL standar: https://[domain-aplikasi]/line/:slug.Pekerja cukup memindai menggunakan kamera bawaan ponsel pintar biasa tanpa membuka aplikasi terlebih dahulu.Kondisi Luring / Deadzone Pabrik:Pekerja membuka web-app PWA yang telah terpasang di ponsel.Pekerja menggunakan modul kamera pemindai internal (/scanner) yang ditenagai oleh html5-qrcode.Sistem membaca URL QR, mengekstrak parameter slug, dan mengambil data lini, bahan, serta dokumen dari cache lokal tanpa koneksi jaringan.Strategi Workbox Caching (vite-plugin-pwa):Supabase REST API: Menggunakan strategi NetworkFirst (supabase-api-cache) dengan masa kedaluwarsa 7 hari untuk menyajikan data terbaru jika online dan otomatis beralih ke cache saat offline.Supabase Storage (PDF): Menggunakan strategi CacheFirst (supabase-storage-cache) dengan masa kedaluwarsa 30 hari untuk memastikan dokumen PDF yang pernah dibuka tersimpan di memori ponsel.Fallback Layer (src/lib/supabase.js): Sinkronisasi lokal otomatis ke localStorage untuk menjamin ketersediaan data master saat inisialisasi awal.5. Spesifikasi Fisik & Pencetakan LabelUkuran Label Fisik: $50 \times 30\text{ mm}$ (standar stiker industri).Format QR Code: Menggunakan pustaka qrcode.vue dengan tingkat koreksi kesalahan tinggi (Error Correction Level H) agar tetap terbaca jika stiker sedikit tergores atau terkena debu pabrik.Styling Cetak: Aturan @page { size: 50mm 30mm; margin: 0; } pada CSS dengan isolasi elemen cetak menggunakan @media print, siap digunakan langsung pada printer label desktop maupun printer industri (Zebra, TSC, Xprinter).6. Rencana Tahapan Pengembangan (Roadmap)Fase 1: Prototipe / Demo Interaktif (Tahap Saat Ini)Stack: Vite + Vue 3 (Composition API) + Tailwind CSS + Supabase.Hosting: Vercel (HTTPS aktif untuk izin Service Worker dan Web Camera API).Fokus: Validasi antarmuka, fungsionalitas pemindaian luring, pengujian cetak stiker, dan verifikasi alur kerja lapangan oleh pemangku kepentingan.Fase 2: Implementasi Skala Penuh (Tahap Produksi)Stack: Migrasi ke Laravel + Vue 3 (Inertia.js).Autentikasi & Hak Akses: Manajemen peran berbasis pengguna (RBAC) untuk Admin Procurement, Tim K3/HSE, dan Supervisor Produksi.Integrasi Cetak Lanjutan: Integrasi perintah raw socket ZPL/TSPL langsung dari server Laravel ke printer label jaringan industri tanpa pop-up dialog peramban.Fitur Tambahan: Audit log riwayat revisi dokumen MSDS dan notifikasi kedaluwarsa dokumen keselamatan berkala.