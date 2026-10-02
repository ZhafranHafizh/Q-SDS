<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { msdsService } from '../lib/supabase';
import { GHS_DATA } from '../lib/ghs-data';
import { PPE_DATA } from '../lib/ppe-data';
import GhsBadge from '../components/GhsBadge.vue';
import PpeBadge from '../components/PpeBadge.vue';
import InlinePdfViewer from '../components/InlinePdfViewer.vue';
import { 
  ArrowLeft, 
  AlertOctagon, 
  FileText, 
  FileUp,
  Layers, 
  Wind, 
  Hand, 
  Eye, 
  UtensilsCrossed, 
  ChevronRight, 
  Download, 
  RefreshCw, 
  Info, 
  MapPin, 
  CheckCircle2,
  ShieldAlert,
  HardDriveDownload,
  Search
} from 'lucide-vue-next';

const route = useRoute();
const router = useRouter();

const chemical = ref(null);
const loading = ref(true);
const errorMessage = ref(null);

// Modal PDF Viewer (MSDS Ready & SDS Raw)
const isPdfViewerOpen = ref(false);
const isRawPdfViewerOpen = ref(false);

const loadChemical = async () => {
  const idOrCode = route.params.id;
  if (!idOrCode) {
    errorMessage.value = 'Parameter bahan kimia tidak ditemukan.';
    loading.value = false;
    return;
  }

  loading.value = true;
  errorMessage.value = null;

  try {
    const { data, error } = await msdsService.getChemicalById(idOrCode);
    if (error || !data) {
      errorMessage.value = 'Bahan kimia tidak ditemukan dalam katalog sistem.';
      chemical.value = null;
    } else {
      chemical.value = data;
    }
  } catch (err) {
    console.error('Error loading chemical detail:', err);
    errorMessage.value = 'Terjadi kesalahan saat memuat data bahan kimia.';
  } finally {
    loading.value = false;
  }
};

const goBack = () => {
  if (window.history.length > 1) {
    router.back();
  } else {
    router.push('/search');
  }
};

onMounted(() => {
  loadChemical();
});

watch(() => route.params.id, () => {
  loadChemical();
});
</script>

