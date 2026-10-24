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
  Search,
  ShieldCheck,
  Calendar,
  Building2,
  Clock,
  History,
  UserCheck,
  Maximize2,
  FlaskConical
} from 'lucide-vue-next';
import VersionHistoryModal from '../components/VersionHistoryModal.vue';
import { 
  formatComplianceDate, 
  formatComplianceDateTime, 
  sortAuditTrailVersions,
  isExpired,
  isNearExpiry,
  isProhibited 
} from '../lib/compliance';

const route = useRoute();
const router = useRouter();

const chemical = ref(null);
const loading = ref(true);
const errorMessage = ref(null);

// Modal Audit Trail (View-Only Karyawan) & PDF Viewer
const isAuditModalOpen = ref(false);
const isPdfViewerOpen = ref(false);
const isRawPdfViewerOpen = ref(false);
const activeViewerPdfUrl = ref(null);
const activeViewerTitle = ref(null);

// Pengurutan Audit Trail (View-Only Karyawan)
// 'lifecycle' (Draft -> Approved -> Dilarang) | 'chronological' | 'latest'
const auditSortMode = ref('lifecycle');

const sortedAuditVersions = computed(() => {
  return sortAuditTrailVersions(chemical.value?.sds_versions || [], auditSortMode.value);
});

const previewSpecificPdf = (url, title) => {
  activeViewerPdfUrl.value = url;
  activeViewerTitle.value = title;
  isPdfViewerOpen.value = true;
};

const getStatusBadgeClass = (status) => {
  switch (String(status).toLowerCase()) {
    case 'approved':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'prohibited':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'draft':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'archived':
    default:
      return 'bg-[#F6F8FA] text-[#656D76] border-[#D0D7DE]';
  }
};

