---
trigger: always_on
---

# Panduan Desain UI/UX - MSDSIS (MSDS Information System)

## 1. Filosofi & Prinsip Desain
Antarmuka MSDSIS mengadopsi pendekatan **GitHub Dark Mode**: fungsional, padat, minim distraksi visual, dan berorientasi pada data operasional. Aplikasi dirancang untuk pekerja dan staf pabrik dengan alur navigasi cepat tanpa elemen dekoratif berlebihan.

* **Fungsional & Data-First**: Utamakan kejelasan teks keselamatan kerja (P3K, simbol bahaya, nama bahan).
* **Flat & Crisp**: Tidak menggunakan efek blur (`backdrop-blur`), tidak menggunakan gradasi warna (*linear-gradient*), dan tidak menggunakan bayangan bersinar (*glow / neon shadow*).
* **Batas Halus (Border-Driven)**: Pemisahan antar elemen menggunakan garis tepi tipis 1px yang solid (`border border-neutral-800`), meniru arsitektur komponen GitHub.
* **Aksen Terukur**: Warna aksen hanya digunakan pada elemen interaksi krusial (CTA utama) dan status bahaya kritis, bukan sebagai pewarna latar atau dekorasi teks.

---

## 2. Palet Warna Resmi (Nike Palette)

| Nama Token | Hex | RGB | Penggunaan Utama |
| :--- | :--- | :--- | :--- |
| **Nike Black** | `#000000` | `0, 0, 0` | Latar belakang dasar aplikasi (*canvas/body background*). |
| **Cod Gray** | `#111111` | `17, 17, 17` | Latar belakang kartu (*card*), modal, bilah navigasi, dan input. |
| **Neutral Border** | `#262626` | `38, 38, 38` | Garis batas tipis 1px pada kartu, tombol sekunder, dan pemisah kolom. |
| **Mercury** | `#E5E5E5` | `229, 229, 229` | Teks sekunder, deskripsi pendukung, metadata, dan placeholder. |
| **White** | `#FFFFFF` | `255, 255, 255` | Teks judul utama, angka metrik penting, dan label formulir aktif. |
| **Nike Orange** | `#E9543B` | `233, 84, 59` | Tombol aksi utama (*Primary CTA*), tombol Scan QR, dan indikator bahaya. |

---

## 3. Aturan Tipografi & Penulisan Teks

* **Nama Sistem**: Gunakan secara konsisten nama **MSDSIS** dengan subjudul **MSDS Information System**.
* **Tanpa Teks Multi-Warna**: Judul utama (*H1/H2*) wajib berwarna putih solid (`#FFFFFF`). Dilarang memecah judul dengan kata yang diwarnai oranye di tengah kalimat.
* **Hilangkan Highlight Tag**: Jangan gunakan pill/badge oranye melayang di atas judul (seperti *"Sistem K3 Pabrik Sepatu Berbasis QR & Offline-First PWA"*).
* **Daftar Larangan Istilah (Blacklist Words)**:
  Hapus semua istilah teknis infrastruktur dan label demo berikut dari tampilan pengguna:
  * `Supabase` / `Supabase Live` / `Supabase Sync` / `Supabase Storage Caching`
  * `Footwear` / `K3 Pabrik`
  * `PWA Offline-First` / `Status Workbox PWA`
  * `Vercel Ready` / `Vercel Deploy`
* **Gaya Bahasa Operasional**:
  * Gunakan istilah teknis industri yang ringkas: "Lini Produksi", "Katalog Bahan Kimia", "Cetak Label QR", "Tindakan Darurat (P3K)".

---

## 4. Spesifikasi Komponen

### A. Bilah Navigasi Atas (Header)
* Menggunakan latar belakang `#000000` atau `#111111` dengan garis bawah solid 1px (`border-b border-[#262626]`).
* Sisi Kiri: Teks sederhana **MSDSIS** (Bold White) disertai label teks kecil `MSDS Information System` (Mercury `#E5E5E5`).
* Sisi Kanan: 
  * Indikator status jaringan yang minimalis (hanya titik indikator bulat hijau/abu-abu kecil tanpa teks berbelit).
  * Tombol navigasi cepat berbentuk tombol datar (`border border-[#262626] bg-[#111111] hover:bg-[#222222] text-[#E5E5E5]`).

### B. Kartu Konten (*Cards*)
* Latar belakang `#111111`, radius sudut sedang (`rounded-md` atau `rounded-lg`), dan garis tepi 1px (`border border-[#262626]`).
* Hindari penggunaan efek *glow* oranye pada pinggiran kartu.

### C. Tombol (*Buttons*)
1. **Primary Button (Scan / Aksi Kritis)**:
   * Latar belakang: `#E9543B` (Nike Orange).
   * Teks: `#FFFFFF` (Bold).
   * Garis tepi: Tanpa border atau border oranye solid seirama.
   * State hover: `#D8432A` (sedikit lebih gelap, tanpa pendaran cahaya).
2. **Secondary Button (Navigasi / Cetak / Filter)**:
   * Latar belakang: `#111111` atau `#1A1A1A`.
   * Teks: `#E5E5E5`.
   * Garis tepi: Solid 1px `#262626`.
   * State hover: Latar `#222222` dengan garis tepi `#404040`.

### D. Formulir & Kolom Pencarian
* Input fields menggunakan latar `#000000`, teks putih, garis tepi `#262626`, dan sudut `rounded-md`.
* State fokus (*focus ring*): Garis tepi solid `#E9543B` atau `#555555` tanpa bayangan kabur lebar.

### E. Badge & Simbol Bahaya GHS
* Badge kategori menggunakan latar gelap netral (`#1A1A1A`), teks abu-abu terang (`#E5E5E5`), dan border halus.
* Simbol piktogram GHS tetap mempertahankan format standar K3 (bingkai belah ketupat merah/oranye dengan simbol hitam di atas dasar putih) untuk kepatuhan regulasi keselamatan.

---

## 5. Tata Letak Halaman (Layout Architecture)

1. **Dashboard Utama (`/`)**:
   * Menghapus banner hero promosi yang memakan ruang vertikal.
   * Langsung menyajikan dua fungsi utama:
     * Bilah pencarian instan dan tombol cepat "Scan QR".
     * Tabel atau grid bersih berisi daftar "Lini Produksi" aktif beserta jumlah bahan kimia di dalamnya.
2. **Detail Lini Produksi (`/line/:slug`)**:
   * Header ringkas: Nama Lini, Lokasi Gedung/Area, dan tombol "Scan Lini Lain".
   * Daftar bahan kimia disusun dalam bentuk daftar kartu ringkas (*compact list*) dengan aksi cepat:
     * Tombol "P3K Darurat" (membuka modal panduan tindakan tanpa meninggalkan layar).
     * Tombol "Lihat Dokumen" (membuka pembaca PDF inline bersih).
3. **Panel Admin (`/admin`)**:
   * Layout dua kolom rapi khas dashboard teknis (GitHub Settings style):
     * Kolom form input/tambah bahan di sisi samping atau dalam tab tersendiri.
     * Tabel master data bahan dan lini dengan tombol aksi cetak stiker $50 \times 30\text{ mm}$ yang terstandarisasi.