<template>
  <div class="min-h-[85vh] max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-6">
    <!-- Top Bar: Tombol Kembali & Breadcrumb Navigasi -->
    <div class="flex items-center justify-between gap-3 border-b border-[#262626] pb-4">
      <div class="flex items-center gap-3">
        <button
          @click="goBack"
          type="button"
          class="inline-flex items-center justify-center w-9 h-9 rounded-md bg-[#111111] hover:bg-[#222222] border border-[#262626] text-[#E5E5E5] hover:text-white transition-colors flex-shrink-0"
          title="Kembali"
        >
          <ArrowLeft class="w-4 h-4" />
        </button>

        <div class="flex items-center gap-2 text-xs text-[#888888]">
          <router-link to="/search" class="hover:text-white transition-colors">
            Katalog Bahan
          </router-link>
          <span class="text-[#444444]">/</span>
          <span class="text-white font-medium truncate max-w-[200px] sm:max-w-xs">
            {{ chemical?.name || 'Detail Bahan' }}
          </span>
        </div>
      </div>

      <!-- Action Button: Buka PDF -->
      <button
        v-if="chemical"
        @click="isPdfViewerOpen = true"
        type="button"
        class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#E9543B] hover:bg-[#D8432A] text-white text-xs font-semibold transition-colors"
      >
        <FileText class="w-3.5 h-3.5" />
        <span>Buka Dokumen MSDS</span>
      </button>
    </div>

    <!-- STATE 1: LOADING SKELETON -->
    <div v-if="loading" class="py-16 text-center text-xs text-[#888888] space-y-3">
      <RefreshCw class="w-6 h-6 mx-auto animate-spin text-[#E9543B]" />
      <p>Memuat detail lembar keselamatan bahan...</p>
    </div>

    <!-- STATE 2: ERROR / NOT FOUND -->
    <div v-else-if="errorMessage || !chemical" class="bg-[#111111] border border-[#262626] rounded-lg p-10 text-center space-y-4">
      <div class="w-12 h-12 rounded-full bg-[#1A1A1A] border border-[#262626] flex items-center justify-center mx-auto text-[#E9543B]">
        <Info class="w-6 h-6" />
      </div>
      <div class="space-y-1">
        <h2 class="text-base font-bold text-white">Bahan Kimia Tidak Ditemukan</h2>
        <p class="text-xs text-[#888888] max-w-sm mx-auto">
          {{ errorMessage || 'Data bahan kimia yang Anda minta tidak tersedia di database atau cache lokal.' }}
        </p>
      </div>
      <router-link
        to="/search"
        class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#1A1A1A] hover:bg-[#222222] border border-[#262626] text-xs font-medium text-white transition-colors"
      >
        <Search class="w-3.5 h-3.5" />
        <span>Kembali ke Pencarian Bahan</span>
      </router-link>
    </div>

    <!-- STATE 3: KONTEN LENGKAP DETAIL BAHAN KIMIA -->
    <div v-else class="space-y-6">
      <!-- 1. HERO CARD: IDENTITAS MATERIAL -->
      <div class="bg-[#111111] border border-[#262626] rounded-lg p-4 sm:p-6 space-y-3">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="text-xs font-mono font-bold text-[#E9543B] bg-[#1A1A1A] border border-[#262626] px-2 py-0.5 rounded uppercase">
            {{ chemical.code }}
          </span>
          <span class="text-xs text-[#888888] bg-[#181818] border border-[#262626] px-2 py-0.5 rounded">
            {{ chemical.category || 'Bahan Kimia Industri' }}
          </span>
          <span 
            v-if="chemical.pdf_url"
            class="text-[11px] font-mono text-emerald-400 bg-emerald-950/30 border border-emerald-900/40 px-2 py-0.5 rounded inline-flex items-center gap-1"
          >
            <CheckCircle2 class="w-3 h-3" />
            <span>MSDS Terlampir</span>
          </span>
          <span 
            v-if="chemical.raw_sds"
            class="text-[11px] font-mono text-[#E9543B] bg-[#E9543B]/10 border border-[#E9543B]/30 px-2 py-0.5 rounded inline-flex items-center gap-1"
          >
            <FileUp class="w-3 h-3" />
            <span>SDS Raw Vendor Tersedia</span>
          </span>
        </div>

        <h1 class="text-2xl sm:text-3xl font-extrabold text-[#FFFFFF] tracking-tight">
          {{ chemical.name }}
        </h1>

        <p class="text-xs text-[#888888] leading-relaxed">
          Dokumen lembar data keselamatan bahan resmi (Material Safety Data Sheet) untuk standar keselamatan kerja operasional pabrik sepatu.
        </p>
      </div>

      <!-- 2. EMERGENCY FIRST AID SECTION (P3K DARURAT - HIGHLIGHTED) -->
      <div class="bg-[#111111] border border-[#262626] rounded-lg overflow-hidden space-y-0">
        <div class="bg-[#141414] px-4 sm:px-6 py-3.5 border-b border-[#262626] flex items-center justify-between">
          <div class="flex items-center gap-2">
            <div class="w-6 h-6 rounded bg-[#E9543B]/10 border border-[#E9543B]/30 flex items-center justify-center text-[#E9543B]">
              <AlertOctagon class="w-3.5 h-3.5" />
            </div>
            <h2 class="text-sm font-bold text-white tracking-tight">
              Tindakan Darurat Pertolongan Pertama (P3K)
            </h2>
          </div>
          <span class="text-[11px] font-mono text-[#E9543B] uppercase font-bold">
            Prioritas Keselamatan
          </span>
        </div>

        <!-- 4 Grid Tindakan P3K -->
        <div class="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#1e1e1e] p-2 sm:p-4 gap-3 md:gap-0">
          <!-- Inhalasi -->
          <div class="p-3 sm:p-4 space-y-2">
            <div class="flex items-center gap-2 text-xs font-semibold text-white">
              <div class="w-6 h-6 rounded bg-[#1A1A1A] border border-[#262626] flex items-center justify-center text-sky-400">
                <Wind class="w-3.5 h-3.5" />
              </div>
              <span>Terhirup (Inhalasi)</span>
            </div>
            <p class="text-xs text-[#CCCCCC] leading-relaxed pl-8">
              {{ chemical.first_aid?.inhalation || 'Pindahkan korban segera ke area berudara segar. Hubungi tim medis bila sesak napas.' }}
            </p>
          </div>

          <!-- Kulit -->
          <div class="p-3 sm:p-4 space-y-2">
            <div class="flex items-center gap-2 text-xs font-semibold text-white">
              <div class="w-6 h-6 rounded bg-[#1A1A1A] border border-[#262626] flex items-center justify-center text-amber-400">
                <Hand class="w-3.5 h-3.5" />
              </div>
              <span>Kontak Kulit</span>
            </div>
            <p class="text-xs text-[#CCCCCC] leading-relaxed pl-8">
              {{ chemical.first_aid?.skin || 'Tanggalkan pakaian terkontaminasi. Cuci kulit dengan air mengalir dan sabun antiseptik minimal 15 menit.' }}
            </p>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#1e1e1e] border-t border-[#1e1e1e] p-2 sm:p-4 gap-3 md:gap-0">
          <!-- Mata -->
          <div class="p-3 sm:p-4 space-y-2">
            <div class="flex items-center gap-2 text-xs font-semibold text-white">
              <div class="w-6 h-6 rounded bg-[#1A1A1A] border border-[#262626] flex items-center justify-center text-emerald-400">
                <Eye class="w-3.5 h-3.5" />
              </div>
              <span>Kontak Mata</span>
            </div>
            <p class="text-xs text-[#CCCCCC] leading-relaxed pl-8">
              {{ chemical.first_aid?.eyes || 'Bilas mata segera dengan air bersih mengalir minimal 15-20 menit dengan kelopak mata dibuka lebar. Rujuk ke dokter spesialis mata.' }}
            </p>
          </div>

          <!-- Tertelan -->
          <div class="p-3 sm:p-4 space-y-2">
            <div class="flex items-center gap-2 text-xs font-semibold text-white">
              <div class="w-6 h-6 rounded bg-[#1A1A1A] border border-[#262626] flex items-center justify-center text-rose-400">
                <UtensilsCrossed class="w-3.5 h-3.5" />
              </div>
              <span>Tertelan (Ingesti)</span>
            </div>
            <p class="text-xs text-[#CCCCCC] leading-relaxed pl-8">
              {{ chemical.first_aid?.ingestion || 'Jangan induksi muntah tanpa petunjuk medis. Berikan air jika korban sadar penuh dan segera bawa ke IGD rumah sakit.' }}
            </p>
          </div>
        </div>
      </div>

      <!-- 3. GHS & APD GRID -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <!-- Piktogram Bahaya GHS -->
        <div class="bg-[#111111] border border-[#262626] rounded-lg p-4 sm:p-5 space-y-3">
          <div class="flex items-center justify-between border-b border-[#262626] pb-2.5">
            <h3 class="text-xs font-mono uppercase text-[#888888] font-semibold">
              Piktogram Bahaya GHS
            </h3>
            <span class="text-[10px] font-mono text-[#666666]">
              {{ chemical.ghs_symbols?.length || 0 }} Teridentifikasi
            </span>
          </div>

          <div class="flex flex-wrap gap-2 pt-1">
            <template v-if="chemical.ghs_symbols && chemical.ghs_symbols.length > 0">
              <GhsBadge 
                v-for="sym in chemical.ghs_symbols" 
                :key="sym" 
                :symbol-key="sym"
              />
            </template>
            <div v-else class="text-xs text-[#888888] italic py-3">
              Tidak ada catatan bahaya spesifik GHS untuk bahan ini.
            </div>
          </div>
        </div>

        <!-- APD Wajib Digunakan -->
        <div class="bg-[#111111] border border-[#262626] rounded-lg p-4 sm:p-5 space-y-3">
          <div class="flex items-center justify-between border-b border-[#262626] pb-2.5">
            <h3 class="text-xs font-mono uppercase text-[#888888] font-semibold">
              Alat Pelindung Diri (APD) Wajib
            </h3>
            <span class="text-[10px] font-mono text-[#666666]">
              {{ chemical.ppe_required?.length || 0 }} Peralatan
            </span>
          </div>

          <div class="flex flex-wrap gap-2 pt-1">
            <template v-if="chemical.ppe_required && chemical.ppe_required.length > 0">
              <PpeBadge 
                v-for="ppe in chemical.ppe_required" 
                :key="ppe" 
                :ppe-key="ppe"
              />
            </template>
            <div v-else class="text-xs text-[#888888] italic py-3">
              Gunakan APD standar lantai pabrik sepatu.
            </div>
          </div>
        </div>
      </div>

      <!-- 4. LINI PRODUKSI PENGGUNA BAHAN INI -->
      <div class="bg-[#111111] border border-[#262626] rounded-lg p-4 sm:p-5 space-y-3">
        <div class="flex items-center justify-between border-b border-[#262626] pb-2.5">
          <div class="flex items-center gap-2">
            <Layers class="w-4 h-4 text-[#888888]" />
            <h3 class="text-xs font-mono uppercase text-[#888888] font-semibold">
              Lini Produksi yang Menggunakan Bahan Ini
            </h3>
          </div>
          <span class="text-[10px] font-mono text-[#666666]">
            {{ chemical.production_lines?.length || 0 }} Lini Kerja
          </span>
        </div>

        <div v-if="chemical.production_lines && chemical.production_lines.length > 0" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
          <router-link
            v-for="line in chemical.production_lines"
            :key="line.id"
            :to="`/line/${line.slug}`"
            class="group p-3 rounded-lg bg-[#0e0e0e] hover:bg-[#161616] border border-[#222222] hover:border-[#404040] transition-colors flex items-center justify-between"
          >
            <div class="space-y-0.5 truncate pr-2">
              <div class="text-xs font-semibold text-white group-hover:text-[#E9543B] transition-colors truncate">
                {{ line.name }}
              </div>
              <div class="text-[10px] text-[#777777] font-mono truncate flex items-center gap-1">
                <MapPin class="w-2.5 h-2.5 text-[#666666]" />
                <span>{{ line.location || 'Area Pabrik' }}</span>
              </div>
            </div>

            <ChevronRight class="w-3.5 h-3.5 text-[#666666] group-hover:text-white group-hover:translate-x-0.5 transition-all flex-shrink-0" />
          </router-link>
        </div>

        <div v-else class="text-xs text-[#888888] italic py-4 text-center bg-[#0d0d0d] rounded border border-[#222222]">
          Bahan kimia ini belum dipetakan ke lini produksi aktif di lantai pabrik.
        </div>
      </div>

      <!-- 5. KARTU DOKUMEN MSDS RESMI -->
      <div class="bg-[#111111] border border-[#262626] rounded-lg p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-lg bg-[#1A1A1A] border border-[#262626] flex items-center justify-center text-[#E9543B] flex-shrink-0">
            <FileText class="w-5 h-5" />
          </div>
          <div class="space-y-0.5">
            <h4 class="text-sm font-bold text-white">
              Dokumen PDF Material Safety Data Sheet (MSDS)
            </h4>
            <p class="text-xs text-[#888888]">
              Format digital standar perusahaan untuk panduan penanganan bahan kimia dan audit K3.
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2 w-full sm:w-auto">
          <button
            @click="isPdfViewerOpen = true"
            type="button"
            class="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-[#E9543B] hover:bg-[#D8432A] text-white text-xs font-semibold transition-colors"
          >
            <FileText class="w-3.5 h-3.5" />
            <span>Buka Dokumen PDF</span>
          </button>
        </div>
      </div>

      <!-- 6. KARTU DOKUMEN SDS MENTAH (RAW DARI VENDOR / PEMASOK) -->
      <div v-if="chemical.raw_sds" class="bg-[#111111] border border-[#262626] rounded-lg p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-lg bg-[#1A1A1A] border border-[#262626] flex items-center justify-center text-[#E9543B] flex-shrink-0">
            <FileUp class="w-5 h-5" />
          </div>
          <div class="space-y-0.5">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-[#1A1A1A] border border-[#262626] text-[#E9543B]">
                Dokumen Format Asli Vendor / Pemasok
              </span>
              <h4 class="text-sm font-bold text-white">
                {{ chemical.raw_sds.title }}
              </h4>
            </div>
            <p v-if="chemical.raw_sds.description" class="text-xs text-[#CCCCCC] leading-relaxed line-clamp-2">
              {{ chemical.raw_sds.description }}
            </p>
            <p v-else class="text-xs text-[#888888]">
              Berkas SDS mentah langsung dari pabrikan penyedia bahan untuk perbandingan dan verifikasi format asli.
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2 w-full sm:w-auto">
          <button
            v-if="chemical.raw_sds.pdf_url"
            @click="isRawPdfViewerOpen = true"
            type="button"
            class="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-[#1A1A1A] hover:bg-[#222222] border border-[#262626] hover:border-[#404040] text-white text-xs font-semibold transition-colors"
          >
            <FileUp class="w-3.5 h-3.5 text-[#E9543B]" />
            <span>Lihat SDS Format Raw</span>
          </button>
          <span v-else class="text-xs text-[#888888] italic">
            Berkas PDF mentah belum diunggah
          </span>
        </div>
      </div>
    </div>

    <!-- MODAL PENAMPIL DOKUMEN PDF MSDS (Dengan Fitur Pinch-to-Zoom) -->
    <InlinePdfViewer
      v-if="chemical"
      :is-open="isPdfViewerOpen"
      :chemical="chemical"
      @close="isPdfViewerOpen = false"
    />

    <!-- MODAL PENAMPIL DOKUMEN PDF SDS MENTAH (RAW VENDOR) -->
    <InlinePdfViewer
      v-if="chemical?.raw_sds?.pdf_url"
      :is-open="isRawPdfViewerOpen"
      :pdf-url="chemical.raw_sds.pdf_url"
      :title="`SDS Mentah (Vendor): ${chemical.raw_sds.title}`"
      @close="isRawPdfViewerOpen = false"
    />
  </div>
</template>
