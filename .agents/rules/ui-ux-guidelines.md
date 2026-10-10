---
trigger: always_on
---

# Panduan Desain UI/UX - Q-SDS

## 1. Filosofi & Prinsip Desain
Antarmuka Q-SDS mengadopsi pendekatan **GitHub Light Mode**: sangat bersih, fungsional, padat, minim distraksi visual, dan berorientasi pada data operasional. Aplikasi dirancang untuk pekerja dan staf pabrik dengan alur kerja cepat tanpa elemen dekoratif berlebihan.

- **Fungsional & Data-First**: Utamakan keterbacaan instan teks keselamatan kerja (prosedur P3K, piktogram bahaya GHS, dan nama bahan kimia).
- **Flat & Crisp**: Tidak menggunakan efek blur (`backdrop-blur`), tidak menggunakan gradasi warna (*linear-gradient*), dan tidak menggunakan bayangan tebal/pendaran cahaya (*glow*).
- **Batas Halus (Border-Driven)**: Pemisahan antar elemen menggunakan garis tepi tipis 1px yang solid (`border border-[#D0D7DE]`), meniru standar antarmuka GitHub.
- **Aksen Terukur (ADF Blue)**: Warna biru dari logo resmi ADF digunakan secara presisi untuk aksi utama (CTA), tautan penting, dan penanda fokus aktif.

---

## 2. Palet Warna Resmi (GitHub Light + ADF Blue)

| Nama Token | Hex | RGB | Penggunaan Utama |
| :--- | :--- | :--- | :--- |
| **Pure White** | `#FFFFFF` | `255, 255, 255` | Latar utama kartu (*card*), modal, bilah navigasi, dan dropdown. |
| **Canvas Gray** | `#F6F8FA` | `246, 248, 250` | Latar belakang dasar aplikasi (*body canvas*) dan header tabel/input. |
| **Subtle Border** | `#D0D7DE` | `208, 215, 222` | Garis batas tipis 1px pada kartu, modal, input, dan pemisah baris. |
| **Border Hover** | `#8C959F` | `140, 149, 159` | Garis batas saat kursor melintas (*hover state*). |
| **Text Primary** | `#1F2328` | `31, 35, 40` | Teks judul utama, isi tabel, angka metrik, dan label formulir aktif. |
| **Text Secondary** | `#656D76` | `101, 109, 118` | Teks deskripsi pendukung, metadata, subjudul, dan placeholder input. |
| **ADF Blue** | `#24338A` | `36, 51, 138` | Tombol aksi utama (*Primary CTA*), tombol Scan QR, dan fokus aktif. |
| **ADF Blue Hover**| `#1B2773` | `27, 39, 115` | State hover untuk tombol utama (biru lebih pekat tanpa glow). |

---

## 3. Aturan Tipografi & Penulisan Teks

- **Nama Sistem**: Gunakan secara konsisten nama **Q-SDS** di seluruh antarmuka, judul dokumen, metadata, maupun header.
- **Judul Monokrom**: Judul utama (*H1/H2/H3*) wajib berwarna hitam pekat satu warna (`#1F2328`). Dilarang memecah judul dengan pewarnaan aksen di tengah kalimat.
- **Hilangkan Highlight Tag**: Jangan gunakan badge/pill melayang di atas judul (seperti *"Sistem K3 Pabrik Sepatu Berbasis QR & Offline-First PWA"*).
- **Daftar Larangan Istilah (Blacklist Words)**:
  Hapus semua istilah infrastruktur teknis dan label lama berikut dari tampilan pengguna:
  * `MSDSIS` / `MSDS Information System`
  * `Supabase` / `Supabase Live` / `Supabase Sync` / `Supabase Storage Caching`
  * `Footwear` / `K3 Pabrik`
  * `PWA Offline-First` / `Status Workbox PWA`
  * `Vercel Ready` / `Vercel Deploy`
- **Gaya Bahasa Operasional**:
  Gunakan istilah industri yang ringkas: "Lini Produksi", "Katalog Bahan Kimia", "Arsip SDS Mentah", "SDS Ready", "Cetak Label QR", "Tindakan Darurat (P3K)".

---

## 4. Spesifikasi Komponen

