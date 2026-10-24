---
trigger: always_on
---

# Sistem Informasi MSDS Berbasis QR Code (Pabrik Sepatu) - Q-SDS

## 1. Latar Belakang & Masalah
Pada industri manufaktur alas kaki (sepatu), lini produksi seperti *Cutting*, *Assembling*, dan *Finishing* menggunakan berbagai bahan kimia khusus (misalnya lem *polyurethane*, *primer*, cairan pelarut/*cleaner*, dan *hardener*). Pekerja wajib memiliki akses instan ke dokumen *Material Safety Data Sheet* (MSDS) untuk mematuhi standar K3 dan penanganan darurat (P3K).

**Kendala Operasional:**
* Penggunaan dokumen fisik kertas mudah rusak akibat paparan lem/cairan, tercecer, dan memicu pemborosan.
* Distribusi dokumen keselamatan sering tertahan di divisi *Procurement* saat material baru datang dari pemasok.
* Sebagian titik lantai pabrik berada di area tanpa sinyal seluler (*deadzone*), menyulitkan akses dokumen secara daring saat terjadi kecelakaan kerja.
* **Kebutuhan EHS Compliance**: Risiko kehilangan jejak audit revisi dokumen (audit trail loss), ketidakpatuhan siklus tinjauan berkala 3 tahunan (expiry & review due date), serta potensi kesalahan penanganan bahan tanpa CAS Number dan identifikasi pemasok resmi.

---

## 2. Solusi & Konsep Sistem
Aplikasi web responsif berbasis Progressive Web App (PWA) yang mendigitalisasi distribusi lembar keselamatan berbasis **Lini Produksi (Production Line)** menggunakan **QR Code Label**.

* **Admin / Petugas K3 / Procurement**:
  1. Mengelola master data pemasok (*suppliers*) dan master bahan kimia (*chemicals*) lengkap dengan *CAS Number*.
  2. Mengelola riwayat dan siklus hidup dokumen keselamatan (*sds_versions*) mencakup nomor versi, tanggal berlaku, tanggal kedaluwarsa (3 tahun), dan status kepatuhan (*draft*, *approved*, *prohibited*, *archived*).
  3. Mengelola master lini produksi beserta lokasi spesifiknya di pabrik.
  4. Memetakan bahan kimia yang aktif digunakan pada lini produksi tertentu (relasi *many-to-many*).
  5. Menghasilkan dan mencetak stiker label QR code fisik ukuran $50 \times 30\text{ mm}$ untuk ditempelkan di stasiun kerja lini produksi.
* **Pekerja Lantai Produksi**:
  1. Memindai QR code di lini kerja untuk langsung membuka daftar bahan yang relevan di lini tersebut.
  2. Membaca ringkasan bahaya dan prosedur P3K darurat dalam hitungan detik tanpa hambatan login.
  3. Membuka berkas PDF MSDS resmi versi terbaru yang disetujui (*approved*) secara *inline preview* langsung di peramban tanpa mengunduh berkas ke penyimpanan ponsel.

---

## 3. Arsitektur Basis Data & Penyimpanan (Supabase)

Skema basis data relasional di Supabase dirancang untuk kepatuhan audit EHS:

### A. Tabel `suppliers` (Master Pemasok / Vendor)
Menyimpan katalog pemasok/produsen resmi bahan kimia:
* `id` (`uuid`, Primary Key, default `gen_random_uuid()`)
* `name` (`text`, Not Null) - Nama resmi vendor/pemasok
* `code` (`text`, Unique) - Kode identifikasi unik vendor (misal: `SUP-BASF`, `SUP-DJI`)
* `contact_info` (`text`) - Kontak teknis dan nomor darurat vendor
* `created_at` (`timestamptz`, default `now()`)

### B. Tabel `chemicals` (Master Entitas Bahan Kimia)
Menyimpan master entitas bahan kimia murni dan instruksi keselamatannya:
* `id` (`uuid`, Primary Key, default `gen_random_uuid()`)
* `name` (`text`, Not Null) - Nama dagang/teknis material (misal: *PU Primer 800*)
* `code` (`text`, Unique, Not Null) - Kode material internal/pabrik (misal: *CHM-PU800*)
* `category` (`text`) - Kategori proses (misal: *Primer*, *Adhesive*, *Hardener*)
* `cas_number` (`text`, Nullable) - Nomor registrasi global *Chemical Abstracts Service*
* `supplier_id` (`uuid`, Foreign Key ke `suppliers.id` ON DELETE SET NULL) - Relasi pemasok bahan
* `raw_sds_id` (`uuid`, Foreign Key ke `raw_sds.id` ON DELETE SET NULL) - Tautan ke arsip SDS mentah (jika ada)
* `ghs_symbols` (`jsonb`) - Daftar kode piktogram bahaya GHS (misal: `["GHS02", "GHS07"]`)
* `first_aid` (`jsonb`, Not Null) - Instruksi P3K (`inhalation`, `skin`, `eyes`, `ingestion`)
* `ppe_required` (`jsonb`) - Daftar APD wajib (misal: `["Respirator", "Nitrile Gloves"]`)
* `pdf_url` (`text`) - Tautan dokumen fallback untuk kompatibilitas mundur
* `created_at` (`timestamptz`, default `now()`)
* `updated_at` (`timestamptz`)

### C. Tabel `sds_versions` (Riwayat Revisi, Siklus Hidup & Audit Trail SDS)
Menyimpan riwayat setiap iterasi dokumen SDS untuk mencegah hilangnya jejak audit:
* `id` (`uuid`, Primary Key, default `gen_random_uuid()`)
* `chemical_id` (`uuid`, Foreign Key ke `chemicals.id` ON DELETE CASCADE)
* `raw_sds_id` (`uuid`, Foreign Key ke `raw_sds.id` ON DELETE SET NULL)
* `version_number` (`text`, Not Null) - Nomor versi dokumen (contoh: `'1.0'`, `'2.0'`)
* `effective_date` (`date`) - Tanggal rilis atau berlaku dokumen
* `expiry_date` (`date`) - Batas masa berlaku / batas waktu tinjau berkala (siklus 3 tahunan)
* `status` (`text`, Not Null) - Status kepatuhan dokumen (`'draft'`, `'approved'`, `'prohibited'`, `'archived'`)
* `pdf_url` (`text`) - Tautan berkas dokumen resmi untuk versi terkait di Supabase Storage
* `notes` (`text`) - Catatan ringkasan perubahan/revisi dokumen
* `created_at` (`timestamptz`, default `now()`)

### D. Tabel `production_lines` (Master Lini Kerja Lantai Pabrik)
Menyimpan data lini kerja di lantai pabrik:
* `id` (`uuid`, Primary Key, default `gen_random_uuid()`)
* `name` (`text`, Not Null) - Nama lini (misal: *Assembling Line 1*)
* `slug` (`text`, Unique, Not Null) - Identifier URL ramah scan (misal: `assembling-1`)
* `location` (`text`) - Lokasi fisik di pabrik (misal: *Gedung A Lantai 2*)
* `created_at` (`timestamptz`, default `now()`)

### E. Tabel Pivot `line_chemicals`
Menghubungkan relasi banyak-ke-banyak antara lini produksi dan bahan kimia aktif:
* `line_id` (`uuid`, Foreign Key ke `production_lines.id` ON DELETE CASCADE)
* `chemical_id` (`uuid`, Foreign Key ke `chemicals.id` ON DELETE CASCADE)
* Primary Key: `(line_id, chemical_id)`

### F. Supabase Storage (`msds-files`)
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
```

* **Kondisi Normal (Ada Jaringan Internet)**:
  Format isi QR code adalah tautan URL standar: `https://[domain-aplikasi]/line/:slug`. Pekerja cukup memindai menggunakan kamera bawaan ponsel pintar biasa tanpa membuka aplikasi terlebih dahulu.
* **Kondisi Luring / Deadzone Pabrik**:
  Pekerja membuka web-app PWA yang telah terpasang di ponsel. Pekerja menggunakan modul kamera pemindai internal (`/scanner`) yang ditenagai oleh `html5-qrcode`. Sistem membaca URL QR, mengekstrak parameter slug, dan mengambil data lini, bahan, serta dokumen dari cache lokal tanpa koneksi jaringan.
* **Strategi Workbox Caching (`vite-plugin-pwa`)**:
  * **Supabase REST API**: Menggunakan strategi `NetworkFirst` (`supabase-api-cache`) dengan masa kedaluwarsa 7 hari untuk menyajikan data terbaru jika online dan otomatis beralih ke cache saat offline.
  * **Supabase Storage (PDF)**: Menggunakan strategi `CacheFirst` (`supabase-storage-cache`) dengan masa kedaluwarsa 30 hari untuk memastikan dokumen PDF yang pernah dibuka tersimpan di memori ponsel.
  * **Fallback Layer (`src/lib/supabase.js`)**: Sinkronisasi lokal otomatis ke `localStorage` untuk menjamin ketersediaan data master saat inisialisasi awal.

---

## 5. Spesifikasi Fisik & Pencetakan Label
* **Ukuran Label Fisik**: $50 \times 30\text{ mm}$ (standar stiker industri).
* **Format QR Code**: Menggunakan pustaka `qrcode.vue` dengan tingkat koreksi kesalahan tinggi (*Error Correction Level H*) agar tetap terbaca jika stiker sedikit tergores atau terkena debu pabrik.
* **Styling Cetak**: Aturan `@page { size: 50mm 30mm; margin: 0; }` pada CSS dengan isolasi elemen cetak menggunakan `@media print`, siap digunakan langsung pada printer label desktop maupun printer industri (Zebra, TSC, Xprinter).

---

## 6. Rencana Tahapan Pengembangan (Roadmap)
* **Fase 1: Prototipe / Demo Interaktif (Tahap Saat Ini)**
  * **Stack**: Vite + Vue 3 (Composition API) + Tailwind CSS + Supabase.
  * **Hosting**: Vercel (HTTPS aktif untuk izin Service Worker dan Web Camera API).
  * **Fokus**: Validasi antarmuka, fungsionalitas pemindaian luring, pengujian cetak stiker, audit trail riwayat versi SDS, dan verifikasi alur kerja lapangan oleh pemangku kepentingan.
* **Fase 2: Implementasi Skala Penuh (Tahap Produksi)**
  * **Stack**: Migrasi ke Laravel + Vue 3 (Inertia.js).
  * **Autentikasi & Hak Akses**: Manajemen peran berbasis pengguna (RBAC) untuk Admin Procurement, Tim K3/HSE, dan Supervisor Produksi.
  * **Integrasi Cetak Lanjutan**: Integrasi perintah raw socket ZPL/TSPL langsung dari server Laravel ke printer label jaringan industri tanpa pop-up dialog peramban.
  * **Fitur Tambahan**: Notifikasi otomatis kedaluwarsa dokumen keselamatan berkala dan modul pelaporan insiden bahan kimia.