const getStatusLabel = (status) => {
  switch (String(status).toLowerCase()) {
    case 'approved': return 'Approved (Resmi)';
    case 'prohibited': return 'Prohibited (Dilarang)';
    case 'draft': return 'Draft (Peninjauan)';
    case 'archived': return 'Archived (Arsip)';
    default: return status;
  }
};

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
    <div class="flex items-center justify-between gap-2.5 sm:gap-4 border-b border-[#D0D7DE] pb-3 sm:pb-4">
      <div class="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <button
          @click="goBack"
          type="button"
          class="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] border border-[#D0D7DE] hover:border-[#8C959F] text-[#1F2328] transition-colors flex-shrink-0"
          title="Kembali"
        >
          <ArrowLeft class="w-4 h-4" />
        </button>

        <div class="flex items-center gap-1.5 sm:gap-2 text-xs text-[#656D76] min-w-0 truncate">
          <router-link to="/search" class="hover:text-[#1F2328] transition-colors flex-shrink-0">
            Katalog
          </router-link>
          <span class="text-[#D0D7DE] flex-shrink-0">/</span>
          <span class="text-[#1F2328] font-semibold truncate" :title="chemical?.name">
            {{ chemical?.name || 'Detail Bahan' }}
          </span>
        </div>
      </div>

      <!-- Action Buttons -->
      <div v-if="chemical" class="flex items-center gap-2 flex-shrink-0">
        <!-- Tombol Audit Trail (View Only Karyawan) -->
        <button
          @click="isAuditModalOpen = true"
          type="button"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] border border-[#D0D7DE] hover:border-[#8C959F] text-[#1F2328] text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
          title="Lihat riwayat lengkap audit trail perubahan dokumen SDS (View-Only)"
        >
          <History class="w-3.5 h-3.5 text-[#24338A] flex-shrink-0" />
          <span class="hidden sm:inline">Audit Trail Dokumen</span>
          <span class="sm:hidden">Audit Trail</span>
        </button>

        <!-- Action Button: Buka PDF -->
        <button
          @click="isPdfViewerOpen = true"
          type="button"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#24338A] hover:bg-[#1B2773] text-white text-xs font-semibold whitespace-nowrap flex-shrink-0 transition-colors shadow-sm cursor-pointer"
        >
          <FileText class="w-3.5 h-3.5 flex-shrink-0" />
          <span class="hidden sm:inline">Buka Dokumen ADIS Q-SDS</span>
          <span class="sm:hidden">Lihat SDS</span>
        </button>
      </div>
    </div>

    <!-- STATE 1: LOADING SKELETON -->
    <div v-if="loading" class="py-16 text-center text-xs text-[#656D76] space-y-3">
      <RefreshCw class="w-6 h-6 mx-auto animate-spin text-[#24338A]" />
      <p>Memuat detail lembar keselamatan bahan...</p>
    </div>

    <!-- STATE 2: ERROR / NOT FOUND -->
    <div v-else-if="errorMessage || !chemical" class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-lg p-10 text-center space-y-4">
      <div class="w-12 h-12 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto text-rose-600">
        <Info class="w-6 h-6" />
      </div>
      <div class="space-y-1">
        <h2 class="text-base font-bold text-[#1F2328]">Bahan Kimia Tidak Ditemukan</h2>
        <p class="text-xs text-[#656D76] max-w-sm mx-auto">
          {{ errorMessage || 'Data bahan kimia yang Anda minta tidak tersedia di database atau cache lokal.' }}
        </p>
      </div>
      <router-link
        to="/search"
        class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] border border-[#D0D7DE] text-xs font-medium text-[#1F2328] transition-colors"
      >
        <Search class="w-3.5 h-3.5" />
        <span>Kembali ke Pencarian Bahan</span>
      </router-link>
    </div>

    <!-- STATE 3: KONTEN LENGKAP DETAIL BAHAN KIMIA -->
    <div v-else class="space-y-6">
      <!-- 1. HERO CARD: IDENTITAS MATERIAL & KEPATUHAN EHS -->
      <div class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-lg p-4 sm:p-6 space-y-3">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="text-xs font-mono font-bold text-[#24338A] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded uppercase">
            {{ chemical.code }}
          </span>
          <span class="text-xs text-[#656D76] bg-[#F6F8FA] border border-[#D0D7DE] px-2 py-0.5 rounded">
            {{ chemical.category || 'Bahan Kimia Industri' }}
          </span>
          <span 
            v-if="chemical.composition && chemical.composition.length > 1"
            class="text-xs font-mono text-[#24338A] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded font-semibold inline-flex items-center gap-1"
            :title="chemical.composition.map(c => `${c.component_name || 'Senyawa'}: ${c.cas_number || '-'} (${c.percentage || '-'})`).join('\n')"
          >
            <FlaskConical class="w-3 h-3" />
            <span>{{ chemical.composition.length }} Komponen CAS</span>
          </span>
          <span 
            v-else-if="chemical.cas_number"
            class="text-xs font-mono text-[#1F2328] bg-[#F6F8FA] border border-[#D0D7DE] px-2 py-0.5 rounded"
            title="Chemical Abstracts Service Registry Number"
          >
            CAS: {{ chemical.cas_number }}
          </span>
          <span 
            v-if="chemical.active_version"
            :class="['text-[11px] font-mono px-2 py-0.5 rounded border inline-flex items-center gap-1 font-semibold', chemical.compliance?.badgeClass || 'bg-emerald-50 text-emerald-700 border-emerald-200']"
          >
            <ShieldCheck class="w-3 h-3" />
            <span>Versi {{ chemical.active_version.version_number }} &bull; {{ chemical.compliance?.label || 'Resmi Aktif' }}</span>
          </span>
          <!-- Tombol Akses Cepat Audit Trail -->
          <button
            @click="isAuditModalOpen = true"
            type="button"
            class="text-[11px] font-mono px-2 py-0.5 rounded border inline-flex items-center gap-1 font-semibold bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#24338A] border-[#D0D7DE] hover:border-[#8C959F] transition-colors cursor-pointer"
            title="Buka modal audit trail perubahan dokumen SDS (View-Only)"
          >
            <Clock class="w-3 h-3 text-[#24338A]" />
            <span>Audit Trail ({{ chemical.sds_versions?.length || 1 }} Iterasi)</span>
          </button>
          <span 
            v-if="chemical.raw_sds"
            class="text-[11px] font-mono text-[#24338A] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded inline-flex items-center gap-1"
          >
            <FileUp class="w-3 h-3" />
            <span>SDS Raw Vendor</span>
          </span>
        </div>

        <h1 class="text-2xl sm:text-3xl font-extrabold text-[#1F2328] tracking-tight">
          {{ chemical.name }}
        </h1>

        <!-- Metadata Ringkas Kepatuhan EHS -->
        <div class="flex items-center gap-4 text-xs text-[#656D76] flex-wrap pt-1 border-t border-[#D0D7DE]/60 mt-2">
          <div v-if="chemical.supplier_name" class="flex items-center gap-1.5">
            <Building2 class="w-3.5 h-3.5 text-[#656D76]" />
            <span>Pemasok: <strong class="text-[#1F2328] font-semibold">{{ chemical.supplier_name }}</strong></span>
          </div>
          <div v-if="chemical.active_version?.effective_date" class="flex items-center gap-1.5">
            <Calendar class="w-3.5 h-3.5 text-[#656D76]" />
            <span>Berlaku: <strong class="text-[#1F2328]">{{ formatComplianceDate(chemical.active_version.effective_date) }}</strong></span>
          </div>
          <div v-if="chemical.active_version?.expiry_date" class="flex items-center gap-1.5">
            <ShieldAlert class="w-3.5 h-3.5 text-[#656D76]" />
            <span>Batas Tinjau: <strong :class="chemical.compliance?.isExpired ? 'text-rose-600 font-bold' : chemical.compliance?.isNearExpiry ? 'text-amber-700 font-bold' : 'text-[#1F2328]'">{{ formatComplianceDate(chemical.active_version.expiry_date) }}</strong></span>
          </div>
        </div>
      </div>

      <!-- 2. EMERGENCY FIRST AID SECTION (P3K DARURAT - HIGHLIGHTED) -->
      <div class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-lg overflow-hidden space-y-0">
        <div class="bg-[#F6F8FA] px-4 sm:px-6 py-3.5 border-b border-[#D0D7DE] flex items-center justify-between">
          <div class="flex items-center gap-2">
            <div class="w-6 h-6 rounded bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
              <AlertOctagon class="w-3.5 h-3.5" />
            </div>
            <h2 class="text-sm font-bold text-[#1F2328] tracking-tight">
              Tindakan Darurat Pertolongan Pertama (P3K)
            </h2>
          </div>
          <span class="text-[11px] font-mono text-rose-600 uppercase font-bold">
            Prioritas Keselamatan
          </span>
        </div>

        <!-- 4 Grid Tindakan P3K -->
        <div class="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#D0D7DE] p-2 sm:p-4 gap-3 md:gap-0">
          <!-- Inhalasi -->
          <div class="p-3 sm:p-4 space-y-2">
            <div class="flex items-center gap-2 text-xs font-semibold text-[#1F2328]">
              <div class="w-6 h-6 rounded bg-[#F6F8FA] border border-[#D0D7DE] flex items-center justify-center text-sky-600">
                <Wind class="w-3.5 h-3.5" />
              </div>
              <span>Terhirup (Inhalasi)</span>
            </div>
            <p class="text-xs text-[#656D76] leading-relaxed pl-8">
              {{ chemical.first_aid?.inhalation || 'Pindahkan korban segera ke area berudara segar. Hubungi tim medis bila sesak napas.' }}
            </p>
          </div>

          <!-- Kulit -->
          <div class="p-3 sm:p-4 space-y-2">
            <div class="flex items-center gap-2 text-xs font-semibold text-[#1F2328]">
              <div class="w-6 h-6 rounded bg-[#F6F8FA] border border-[#D0D7DE] flex items-center justify-center text-amber-600">
                <Hand class="w-3.5 h-3.5" />
              </div>
              <span>Kontak Kulit</span>
            </div>
            <p class="text-xs text-[#656D76] leading-relaxed pl-8">
              {{ chemical.first_aid?.skin || 'Tanggalkan pakaian terkontaminasi. Cuci kulit dengan air mengalir dan sabun antiseptik minimal 15 menit.' }}
            </p>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#D0D7DE] border-t border-[#D0D7DE] p-2 sm:p-4 gap-3 md:gap-0">
          <!-- Mata -->
          <div class="p-3 sm:p-4 space-y-2">
            <div class="flex items-center gap-2 text-xs font-semibold text-[#1F2328]">
              <div class="w-6 h-6 rounded bg-[#F6F8FA] border border-[#D0D7DE] flex items-center justify-center text-emerald-600">
                <Eye class="w-3.5 h-3.5" />
              </div>
              <span>Kontak Mata</span>
            </div>
            <p class="text-xs text-[#656D76] leading-relaxed pl-8">
              {{ chemical.first_aid?.eyes || 'Bilas mata segera dengan air bersih mengalir minimal 15-20 menit dengan kelopak mata dibuka lebar. Rujuk ke dokter spesialis mata.' }}
            </p>
          </div>

          <!-- Tertelan -->
          <div class="p-3 sm:p-4 space-y-2">
            <div class="flex items-center gap-2 text-xs font-semibold text-[#1F2328]">
              <div class="w-6 h-6 rounded bg-[#F6F8FA] border border-[#D0D7DE] flex items-center justify-center text-rose-600">
                <UtensilsCrossed class="w-3.5 h-3.5" />
              </div>
              <span>Tertelan (Ingesti)</span>
            </div>
            <p class="text-xs text-[#656D76] leading-relaxed pl-8">
              {{ chemical.first_aid?.ingestion || 'Jangan induksi muntah tanpa petunjuk medis. Berikan air jika korban sadar penuh dan segera bawa ke IGD rumah sakit.' }}
            </p>
          </div>
        </div>
      </div>

      <!-- 3. GHS & APD GRID -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <!-- Piktogram Bahaya GHS -->
        <div class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-lg p-4 sm:p-5 space-y-3">
          <div class="flex items-center justify-between border-b border-[#D0D7DE] pb-2.5">
            <h3 class="text-xs font-mono uppercase text-[#656D76] font-semibold">
              Piktogram Bahaya GHS
            </h3>
            <span class="text-[10px] font-mono text-[#656D76]">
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
            <div v-else class="text-xs text-[#656D76] italic py-3">
              Tidak ada catatan bahaya spesifik GHS untuk bahan ini.
            </div>
          </div>
        </div>

        <!-- APD Wajib Digunakan -->
        <div class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-lg p-4 sm:p-5 space-y-3">
          <div class="flex items-center justify-between border-b border-[#D0D7DE] pb-2.5">
            <h3 class="text-xs font-mono uppercase text-[#656D76] font-semibold">
              Alat Pelindung Diri (APD) Wajib
            </h3>
            <span class="text-[10px] font-mono text-[#656D76]">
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
            <div v-else class="text-xs text-[#656D76] italic py-3">
              Gunakan APD standar lantai pabrik sepatu.
            </div>
          </div>
        </div>
      </div>

      <!-- 3.5 INFORMASI KOMPOSISI BAHAN (CAS) - SEKSI 3 MSDS -->
      <div class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-lg overflow-hidden space-y-0 shadow-2xs">
        <div class="bg-[#F6F8FA] px-4 sm:px-6 py-3 border-b border-[#D0D7DE] flex items-center justify-between">
          <div class="flex items-center gap-2">
            <FlaskConical class="w-4 h-4 text-[#24338A]" />
            <h3 class="text-xs font-mono uppercase text-[#1F2328] font-bold tracking-tight">
              Informasi Komposisi Bahan (CAS) &bull; Seksi 3 MSDS
            </h3>
          </div>
          <div class="flex items-center gap-2">
            <span class="text-[11px] font-mono text-[#656D76]">
              {{ (chemical.composition && chemical.composition.length > 0) ? `${chemical.composition.length} Komponen Terdaftar` : (chemical.cas_number ? '1 Komponen Terdaftar' : 'Komposisi Tunggal') }}
            </span>
            <span 
              v-if="chemical.composition && chemical.composition.length > 5"
              class="text-[10px] font-mono font-medium text-[#24338A] bg-blue-50 border border-blue-200 px-1.5 py-0.2 rounded"
            >
              Maks 5 (Gulir ke bawah)
            </span>
          </div>
        </div>

        <div class="overflow-x-auto max-h-[240px] overflow-y-auto">
          <table class="w-full text-left border-collapse text-xs">
            <thead class="sticky top-0 z-10 border-b border-[#D0D7DE] bg-[#F6F8FA] shadow-2xs">
              <tr class="text-[11px] font-semibold text-[#656D76]">
                <th class="py-2.5 px-4 w-12 text-center font-mono bg-[#F6F8FA]">No</th>
                <th class="py-2.5 px-4 bg-[#F6F8FA]">Nama Komponen Senyawa</th>
                <th class="py-2.5 px-4 font-mono bg-[#F6F8FA]">Nomor Registrasi CAS</th>
                <th class="py-2.5 px-4 text-right font-mono bg-[#F6F8FA]">% Konsentrasi / Bobot</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[#D0D7DE] text-[#1F2328]">
              <template v-if="chemical.composition && chemical.composition.length > 0">
                <tr 
                  v-for="(comp, idx) in chemical.composition" 
                  :key="idx"
                  class="hover:bg-[#F6F8FA] transition-colors"
                >
                  <td class="py-2.5 px-4 text-center font-mono text-[#656D76]">{{ idx + 1 }}</td>
                  <td class="py-2.5 px-4 font-medium text-[#1F2328]">
                    <div class="flex items-center gap-2">
                      <span>{{ comp.component_name || chemical.name }}</span>
                      <span 
                        v-if="(comp.is_primary || (comp.cas_number && comp.cas_number === chemical.cas_number) || (idx === 0 && !chemical.composition.some(c => c.is_primary || c.cas_number === chemical.cas_number))) && chemical.composition.length > 1" 
                        class="text-[9px] font-mono text-[#24338A] bg-blue-50 border border-blue-200 px-1.5 py-0.2 rounded font-semibold inline-flex items-center gap-0.5"
                      >
                        ★ Zat Utama
                      </span>
                    </div>
                  </td>
                  <td class="py-2.5 px-4">
                    <span 
                      v-if="comp.cas_number"
                      class="inline-block text-[11px] font-mono px-2 py-0.5 rounded bg-[#F6F8FA] border border-[#D0D7DE] text-[#1F2328] font-medium"
                    >
                      {{ comp.cas_number }}
                    </span>
                    <span v-else class="text-[#656D76] italic text-[11px]">-</span>
                  </td>
                  <td class="py-2.5 px-4 text-right font-mono font-medium text-[#1F2328]">
                    <span v-if="comp.percentage" class="px-2 py-0.5 rounded bg-[#F6F8FA] border border-[#D0D7DE] text-[11px]">
                      {{ comp.percentage }}
                    </span>
                    <span v-else class="text-[#656D76] italic text-[11px]">-</span>
                  </td>
                </tr>
              </template>
              <tr v-else-if="chemical.cas_number" class="hover:bg-[#F6F8FA]">
                <td class="py-2.5 px-4 text-center font-mono text-[#656D76]">1</td>
                <td class="py-2.5 px-4 font-medium text-[#1F2328]">{{ chemical.name }}</td>
                <td class="py-2.5 px-4">
                  <span class="inline-block text-[11px] font-mono px-2 py-0.5 rounded bg-[#F6F8FA] border border-[#D0D7DE] text-[#1F2328] font-medium">
                    {{ chemical.cas_number }}
                  </span>
                </td>
                <td class="py-2.5 px-4 text-right font-mono font-medium text-[#1F2328]">
                  <span class="px-2 py-0.5 rounded bg-[#F6F8FA] border border-[#D0D7DE] text-[11px]">
                    100%
                  </span>
                </td>
              </tr>
              <tr v-else>
                <td colspan="4" class="py-4 px-4 text-center text-xs text-[#656D76] italic">
                  Belum ada data rincian nomor CAS untuk bahan kimia ini.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- 4. LINI PRODUKSI PENGGUNA BAHAN INI -->
      <div class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-lg p-4 sm:p-5 space-y-3">
        <div class="flex items-center justify-between border-b border-[#D0D7DE] pb-2.5">
          <div class="flex items-center gap-2">
            <Layers class="w-4 h-4 text-[#656D76]" />
            <h3 class="text-xs font-mono uppercase text-[#656D76] font-semibold">
              Bagian Produksi yang Menggunakan Bahan Ini
            </h3>
          </div>
          <span class="text-[10px] font-mono text-[#656D76]">
            {{ chemical.production_lines?.length || 0 }} Bagian Kerja
          </span>
        </div>

        <div v-if="chemical.production_lines && chemical.production_lines.length > 0" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
          <router-link
            v-for="line in chemical.production_lines"
            :key="line.id"
            :to="`/line/${line.slug}`"
            class="group p-3 rounded-lg bg-[#F6F8FA] hover:bg-[#EAEFF2] border border-[#D0D7DE] hover:border-[#8C959F] transition-colors flex items-center justify-between"
          >
            <div class="space-y-0.5 truncate pr-2">
              <div class="text-xs font-semibold text-[#1F2328] group-hover:text-[#24338A] transition-colors truncate">
                {{ line.name }}
              </div>
              <div class="text-[10px] text-[#656D76] font-mono truncate flex items-center gap-1">
                <MapPin class="w-2.5 h-2.5 text-[#656D76]" />
                <span>{{ line.location || 'Area Pabrik' }}</span>
              </div>
            </div>

            <ChevronRight class="w-3.5 h-3.5 text-[#656D76] group-hover:text-[#1F2328] group-hover:translate-x-0.5 transition-all flex-shrink-0" />
          </router-link>
        </div>

        <div v-else class="text-xs text-[#656D76] italic py-4 text-center bg-[#F6F8FA] rounded border border-[#D0D7DE]">
          Bahan kimia ini belum dipetakan ke bagian produksi aktif di lantai pabrik.
        </div>
      </div>

      <!-- 5. KARTU DOKUMEN MSDS RESMI -->
      <div class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-lg p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-[#24338A] flex-shrink-0">
            <FileText class="w-5 h-5" />
          </div>
          <div class="space-y-0.5">
            <h4 class="text-sm font-bold text-[#1F2328]">
              Dokumen PDF ADIS Q-SDS (Safety Data Sheet)
            </h4>
            <p class="text-xs text-[#656D76]">
              Format digital standar perusahaan untuk panduan penanganan bahan kimia dan audit K3.
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2 w-full sm:w-auto">
          <button
            @click="isPdfViewerOpen = true"
            type="button"
            class="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-[#24338A] hover:bg-[#1B2773] text-white text-xs font-semibold transition-colors shadow-sm"
          >
            <FileText class="w-3.5 h-3.5" />
            <span>Buka Dokumen PDF</span>
          </button>
        </div>
      </div>

      <!-- 6. KARTU DOKUMEN SDS MENTAH (RAW DARI VENDOR / PEMASOK) -->
      <div v-if="chemical.raw_sds" class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-lg p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-[#24338A] flex-shrink-0">
            <FileUp class="w-5 h-5" />
          </div>
          <div class="space-y-0.5">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-[#F6F8FA] border border-[#D0D7DE] text-[#656D76]">
                Dokumen Format Asli Vendor / Pemasok
              </span>
              <span v-if="chemical.raw_sds.supplier" class="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[#24338A] font-medium inline-flex items-center gap-1">
                <Building2 class="w-3 h-3 text-[#24338A]" />
                {{ chemical.raw_sds.supplier.name }}
              </span>
              <h4 class="text-sm font-bold text-[#1F2328]">
                {{ chemical.raw_sds.title }}
              </h4>
            </div>
            <p v-if="chemical.raw_sds.description" class="text-xs text-[#656D76] leading-relaxed line-clamp-2">
              {{ chemical.raw_sds.description }}
            </p>
            <p v-else class="text-xs text-[#656D76]">
              Berkas SDS mentah langsung dari pabrikan penyedia bahan untuk perbandingan dan verifikasi format asli.
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2 w-full sm:w-auto">
          <button
            v-if="chemical.raw_sds.pdf_url"
            @click="isRawPdfViewerOpen = true"
            type="button"
            class="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] border border-[#D0D7DE] hover:border-[#8C959F] text-[#1F2328] text-xs font-semibold transition-colors"
          >
            <FileUp class="w-3.5 h-3.5 text-[#24338A]" />
            <span>Lihat SDS Format Raw</span>
          </button>
          <span v-else class="text-xs text-[#656D76] italic">
            Berkas PDF mentah belum diunggah
          </span>
        </div>
      </div>

      <!-- 7. AUDIT TRAIL & JEJAK RIWAYAT DOKUMEN SDS (VIEW-ONLY KARYAWAN) -->
      <div class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-lg p-4 sm:p-5 space-y-3.5">
        <div class="flex flex-col sm:flex-row sm:items-start sm:items-center justify-between gap-3 border-b border-[#D0D7DE] pb-3">
          <div class="space-y-0.5">
            <div class="flex items-center gap-2 flex-wrap">
              <History class="w-4 h-4 text-[#24338A]" />
              <h3 class="text-xs font-mono uppercase text-[#1F2328] font-bold tracking-wider">
                Audit Trail SDS
              </h3>
            </div>
            <p class="text-xs text-[#656D76]">
              Detail perubahan pada dokumen SDS untuk bahan kimia ini.
            </p>
          </div>

          <div class="flex items-center gap-2 self-start sm:self-auto flex-wrap">
            <!-- Filter / Sorter Tabs -->
            <div class="flex items-center gap-1 bg-[#F6F8FA] p-1 rounded-md border border-[#D0D7DE]">
              <button 
                type="button"
                @click="auditSortMode = 'lifecycle'"
                :class="['px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer', auditSortMode === 'lifecycle' ? 'bg-[#24338A] text-white shadow-xs' : 'text-[#656D76] hover:text-[#1F2328] hover:bg-[#EAEFF2]']"
                title="Urutan alur siklus: Mulai dari Draft, Approved, hingga Dilarang"
              >
                Siklus: Draft &rarr; Approved &rarr; Dilarang
              </button>
              <button 
                type="button"
                @click="auditSortMode = 'chronological'"
                :class="['px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer', auditSortMode === 'chronological' ? 'bg-[#24338A] text-white shadow-xs' : 'text-[#656D76] hover:text-[#1F2328] hover:bg-[#EAEFF2]']"
                title="Urutan kronologis waktu terlama ke terbaru"
              >
                Waktu (Awal &rarr; Akhir)
              </button>
              <button 
                type="button"
                @click="auditSortMode = 'latest'"
                :class="['px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer', auditSortMode === 'latest' ? 'bg-[#24338A] text-white shadow-xs' : 'text-[#656D76] hover:text-[#1F2328] hover:bg-[#EAEFF2]']"
                title="Urutan dari versi terbaru di atas"
              >
                Terbaru
              </button>
            </div>

            <!-- Tombol Buka Modal Penuh -->
            <button
              @click="isAuditModalOpen = true"
              type="button"
              class="p-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] border border-[#D0D7DE] text-[#656D76] hover:text-[#1F2328] transition-colors cursor-pointer"
              title="Buka tampilan modal penuh audit trail"
            >
              <Maximize2 class="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <!-- Tabel Audit Trail On-Page -->
        <div class="border border-[#D0D7DE] rounded-lg overflow-x-auto bg-[#FFFFFF]">
          <div v-if="!chemical.sds_versions || chemical.sds_versions.length === 0" class="py-8 text-center text-xs text-[#656D76] italic">
            Belum ada rekam jejak versi dokumen untuk bahan kimia ini.
          </div>

          <table v-else class="w-full text-left text-xs border-collapse">
            <thead class="bg-[#F6F8FA] border-b border-[#D0D7DE] text-[11px] text-[#656D76] font-mono whitespace-nowrap">
              <tr>
                <th class="py-2.5 px-3 font-semibold">Tahap / Versi</th>
                <th class="py-2.5 px-3 font-semibold">Status Kepatuhan</th>
                <th class="py-2.5 px-3 font-semibold">Tanggal & Waktu</th>
                <th class="py-2.5 px-3 font-semibold">Petugas (PIC)</th>
                <th class="py-2.5 px-3 font-semibold">Batas Tinjau</th>
                <th class="py-2.5 px-3 font-semibold">Catatan Revisi</th>
                <th class="py-2.5 px-3 font-semibold text-center">Dokumen SDS</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[#D0D7DE]">
              <tr 
                v-for="(ver, idx) in sortedAuditVersions" 
                :key="ver.id"
                class="hover:bg-[#F6F8FA] transition-colors"
              >
                <!-- Tahap / Versi -->
                <td class="py-3 px-3 font-mono font-bold text-[#1F2328] whitespace-nowrap">
                  <div class="flex items-center gap-1.5">
                    <span class="text-[10px] text-[#656D76] font-normal font-mono w-4">
                      #{{ idx + 1 }}
                    </span>
                    <span class="px-1.5 py-0.5 rounded bg-[#F6F8FA] border border-[#D0D7DE] text-[#24338A]">
                      v{{ ver.version_number }}
                    </span>
                    <span 
                      v-if="ver.id === chemical.active_version?.id"
                      class="text-[9px] font-mono bg-blue-100 text-[#24338A] px-1 py-0.2 rounded font-semibold"
                      title="Versi resmi aktif di lini produksi"
                    >
                      AKTIF
                    </span>
                  </div>
                </td>

                <!-- Status Kepatuhan -->
                <td class="py-3 px-3 whitespace-nowrap">
                  <span 
                    :class="['text-[11px] font-mono px-2 py-0.5 rounded border font-semibold inline-block', getStatusBadgeClass(ver.status)]"
                  >
                    {{ getStatusLabel(ver.status) }}
                  </span>
                </td>

                <!-- Tanggal & Waktu -->
                <td class="py-3 px-3 text-[#1F2328] whitespace-nowrap font-mono text-[11px]">
                  <div class="flex items-center gap-1">
                    <Clock class="w-3 h-3 text-[#656D76] flex-shrink-0" />
                    <span>{{ formatComplianceDateTime(ver.created_at || ver.effective_date) }}</span>
                  </div>
                </td>

                <!-- Petugas (PIC) -->
                <td class="py-3 px-3 text-[#1F2328] whitespace-nowrap font-medium text-xs">
                  <div class="flex items-center gap-1.5">
                    <UserCheck class="w-3.5 h-3.5 text-[#24338A] flex-shrink-0" />
                    <span>{{ ver.pic || 'Tim EHS PT Adis' }}</span>
                  </div>
                </td>

                <!-- Batas Tinjau -->
                <td class="py-3 px-3 whitespace-nowrap font-mono text-[11px]">
                  <span 
                    :class="[
                      isExpired(ver) ? 'text-rose-600 font-bold' : isNearExpiry(ver) ? 'text-amber-700 font-bold' : 'text-[#656D76]'
                    ]"
                  >
                    {{ formatComplianceDate(ver.expiry_date) }}
                  </span>
                </td>

                <!-- Catatan Revisi -->
                <td class="py-3 px-3 text-[#656D76] max-w-xs truncate text-xs" :title="ver.notes">
                  {{ ver.notes || '-' }}
                </td>

                <!-- Dokumen PDF -->
                <td class="py-3 px-3 text-center whitespace-nowrap">
                  <button 
                    v-if="ver.pdf_url"
                    type="button"
                    @click="previewSpecificPdf(ver.pdf_url, `${chemical.name} (v${ver.version_number})`)"
                    class="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#24338A] border border-[#D0D7DE] font-mono text-[11px] font-medium transition-colors shadow-2xs cursor-pointer"
                    title="Buka dokumen PDF versi ini"
                  >
                    <FileText class="w-3 h-3" />
                    <span>Lihat PDF</span>
                  </button>
                  <span v-else class="text-[10px] text-[#656D76] italic font-mono">-</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- MODAL PENAMPIL AUDIT TRAIL VERSI DOKUMEN (VIEW-ONLY UNTUK KARYAWAN) -->
    <VersionHistoryModal
      v-if="chemical"
      :is-open="isAuditModalOpen"
      :chemical="chemical"
      :read-only="true"
      @close="isAuditModalOpen = false"
      @preview-pdf="(url, title) => previewSpecificPdf(url, title)"
    />

    <!-- MODAL PENAMPIL DOKUMEN PDF MSDS (Dengan Fitur Pinch-to-Zoom) -->
    <InlinePdfViewer
      v-if="chemical"
      :is-open="isPdfViewerOpen"
      :chemical="chemical"
      :pdf-url="activeViewerPdfUrl || chemical.active_version?.pdf_url || chemical.pdf_url"
      :title="activeViewerTitle || `ADIS Q-SDS: ${chemical.name} (${chemical.code})`"
      @close="isPdfViewerOpen = false; activeViewerPdfUrl = null; activeViewerTitle = null;"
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
