<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import {
  QrCode,
  Download,
  Smartphone,
  Layers,
  ShieldAlert,
  FileText,
  CheckCircle2,
  ArrowRight,
  Search,
  Lock,
  AlertTriangle,
  X,
  ExternalLink,
  Cpu,
  Flame,
  Activity,
  CloudDownload,
  HardDrive,
  RefreshCw
} from 'lucide-vue-next';
import { isInstallAvailable, isAppInstalled, triggerInstallApp, detectDeviceType, deferredInstallPrompt } from '../lib/pwa-install';
import { isAdmin } from '../lib/auth';
import {
  isSyncing,
  syncStatus,
  syncMessage,
  lastSyncTime,
  syncStats,
  triggerSeamlessSync,
  initSyncStatus
} from '../lib/background-sync';

const router = useRouter();

// Modal panduan instalasi jika browser tidak mendukung auto-prompt
const isInstallGuideOpen = ref(false);
const deviceType = ref('desktop');
const installGuideTab = ref('desktop'); // 'android' | 'ios' | 'desktop'

onMounted(() => {
  const detected = detectDeviceType();
  deviceType.value = detected;
  installGuideTab.value = detected;
  initSyncStatus();
});

const handleInstallClick = async () => {
  // Cek apakah prompt instalasi native browser siap dipicu
  const hasPrompt = isInstallAvailable.value || deferredInstallPrompt.value || (typeof window !== 'undefined' && window.__pwaInstallPrompt);

  if (hasPrompt) {
    const outcome = await triggerInstallApp();
    if (outcome === 'accepted') {
      return;
    }
  }

  // Jika belum ada prompt atau perlu panduan manual, buka panduan sesuai perangkat saat ini
  installGuideTab.value = detectDeviceType();
  isInstallGuideOpen.value = true;
};
</script>

