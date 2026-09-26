# Web-App MSDS QR Code Pabrik Sepatu (Offline-First PWA)

Aplikasi Web Portabel K3 (Keselamatan dan Kesehatan Kerja) untuk memindai kode QR pada lini produksi pabrik sepatu dan mengakses **Lembar Data Keselamatan Bahan (MSDS)** serta tindakan darurat **P3K** secara instan.

Dibangun dengan arsitektur **Offline-First PWA** sehingga seluruh informasi bahan kimia, simbol GHS, APD yang diwajibkan, dan dokumen PDF dari Supabase Storage tetap dapat dibuka oleh operator dan supervisor di area pabrik tanpa sinyal internet (*deadzone*).

---

## 🛠️ Tech Stack & Dependensi
- **Framework UI**: [Vue 3](https://vuejs.org/) (Composition API `<script setup>`)
- **Bundler & Build Tool**: [Vite](https://vitejs.dev/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/) (Industrial Safety Theme & Print Styling)
- **Backend & Storage**: [Supabase](https://supabase.com/) (`@supabase/supabase-js`)
- **Offline & PWA Caching**: [`vite-plugin-pwa`](https://vite-pwa-org.netlify.app/) (Workbox Runtime Caching)
- **Kamera Pemindai QR**: [`html5-qrcode`](https://github.com/mebjas/html5-qrcode)
- **Generator QR Code**: [`qrcode.vue`](https://github.com/scopewu/qrcode.vue)
- **Ikonografi K3**: [`lucide-vue-next`](https://lucide.dev/)
- **Deployment Platform**: [Vercel](https://vercel.com/) (Single Page Application Ready)

---

## 📁 Struktur Direktori Proyek
```
MSDS/
├── public/
│   ├── sample-msds.pdf        # Berkas PDF contoh untuk pengujian offline
│   ├── pwa-192x192.png        # Ikon PWA standar
│   ├── pwa-512x512.png        # Ikon PWA maskable
│   └── vite.svg               # Logo industrial safety
├── src/
│   ├── assets/
│   │   └── main.css           # Styling Tailwind & CSS Cetak Stiker @media print 50x30mm
│   ├── components/
│   │   ├── AppHeader.vue      # Header dengan Indikator Status Jaringan Reaktif (Online/Offline)
│   │   ├── FirstAidModal.vue  # Modal Tanggap Darurat P3K Cepat (Inhalasi, Kulit, Mata, Tertelan)
│   │   ├── GhsBadge.vue       # Piktogram Bahaya GHS (GHS02, GHS06, GHS08, dll.)
│   │   ├── InlinePdfViewer.vue# Penampil Dokumen MSDS PDF Inline tanpa Unduh Paksa
│   │   ├── PpeBadge.vue       # Ringkasan Wajib Alat Pelindung Diri (APD) Pabrik Sepatu
│   │   └── QrLabelModal.vue   # Modal Cetak Label Stiker Mesin/Lini Ukuran 50 x 30 mm
│   ├── lib/
│   │   ├── ghs-data.js        # Master Data Bahaya GHS dan Warna Standar K3
│   │   ├── mock-seed.js       # Data Awal Bahan Kimia & Lini Pabrik Sepatu
│   │   ├── ppe-data.js        # Master Data APD (Respirator, Sarung Tangan Butil/Nitril, Goggles)
│   │   └── supabase.js        # Inisialisasi Klien Supabase & Layer Sinkronisasi Offline Cache
│   ├── router/
│   │   └── index.js           # Konfigurasi Vue Router (/, /line/:slug, /scanner, /admin)
│   ├── views/
│   │   ├── AdminView.vue      # Manajemen Bahan, Upload PDF ke Storage, Buat Lini & Cetak Label
│   │   ├── HomeView.vue       # Dashboard Utama Pabrik Sepatu & Selektor Lini Cepat
│   │   ├── LineDetailView.vue # Tampilan MSDS (/line/:slug) Query Supabase & Modal P3K
│   │   └── ScannerView.vue    # Pemindai Kamera QR html5-qrcode & Parser URL Slug
│   ├── App.vue                # Root Layout dengan Notifikasi Pembaruan PWA
│   └── main.js                # Registrasi Service Worker & Inisialisasi Aplikasi
├── .env.example               # Contoh Variabel Lingkungan
├── .env                       # Konfigurasi Supabase Lokal
├── supabase-schema.sql        # Skrip SQL Lengkap: Tabel, RLS Policy, Bucket Storage, Seed Data
├── tailwind.config.js         # Konfigurasi Palet Warna K3 & Media Query Cetak
├── vercel.json                # Konfigurasi SPA Rewrites & Header Cache SW Vercel
└── vite.config.js             # Konfigurasi Vite & Workbox PWA Runtime Caching
```

---

## 🗄️ Menyiapkan Supabase (Database & Storage)

1. Buat proyek baru di [Supabase Dashboard](https://supabase.com/dashboard).
2. Buka menu **SQL Editor** pada sidebar kiri.
3. Buka file `supabase-schema.sql` di root proyek ini, salin seluruh kodenya, lalu tempelkan ke SQL Editor dan klik **Run**.
4. Skrip tersebut otomatis membuat:
   - **Tabel `chemicals`**: Menyimpan master data bahan kimia, piktogram GHS, petunjuk P3K JSON, APD, dan tautan PDF.
   - **Tabel `production_lines`**: Menyimpan daftar lini pabrik (nama, slug, lokasi).
   - **Tabel Pivot `line_chemicals`**: Menghubungkan bahan kimia yang dipakai pada lini terkait.
   - **Row Level Security (RLS)**: Hak akses `SELECT` publik untuk anonim dan izin demo admin.
   - **Storage Bucket `msds-files`**: Bucket berhak akses baca publik dengan izin upload berkas PDF.
   - **Seed Data**: Data awal PU Primer 800, Super 88 Adhesive, Desmodur Hardener RFE, serta Lini `assembling-1` dan `finishing-b`.

---

## ⚙️ Konfigurasi Variabel Lingkungan (`.env`)

Buka berkas `.env` dan perbarui dengan kredensial proyek Supabase Anda (bisa didapatkan di **Project Settings -> API**):

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
VITE_APP_BASE_URL=https://msds-shoe-factory.vercel.app
```

> **Catatan Demo Out-of-the-Box**: Jika Anda belum mengisi kredensial Supabase, aplikasi tetap dapat dijalankan dan diuji 100% menggunakan *offline fallback repository* yang otomatis tersinkronisasi ke `localStorage`.

---

## 🚀 Menjalankan Aplikasi Secara Lokal

```bash
# 1. Masuk ke direktori proyek
cd MSDS

# 2. Instal seluruh dependensi
npm install

# 3. Jalankan server pengembangan lokal
npm run dev
```

Buka URL yang ditampilkan di terminal (biasanya `http://localhost:5173/`).

---

## 📶 Fungsionalitas Offline-First PWA (Deadzone Testing)

Di pabrik sepatu, area soling dan gudang bahan kimia sering kali berada di basement atau zona terlindung logam (*deadzone*) tanpa sinyal seluler atau Wi-Fi.

Sistem ini dikonfigurasi pada `vite.config.js` dengan strategi **Workbox Runtime Caching**:
1. **REST API Supabase (`NetworkFirst`)**:
   Mencoba mengambil data lini terbaru dari server. Jika di deadzone, data langsung disajikan dari cache lokal perangkat (berlaku hingga 7 hari).
2. **Berkas PDF Supabase Storage (`CacheFirst`)**:
   Berkas PDF MSDS yang telah dilihat sekali akan dicache di penyimpanan perangkat (berlaku hingga 30 hari). Operator tetap dapat membaca dokumen lembar keselamatan saat internet terputus.
3. **Indikator Jaringan Reaktif**:
   Header aplikasi secara otomatis berubah:
   - 🟢 `ONLINE (Supabase Sync)` saat terhubung.
   - 🟡 `OFFLINE MODE (PWA)` saat masuk ke zona tanpa sinyal, lengkap dengan *banner warning* interaktif.

---

## 🏷️ Cetak Stiker Label QR Ukuran 50 &times; 30 mm

1. Buka menu **Admin & Label** (`/admin`) atau buka halaman detail lini produksi mana saja (`/line/:slug`).
2. Klik tombol **Cetak Label QR (50x30mm)**.
3. Muncul modal pratinjau yang menampilkan tata letak stiker dengan dimensi fisik akurat.
4. Klik **Cetak Label Sekarang (Ctrl+P)**.
5. Dialog cetak browser akan terbuka dengan pengaturan `@media print` otomatis:
   - Ukuran kertas: `50mm x 30mm` (margin: `0mm`).
   - Semua elemen UI, navigasi, dan tombol disembunyikan.
   - Hanya kartu label QR beresolusi tinggi dengan tingkat koreksi *Level H* yang dicetak ke printer label (Zebra, TSC, Xprinter, dsb.).

---

## 🌐 Panduan Deploy ke Vercel

Proyek ini telah dilengkapi dengan berkas `vercel.json` untuk menangani routing SPA (Single Page Application) dan header Service Worker:

```bash
# Menggunakan Vercel CLI:
npm i -g vercel
vercel

# Atau push ke GitHub dan import repository di dashboard Vercel.
# Konfigurasikan Environment Variables pada dashboard Vercel:
# - VITE_SUPABASE_URL
# - VITE_SUPABASE_ANON_KEY
# - VITE_APP_BASE_URL
```