### A. Bilah Navigasi Atas (Header)
- Latar belakang putih bersih (`#FFFFFF`) dengan garis bawah tipis solid 1px (`border-b border-[#D0D7DE]`).
- Sisi Kiri: Logo ADF bersebelahan dengan teks **Q-SDS** (Bold `#1F2328`).
- Sisi Kanan:
  * Indikator status jaringan minimalis: titik bulat kecil hijau/abu-abu (6px) dengan label teks ringkas "Online" / "Offline".
  * Tombol navigasi sekunder datar (`border border-[#D0D7DE] bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] px-3 py-1.5 rounded-md text-sm`).
  * Tombol aksi "Scan QR" menggunakan warna ADF Blue (`bg-[#24338A] hover:bg-[#1B2773] text-white`).

### B. Kartu Konten (*Cards*) & Metrik
- Latar belakang `#FFFFFF`, sudut membulat standar (`rounded-md` atau `rounded-lg`), dan garis batas 1px solid (`border border-[#D0D7DE]`).
- Efek hover: `hover:border-[#8C959F]` tanpa bayangan besar atau perubahan warna mencolok.

### C. Tombol (*Buttons*)
1. **Primary Button (Scan / Simpan / Aksi Utama)**:
   * Latar belakang: `#24338A` (ADF Blue).
   * Teks: `#FFFFFF` (Font medium/semibold).
   * Garis tepi: Tanpa border atau border biru solid senada.
   * State hover: `#1B2773` (sedikit lebih gelap, tanpa glow).
2. **Secondary Button (Navigasi / Cetak / P3K / Filter)**:
   * Latar belakang: `#F6F8FA`.
   * Teks: `#1F2328`.
   * Garis tepi: Solid 1px `#D0D7DE`.
   * State hover: Latar `#EAEFF2` dengan garis tepi `#8C959F`.

### D. Formulir & Kolom Pencarian
- Input fields menggunakan latar `#FFFFFF` atau `#F6F8FA`, teks `#1F2328`, garis tepi `#D0D7DE`, dan sudut `rounded-md`.
- Placeholder menggunakan `#656D76`.
- State fokus (*focus ring*): Garis tepi solid `#24338A` dengan ring tipis tanpa blur.

### E. Badge & Simbol Bahaya GHS
- Badge kategori/lini menggunakan latar netral terang (`#F6F8FA`), teks abu-abu gelap (`#656D76`), dan border halus `#D0D7DE`.
- Simbol piktogram GHS tetap mempertahankan standar K3 resmi (bingkai belah ketupat merah dengan simbol hitam di atas dasar putih).

---

## 5. Tata Letak Halaman (Layout Architecture)

1. **Dashboard Utama (`/`)**:
   * Latar belakang kanvas `#F6F8FA`.
   * Baris atas: Kolom pencarian instan dan tombol cepat "Scan QR".
   * Baris metrik: Kotak ringkas berisi angka esensial (jumlah lini aktif, bahan terdaftar) dengan batas tipis solid.
   * Daftar Lini Produksi: Grid atau tabel kartu putih bersih (`#FFFFFF`) dengan nama lini, lokasi gedung, jumlah bahan, dan tombol navigasi langsung.
2. **Detail Lini Produksi (`/line/:slug`)**:
   * Header ringkas: Nama Lini, Lokasi Gedung/Area, dan tombol kembali "Semua Lini".
   * Daftar bahan kimia tersusun dalam bentuk kartu ringkas atau baris tabel datar dengan dua aksi cepat:
     * Tombol "P3K Darurat" (Secondary button abu-abu).
     * Tombol "Lihat Dokumen" (Primary button ADF Blue).
3. **Panel Admin (`/admin`)**:
   * Tata letak terstruktur khas *GitHub Repository Settings*.
   * Navigasi tab yang jelas: "Arsip SDS Mentah", "SDS Ready (Lini Produksi)", dan "Daftar Lini".
   * Formulir input yang rapi dan tabel data dengan header berwarna `#F6F8FA` serta border pembatas `#D0D7DE`.
4. **Modal Dialogs (`FirstAidModal.vue`, `InlinePdfViewer.vue`, `QrLabelModal.vue`)**:
   * Latar overlay: Hitam transparan lembut (`bg-black/40`).
   * Bodi modal: `#FFFFFF` dengan garis tepi tipis `#D0D7DE` dan bayangan lembut (`shadow-lg`).
   * Tombol tutup silang (X) yang bersih di pojok kanan atas.