<template>
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-12">
    <!-- HERO SECTION -->
    <div class="border border-[#262626] bg-[#111111] rounded-lg p-6 sm:p-10 relative overflow-hidden">
      <div class="max-w-3xl space-y-4">
        <div class="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-[#1A1A1A] border border-[#262626]">
          <span class="w-2 h-2 rounded-full bg-[#E9543B]"></span>
          <span class="text-[11px] font-mono uppercase text-[#E5E5E5] tracking-wider">
            SDS Information System
          </span>
        </div>

        <h1 class="text-2xl sm:text-4xl font-bold text-[#FFFFFF] tracking-tight leading-tight">
          Akses Safety Data Sheet (SDS) Digital di PT ADIS DIMENSION FOOTWEAR
        </h1>

        <p class="text-sm sm:text-base text-[#E5E5E5] leading-relaxed">
          Sistem Quick Response Code untuk mempermudah akses SDS bahan kimia yang digunakan di area pabrik
        </p>

        <!-- Search Bar Entry Point: Akses Cepat ke Pencarian Bahan Kimia -->
        <div class="pt-2 max-w-xl">
          <router-link
            to="/search"
            class="group w-full bg-[#000000] hover:bg-[#0c0c0c] border border-[#262626] hover:border-[#E9543B]/60 rounded-md px-3.5 py-2.5 sm:py-3 flex items-center justify-between gap-3 cursor-pointer transition-all shadow-inner block"
          >
            <div class="flex items-center gap-2.5 min-w-0">
              <Search class="w-4 h-4 text-[#888888] group-hover:text-[#E9543B] transition-colors flex-shrink-0" />
              <span class="text-xs sm:text-sm text-[#888888] group-hover:text-[#DDDDDD] transition-colors truncate">
                Cari bahan kimia (nama, kode, APD, kategori)...
              </span>
            </div>
            <div class="flex items-center gap-1.5 flex-shrink-0">
              <span class="hidden sm:inline-block text-[10px] font-mono text-[#888888] group-hover:text-white bg-[#141414] border border-[#262626] px-1.5 py-0.5 rounded transition-colors">
                Cari Bahan
              </span>
              <ArrowRight class="w-3.5 h-3.5 text-[#888888] group-hover:text-[#E9543B] group-hover:translate-x-0.5 transition-all" />
            </div>
          </router-link>
        </div>

        <!-- CTA Buttons Row -->
        <div class="pt-2 flex flex-wrap items-center gap-3">
          <!-- CTA 1: Download Web App untuk Karyawan -->
          <button @click="handleInstallClick"
            class="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#E9543B] hover:bg-[#D8432A] text-white text-xs sm:text-sm font-semibold transition-colors shadow-sm">
            <Download class="w-4 h-4" />
            <span>{{ isAppInstalled ? 'Aplikasi Terpasang (Buka Panduan)' : 'Download Aplikasi' }}</span>
          </button>

          <!-- CTA 2: Buka Dashboard Lini -->
          <router-link to="/dashboard"
            class="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#FFFFFF] text-xs sm:text-sm font-medium border border-[#262626] transition-colors">
            <Layers class="w-4 h-4 text-[#888888]" />
            <span>Dashboard</span>
            <ArrowRight class="w-3.5 h-3.5 text-[#888888]" />
          </router-link>

          <!-- CTA 3: Scan QR Langsung -->
          <router-link to="/scanner"
            class="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#000000] hover:bg-[#1A1A1A] text-[#E5E5E5] hover:text-white text-xs sm:text-sm font-medium border border-[#262626] transition-colors">
            <QrCode class="w-4 h-4 text-[#E9543B]" />
            <span>Scan QR</span>
          </router-link>
        </div>
      </div>
    </div>

    <!-- BANNER PERSIAPAN DEADZONE / STATUS SINKRONISASI OFFLINE SEAMLESS -->
    <div
      class="border border-[#262626] bg-[#111111] rounded-lg p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div class="flex items-center gap-3">
        <div
          class="w-10 h-10 rounded bg-[#1A1A1A] border border-[#262626] flex items-center justify-center text-[#E9543B] flex-shrink-0">
          <RefreshCw v-if="isSyncing" class="w-5 h-5 animate-spin" />
          <HardDrive v-else class="w-5 h-5" />
        </div>
        <div>
          <div class="flex items-center gap-2">
            <h3 class="text-sm font-bold text-white">Status Offline Ready</h3>
            <!-- Jika sedang berlangsung -->
            <span v-if="isSyncing"
              class="text-[10px] font-mono text-[#E9543B] bg-[#1A1A1A] px-2 py-0.5 rounded border border-[#E9543B] flex items-center gap-1.5 animate-pulse">
              <span class="w-1.5 h-1.5 rounded-full bg-[#E9543B] animate-ping"></span>
              <span>Menyinkronkan Data</span>
            </span>
            <!-- Jika sudah pernah sync -->
            <span v-else-if="lastSyncTime"
              class="text-[10px] font-mono text-emerald-400 bg-[#1A1A1A] px-2 py-0.5 rounded border border-[#262626] flex items-center gap-1">
              <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
              <span>Ready</span>
            </span>
            <!-- Jika belum pernah sync -->
            <span v-else
              class="text-[10px] font-mono text-amber-400 bg-[#1A1A1A] px-2 py-0.5 rounded border border-[#262626] flex items-center gap-1">
              <span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
              <span>Belum Disinkronkan</span>
            </span>
          </div>
          <p class="text-xs text-[#888888] mt-0.5">
            <template v-if="isSyncing">
              {{ syncMessage || 'Mengunduh seluruh data dan berkas PDF ADIS Q-SDS...' }}
            </template>
            <template v-else-if="lastSyncTime">
              Terakhir diperbarui: {{ lastSyncTime.toLocaleDateString('id-ID', { hour: '2-digit', minute: '2-digit' }) }}
              <span v-if="syncStats" class="text-neutral-300 font-mono">
                &bull; ({{ syncStats.totalLines }} Bagian, {{ syncStats.totalChemicals }} Bahan, {{ syncStats.downloadedPdfs }} Berkas PDF)
              </span>. Dokumen ADIS Q-SDS siap dibuka tanpa sinyal.
            </template>
            <template v-else>
              Aplikasi secara otomatis menyinkronkan data di latar belakang saat online. Klik tombol untuk sinkronkan
              manual.
            </template>
          </p>
        </div>
      </div>

      <button @click="triggerSeamlessSync({ force: true })" :disabled="isSyncing"
        class="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-md bg-[#1A1A1A] hover:bg-[#222222] border-2 border-[#E9543B] text-white text-xs font-bold transition-all shadow-sm flex-shrink-0 disabled:opacity-60 disabled:cursor-not-allowed">
        <RefreshCw v-if="isSyncing" class="w-4 h-4 text-[#E9543B] animate-spin" />
        <CloudDownload v-else class="w-4 h-4 text-[#E9543B]" />
        <span>{{ isSyncing ? 'Loading...' : (lastSyncTime ? 'Update Data Offline' : 'Sync Now')
          }}</span>
      </button>
    </div>

    <!-- KHUSUS KARYAWAN: CARD UNDUH APLIKASI DI PONSEL -->
    <div
      class="border border-[#262626] bg-[#111111] rounded-lg p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
      <div class="flex items-start gap-4">
        <div
          class="w-12 h-12 rounded-md bg-[#000000] border border-[#262626] flex items-center justify-center text-[#E9543B] flex-shrink-0">
          <Smartphone class="w-6 h-6" />
        </div>
        <div class="space-y-1">
          <div class="flex items-center gap-2">
            <h2 class="text-base font-bold text-[#FFFFFF]">
              Aplikasi ADIS Q-SDS
            </h2>
          </div>
          <p class="text-xs text-[#E5E5E5] leading-relaxed max-w-2xl">
            Pasang aplikasi untuk akses dokumen ADIS Q-SDS secara offline dimanapun.
          </p>
        </div>
      </div>

      <div class="flex items-center gap-2 self-start md:self-auto flex-shrink-0">
        <button @click="handleInstallClick"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#E9543B] hover:bg-[#D8432A] text-white text-xs font-semibold transition-colors">
          <Download class="w-3.5 h-3.5" />
          <span>Download Aplikasi</span>
        </button>
        <button @click="isInstallGuideOpen = true"
          class="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] text-xs font-medium border border-[#262626] transition-colors">
          <span>Petunjuk Pemasangan</span>
        </button>
      </div>
    </div>

    <!-- TIGA FITUR UTAMA OPERASIONAL
    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div class="bg-[#111111] border border-[#262626] rounded-md p-5 space-y-2.5">
        <div
          class="w-8 h-8 rounded bg-[#1A1A1A] border border-[#262626] flex items-center justify-center text-[#E9543B]">
          <QrCode class="w-4 h-4" />
        </div>
        <h3 class="text-sm font-bold text-white">1. Scan Lembar QR Fisik</h3>
        <p class="text-xs text-[#888888] leading-relaxed">
          Pindai lembar kode QR yang ditempel pada stasiun kerja bagian untuk membuka katalog bahan aktif
          seketika.
        </p>
      </div>

      <div class="bg-[#111111] border border-[#262626] rounded-md p-5 space-y-2.5">
        <div
          class="w-8 h-8 rounded bg-[#1A1A1A] border border-[#262626] flex items-center justify-center text-[#E9543B]">
          <ShieldAlert class="w-4 h-4" />
        </div>
        <h3 class="text-sm font-bold text-white">2. Tindakan Darurat (P3K)</h3>
        <p class="text-xs text-[#888888] leading-relaxed">
          Akses panduan pertolongan pertama pada kecelakaan kerja (inhalasi, kulit, mata, tertelan) tanpa hambatan
          login.
        </p>
      </div>

      <div class="bg-[#111111] border border-[#262626] rounded-md p-5 space-y-2.5">
        <div
          class="w-8 h-8 rounded bg-[#1A1A1A] border border-[#262626] flex items-center justify-center text-[#E9543B]">
          <FileText class="w-4 h-4" />
        </div>
        <h3 class="text-sm font-bold text-white">3. Dokumen Resmi Vendor</h3>
        <p class="text-xs text-[#888888] leading-relaxed">
          Buka berkas PDF resmi dari pemasok material secara langsung di peramban tanpa mengunduh berkas ke memori
          ponsel.
        </p>
      </div>
    </div> -->

    <!-- PORTAL PETUGAS K3 & PROCUREMENT (ADMIN) -->
    <div
      class="border border-[#262626] bg-[#111111] rounded-lg p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div class="space-y-1">
        <div class="flex items-center gap-2">
          <Lock class="w-4 h-4 text-[#888888]" />
          <h2 class="text-sm font-bold text-[#FFFFFF]">
            Anda Admin/Officer? Login Kesini
          </h2>
        </div>
        <p class="text-xs text-[#888888] max-w-xl">
          Kelola data, cetak QR, dan lihat dashboard operasional.
        </p>
      </div>

      <div class="flex items-center gap-2">
        <router-link v-if="!isAdmin" to="/login"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#FFFFFF] text-xs font-semibold border border-[#262626] transition-colors">
          <Lock class="w-3.5 h-3.5 text-[#E9543B]" />
          <span>Login</span>
        </router-link>
        <router-link v-else to="/admin"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#E9543B] hover:bg-[#D8432A] text-white text-xs font-semibold transition-colors">
          <span>Buka Panel Admin</span>
          <ArrowRight class="w-3.5 h-3.5" />
        </router-link>
      </div>
    </div>

    <!-- MODAL PANDUAN CARA DOWNLOAD / PASANG WEB APP (PWA) -->
    <div v-if="isInstallGuideOpen"
      class="fixed inset-0 z-50 overflow-y-auto bg-black/85 flex items-center justify-center p-3 sm:p-4"
      @click.self="isInstallGuideOpen = false">
      <div
        class="bg-[#111111] border border-[#262626] rounded-md w-full max-w-lg overflow-hidden text-[#E5E5E5] shadow-2xl">
        <!-- Header Modal -->
        <div class="bg-[#111111] px-4 py-3.5 border-b border-[#262626] flex items-center justify-between">
          <div class="flex items-center gap-2">
            <Smartphone v-if="installGuideTab !== 'desktop'" class="w-4 h-4 text-[#E9543B]" />
            <Layers v-else class="w-4 h-4 text-[#E9543B]" />
            <h3 class="font-bold text-sm text-[#FFFFFF]">
              {{ installGuideTab === 'desktop' ? 'Panduan Pasang Aplikasi di Komputer / Laptop' : 'Cara Memasang Aplikasi di Ponsel' }}
            </h3>
          </div>
          <button @click="isInstallGuideOpen = false"
            class="p-1 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#888888] hover:text-[#FFFFFF] border border-[#262626] transition-colors">
            <X class="w-3.5 h-3.5" />
          </button>
        </div>

        <!-- Tab Pilihan Perangkat -->
        <div class="flex border-b border-[#262626] bg-[#000000] px-4 pt-2 gap-4 text-xs font-semibold">
          <button @click="installGuideTab = 'android'" class="pb-2 border-b-2 transition-colors"
            :class="installGuideTab === 'android' ? 'border-[#E9543B] text-white' : 'border-transparent text-[#888888] hover:text-white'">
            Android (Chrome)
          </button>
          <button @click="installGuideTab = 'ios'" class="pb-2 border-b-2 transition-colors"
            :class="installGuideTab === 'ios' ? 'border-[#E9543B] text-white' : 'border-transparent text-[#888888] hover:text-white'">
            iPhone (Safari)
          </button>
          <button @click="installGuideTab = 'desktop'" class="pb-2 border-b-2 transition-colors"
            :class="installGuideTab === 'desktop' ? 'border-[#E9543B] text-white' : 'border-transparent text-[#888888] hover:text-white'">
            Komputer / Laptop
          </button>
        </div>

        <!-- Isi Panduan -->
        <div class="p-5 space-y-4 text-xs">
          <!-- Android Guide -->
          <div v-if="installGuideTab === 'android'" class="space-y-3">
            <div class="flex items-start gap-2.5">
              <span
                class="w-5 h-5 rounded-full bg-[#1A1A1A] border border-[#262626] flex items-center justify-center font-mono text-[11px] text-[#E9543B] flex-shrink-0">1</span>
              <p>Buka halaman web ini di browser <strong>Google Chrome</strong>.</p>
            </div>
            <div class="flex items-start gap-2.5">
              <span
                class="w-5 h-5 rounded-full bg-[#1A1A1A] border border-[#262626] flex items-center justify-center font-mono text-[11px] text-[#E9543B] flex-shrink-0">2</span>
              <p>Tekan ikon menu titik tiga (<strong>&vellip;</strong>) di sudut kanan atas browser.</p>
            </div>
            <div class="flex items-start gap-2.5">
              <span
                class="w-5 h-5 rounded-full bg-[#1A1A1A] border border-[#262626] flex items-center justify-center font-mono text-[11px] text-[#E9543B] flex-shrink-0">3</span>
              <p>Pilih menu <strong>"Tambahkan ke Layar Utama"</strong> atau <strong>"Instal Aplikasi"</strong>.</p>
            </div>
            <div class="flex items-start gap-2.5">
              <span
                class="w-5 h-5 rounded-full bg-[#1A1A1A] border border-[#262626] flex items-center justify-center font-mono text-[11px] text-[#E9543B] flex-shrink-0">4</span>
              <p>Ikon aplikasi <strong>ADIS Q-SDS</strong> akan otomatis muncul di layar utama ponsel dan siap dibuka kapan
                saja.</p>
            </div>
          </div>

          <!-- iOS Guide -->
          <div v-else-if="installGuideTab === 'ios'" class="space-y-3">
            <div class="flex items-start gap-2.5">
              <span
                class="w-5 h-5 rounded-full bg-[#1A1A1A] border border-[#262626] flex items-center justify-center font-mono text-[11px] text-[#E9543B] flex-shrink-0">1</span>
              <p>Buka tautan ini menggunakan browser <strong>Safari</strong> di iPhone.</p>
            </div>
            <div class="flex items-start gap-2.5">
              <span
                class="w-5 h-5 rounded-full bg-[#1A1A1A] border border-[#262626] flex items-center justify-center font-mono text-[11px] text-[#E9543B] flex-shrink-0">2</span>
              <p>Tekan tombol <strong>Share</strong> (ikon kotak dengan panah ke atas di bilah bawah Safari).</p>
            </div>
            <div class="flex items-start gap-2.5">
              <span
                class="w-5 h-5 rounded-full bg-[#1A1A1A] border border-[#262626] flex items-center justify-center font-mono text-[11px] text-[#E9543B] flex-shrink-0">3</span>
              <p>Gulir ke bawah dan pilih opsi <strong>"Tambah ke Layar Utama" (Add to Home Screen)</strong>.</p>
            </div>
            <div class="flex items-start gap-2.5">
              <span
                class="w-5 h-5 rounded-full bg-[#1A1A1A] border border-[#262626] flex items-center justify-center font-mono text-[11px] text-[#E9543B] flex-shrink-0">4</span>
              <p>Tekan <strong>Tambah</strong> di sudut kanan atas untuk menyelesaikan.</p>
            </div>
          </div>

          <!-- Desktop Guide -->
          <div v-else class="space-y-3.5">
            <div class="p-3 bg-[#000000] border border-[#262626] rounded-md text-xs text-[#E5E5E5] space-y-1">
              <div class="font-semibold text-white flex items-center gap-1.5">
                <Download class="w-3.5 h-3.5 text-[#E9543B]" />
                <span>Instalasi Instan Melalui Bilah Browser:</span>
              </div>
              <p class="text-[#888888]">
                Browser Chrome / Edge di desktop menyediakan tombol instal langsung di bilah alamat URL atas.
              </p>
            </div>

            <div class="flex items-start gap-2.5">
              <span
                class="w-5 h-5 rounded-full bg-[#1A1A1A] border border-[#262626] flex items-center justify-center font-mono text-[11px] text-[#E9543B] flex-shrink-0">1</span>
              <p>Perhatikan sisi kanan <strong>bilah alamat (URL bar)</strong> di bagian paling atas peramban Anda.</p>
            </div>
            <div class="flex items-start gap-2.5">
              <span
                class="w-5 h-5 rounded-full bg-[#1A1A1A] border border-[#262626] flex items-center justify-center font-mono text-[11px] text-[#E9543B] flex-shrink-0">2</span>
              <p>Klik ikon <strong>"Instal ADIS Q-SDS"</strong> (berbentuk komputer kecil dengan panah ke bawah atau simbol
                ⊕).
              </p>
            </div>
            <div class="flex items-start gap-2.5">
              <span
                class="w-5 h-5 rounded-full bg-[#1A1A1A] border border-[#262626] flex items-center justify-center font-mono text-[11px] text-[#E9543B] flex-shrink-0">3</span>
              <p>Klik tombol <strong>"Instal"</strong> pada pop-up konfirmasi. Aplikasi Q-SDS akan terbuka di jendela
                mandiri tanpa tab peramban.</p>
            </div>
          </div>
        </div>

        <!-- Footer Modal -->
        <div class="bg-[#111111] px-4 py-3 border-t border-[#262626] flex items-center justify-between">
          <span class="text-[11px] text-[#888888]">ADIS Q-SDS Progressive Web App</span>
          <button @click="isInstallGuideOpen = false"
            class="px-3.5 py-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] hover:text-white text-xs font-medium border border-[#262626]">
            Mengerti &amp; Tutup
          </button>
        </div>
      </div>
    </div>

  </div>
</template>
