<script setup>
import { ref, reactive, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { msdsService, getLocalProductionLines, getLocalChemicals } from '../lib/supabase';
import { GHS_DATA } from '../lib/ghs-data';
import { PPE_DATA } from '../lib/ppe-data';
import GhsBadge from '../components/GhsBadge.vue';
import PpeBadge from '../components/PpeBadge.vue';
import FirstAidModal from '../components/FirstAidModal.vue';
import InlinePdfViewer from '../components/InlinePdfViewer.vue';
import QrLabelModal from '../components/QrLabelModal.vue';
import ConfirmModal from '../components/ConfirmModal.vue';
import { isAdmin } from '../lib/auth';
import { 
  MapPin, 
  AlertOctagon, 
  FileText, 
  Printer, 
  ArrowLeft, 
  ShieldAlert, 
  Layers, 
  RefreshCw, 
  Info, 
  QrCode,
  Plus,
  Pencil,
  Trash2,
  X,
  Check,
  CheckCircle2,
  FileUp,
  Database,
  HardDriveDownload
} from 'lucide-vue-next';
import { cacheLinePdfs } from '../lib/pdf-cache';

const route = useRoute();
const router = useRouter();

const loading = ref(true);
const errorMessage = ref(null);
const successMessage = ref(null);
const line = ref(null);

// Modals state
const isFirstAidOpen = ref(false);
const selectedChemicalForFirstAid = ref(null);

const isPdfViewerOpen = ref(false);
const selectedChemicalForPdf = ref(null);

const isLabelModalOpen = ref(false);

// State Sinkronisasi PDF Offline
const isSyncingPdfs = ref(false);
const syncProgressText = ref('');

const syncAllLinePdfs = async () => {
  if (!line.value?.chemicals || line.value.chemicals.length === 0) return;
  isSyncingPdfs.value = true;
  syncProgressText.value = 'Mengunduh berkas...';

  try {
    const res = await cacheLinePdfs(line.value.chemicals, (p) => {
      syncProgressText.value = `Menyimpan ${p.current}/${p.total}...`;
    });
    successMessage.value = `Berhasil menyimpan ${res.cached} dari ${res.total} dokumen PDF bagian ini ke memori Offline perangkat! Dokumen kini siap dibuka tanpa sinyal di deadzone pabrik.`;
  } catch (err) {
    console.warn('Sync failed:', err);
    errorMessage.value = 'Gagal menyimpan dokumen untuk akses Offline.';
  } finally {
    isSyncingPdfs.value = false;
    syncProgressText.value = '';
  }
};

// Modal Tambah Bahan Langsung dari Menu Lini
const isAddChemModalOpen = ref(false);
const addChemTab = ref('catalog'); // 'catalog' | 'new'
const allCatalogChemicals = ref([]);
const selectedCatalogChemIds = ref([]);
const isLinkingChemical = ref(false);

// Form Buat Bahan Baru Langsung dari Lini
const newChemicalForm = reactive({
  name: '',
  code: '',
  category: 'Primer & Lem',
  ghs_symbols: ['flammable'],
  first_aid: {
    inhalation: 'Segera pindahkan korban ke area berudara segar. Berikan oksigen jika diperlukan.',
    skin: 'Basuh permukaan kulit dengan air mengalir dan sabun antiseptik minimal 15 menit.',
    eyes: 'Bilas mata segera dengan air mengalir minimal 15 menit menggunakan eyewash station.',
    ingestion: 'Jangan induksi muntah. Berikan air minum jika sadar dan segera rujuk ke pos medis.'
  },
  ppe_required: ['respirator_organic_vapor', 'chemical_res_gloves', 'safety_goggles'],
  pdfFile: null
});
const isCreatingChem = ref(false);

// Modal Edit Lini
const isEditLineModalOpen = ref(false);
const editLineForm = reactive({
  name: '',
  slug: '',
  location: ''
});
const isSubmittingEditLine = ref(false);

// Fetch detail lini
const fetchLineData = async () => {
  const slug = route.params.slug;
  errorMessage.value = null;

  // Preload instan dari cache lokal (offline-first, zero waiting)
  const localLines = getLocalProductionLines();
  const localMatch = localLines.find(l => l.slug === slug);
  if (localMatch) {
    let lineChems = [];
    if (Array.isArray(localMatch.chemicals) && localMatch.chemicals.length > 0 && typeof localMatch.chemicals[0] === 'object') {
      lineChems = localMatch.chemicals;
    } else if (Array.isArray(localMatch.chemical_ids)) {
      const allChems = getLocalChemicals();
      lineChems = allChems.filter(c => localMatch.chemical_ids.includes(c.id));
    }
    line.value = { ...localMatch, chemicals: lineChems };
    loading.value = false;
  } else {
    loading.value = true;
  }

  try {
    const { data, error } = await msdsService.getLineBySlug(slug);

    if (error || !data) {
      if (!line.value) {
        throw error || new Error('Bagian produksi tidak ditemukan');
      }
    } else {
      line.value = data;
    }
  } catch (err) {
    console.error('Error fetching line details:', err);
    if (!line.value) {
      errorMessage.value = err.message || 'Gagal memuat data bagian produksi.';
    }
  } finally {
    loading.value = false;
  }
};

const openFirstAidModal = (chemical) => {
  selectedChemicalForFirstAid.value = chemical;
  isFirstAidOpen.value = true;
};

const openPdfViewer = (chemical) => {
  selectedChemicalForPdf.value = chemical;
  isPdfViewerOpen.value = true;
};

const openLabelModal = () => {
  isLabelModalOpen.value = true;
};

// -----------------------------------------------------------------------------
// FITUR 1: EDIT LINI
// -----------------------------------------------------------------------------
const openEditLineModal = () => {
  if (!line.value) return;
  editLineForm.name = line.value.name;
  editLineForm.slug = line.value.slug;
  editLineForm.location = line.value.location || '';
  isEditLineModalOpen.value = true;
};

const submitEditLine = async () => {
  if (!editLineForm.name || !editLineForm.slug) {
    alert('Nama bagian dan slug wajib diisi.');
    return;
  }

  isSubmittingEditLine.value = true;
  try {
    const oldSlug = line.value.slug;
    const { data, error } = await msdsService.updateProductionLine(line.value.id, {
      name: editLineForm.name,
      slug: editLineForm.slug,
      location: editLineForm.location
    });

    if (error) throw error;

    isEditLineModalOpen.value = false;
    successMessage.value = `Bagian produksi berhasil diperbarui.`;
    
    // Jika slug berubah, redirect ke URL baru
    if (editLineForm.slug !== oldSlug) {
      router.replace(`/line/${editLineForm.slug}`);
    } else {
      await fetchLineData();
    }
  } catch (err) {
    console.error('Error updating line:', err);
    alert(err.message || 'Gagal mengubah bagian produksi.');
  } finally {
    isSubmittingEditLine.value = false;
  }
};

// -----------------------------------------------------------------------------
// FITUR 2: HAPUS LINI (Custom Sleek Dark Confirmation)
// -----------------------------------------------------------------------------
const isDeleteLineModalOpen = ref(false);
const isDeletingLine = ref(false);

const promptDeleteLine = () => {
  isDeleteLineModalOpen.value = true;
};

const confirmDeleteLine = async () => {
  if (!line.value) return;

  isDeletingLine.value = true;
  try {
    const { error } = await msdsService.deleteProductionLine(line.value.id);
    if (error) throw error;
    isDeleteLineModalOpen.value = false;
    router.replace('/');
  } catch (err) {
    console.error('Error deleting line:', err);
    errorMessage.value = err.message || 'Gagal menghapus bagian produksi.';
  } finally {
    isDeletingLine.value = false;
  }
};

// -----------------------------------------------------------------------------
// FITUR 3: TAMBAH BAHAN KIMIA LANGSUNG DARI DALAM MENU LINI
// -----------------------------------------------------------------------------
const openAddChemicalModal = async () => {
  isAddChemModalOpen.value = true;
  selectedCatalogChemIds.value = [];
  addChemTab.value = 'catalog';

  // Load katalog bahan kimia
  const { data } = await msdsService.getAllChemicals();
  if (data) allCatalogChemicals.value = data;
};

const handlePdfFileSelect = (event) => {
  const file = event.target.files?.[0];
  if (file) {
    newChemicalForm.pdfFile = file;
  }
};

// Hubungkan bahan yang dipilih dari katalog
const submitLinkFromCatalog = async () => {
  if (selectedCatalogChemIds.value.length === 0) {
    alert('Pilih minimal satu bahan kimia dari katalog.');
    return;
  }

  isLinkingChemical.value = true;
  try {
    for (const cid of selectedCatalogChemIds.value) {
      await msdsService.addChemicalToLine(line.value.id, cid);
    }
    isAddChemModalOpen.value = false;
    successMessage.value = `${selectedCatalogChemIds.value.length} bahan kimia berhasil ditambahkan ke bagian ini.`;
    await fetchLineData();
  } catch (err) {
    console.error('Error linking chemicals:', err);
    alert('Gagal menambahkan bahan ke bagian.');
  } finally {
    isLinkingChemical.value = false;
  }
};

// Buat bahan baru dan langsung pasang ke lini ini
const submitCreateAndLinkChemical = async () => {
  if (!newChemicalForm.name || !newChemicalForm.code) {
    alert('Nama bahan dan kode wajib diisi.');
    return;
  }

  isCreatingChem.value = true;
  try {
    // 1. Simpan bahan kimia ke database
    const { data: createdChem, error } = await msdsService.createChemical({
      name: newChemicalForm.name,
      code: newChemicalForm.code.toUpperCase(),
      category: newChemicalForm.category,
      ghs_symbols: newChemicalForm.ghs_symbols,
      first_aid: newChemicalForm.first_aid,
      ppe_required: newChemicalForm.ppe_required
    }, newChemicalForm.pdfFile);

    if (error) throw error;

    // 2. Hubungkan bahan kimia baru ke lini ini
    await msdsService.addChemicalToLine(line.value.id, createdChem.id);

    // Reset form
    newChemicalForm.name = '';
    newChemicalForm.code = '';
    newChemicalForm.pdfFile = null;

    isAddChemModalOpen.value = false;
    successMessage.value = `Bahan "${createdChem.name}" berhasil dibuat dan dipetakan ke bagian ini.`;
    await fetchLineData();
  } catch (err) {
    console.error('Error creating and linking chemical:', err);
    alert(err.message || 'Gagal menyimpan dan menghubungkan bahan.');
  } finally {
    isCreatingChem.value = false;
  }
};

// Lepas bahan dari lini ini (Custom Sleek Dark Confirmation)
const isUnlinkModalOpen = ref(false);
const chemToUnlink = ref(null);
const isUnlinkingChem = ref(false);

const promptRemoveChemical = (chemical) => {
  chemToUnlink.value = chemical;
  isUnlinkModalOpen.value = true;
};

const confirmRemoveChemical = async () => {
  if (!chemToUnlink.value || !line.value) return;

  isUnlinkingChem.value = true;
  try {
    await msdsService.removeChemicalFromLine(line.value.id, chemToUnlink.value.id);
    successMessage.value = `Bahan "${chemToUnlink.value.name}" dilepas dari bagian ini.`;
    isUnlinkModalOpen.value = false;
    chemToUnlink.value = null;
    await fetchLineData();
  } catch (err) {
    console.error('Error removing chemical from line:', err);
    errorMessage.value = 'Gagal melepas bahan dari bagian.';
  } finally {
    isUnlinkingChem.value = false;
  }
};

onMounted(() => {
  fetchLineData();
});

watch(() => route.params.slug, () => {
  fetchLineData();
});
</script>

<template>
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
    <!-- Bar Navigasi Atas -->
    <div class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#262626]">
      <div class="flex items-center gap-2">
        <router-link 
          to="/dashboard" 
          class="inline-flex items-center gap-1.5 text-xs font-medium text-[#E5E5E5] hover:text-[#FFFFFF] bg-[#111111] hover:bg-[#222222] px-3 py-1.5 rounded-md border border-[#262626] transition-colors"
        >
          <ArrowLeft class="w-3.5 h-3.5" />
          <span>Daftar Bagian</span>
        </router-link>

        <router-link
          to="/scanner"
          class="inline-flex items-center gap-1.5 text-xs font-medium text-[#E5E5E5] hover:text-[#FFFFFF] bg-[#111111] hover:bg-[#222222] px-3 py-1.5 rounded-md border border-[#262626] transition-colors"
        >
          <QrCode class="w-3.5 h-3.5" />
          <span>Scan Bagian Lain</span>
        </router-link>
      </div>

      <div class="flex items-center gap-2">
        <!-- Tombol Edit Lini (Khusus Admin) -->
        <button 
          v-if="line && isAdmin"
          @click="openEditLineModal"
          class="inline-flex items-center gap-1.5 text-xs font-medium text-[#E5E5E5] hover:text-[#FFFFFF] bg-[#111111] hover:bg-[#222222] border border-[#262626] px-3 py-1.5 rounded-md transition-colors"
          title="Ubah identitas bagian ini"
        >
          <Pencil class="w-3.5 h-3.5 text-[#888888]" />
          <span>Edit Bagian</span>
        </button>

        <!-- Tombol Hapus Lini (Khusus Admin) -->
        <button 
          v-if="line && isAdmin"
          @click="promptDeleteLine"
          class="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-400 hover:text-red-400 bg-[#111111] hover:bg-red-950/60 border border-[#262626] hover:border-red-900 px-3 py-1.5 rounded-md transition-colors"
          title="Hapus bagian produksi ini"
        >
          <Trash2 class="w-3.5 h-3.5" />
          <span>Hapus</span>
        </button>

        <!-- Tombol Cetak Label (Khusus Admin) -->
        <button 
          v-if="line && isAdmin"
          @click="openLabelModal"
          class="inline-flex items-center gap-1.5 text-xs font-medium text-[#E5E5E5] hover:text-[#FFFFFF] bg-[#111111] hover:bg-[#222222] border border-[#262626] px-3 py-1.5 rounded-md transition-colors"
          title="Cetak lembar QR format kertas A4"
        >
          <Printer class="w-3.5 h-3.5 text-[#E9543B]" />
          <span>Cetak Lembar QR (A4)</span>
        </button>

        <!-- Refresh Data -->
        <button 
          @click="fetchLineData" 
          class="p-1.5 rounded-md bg-[#111111] hover:bg-[#222222] text-[#E5E5E5] hover:text-[#FFFFFF] border border-[#262626] transition-colors"
          title="Segarkan Data"
        >
          <RefreshCw class="w-3.5 h-3.5" :class="{ 'animate-spin': loading }" />
        </button>
      </div>
    </div>

    <!-- Alert Sukses -->
    <div 
      v-if="successMessage" 
      class="bg-[#111111] border border-emerald-600 text-emerald-400 text-xs p-3 rounded-md flex items-center justify-between"
    >
      <div class="flex items-center gap-2">
        <CheckCircle2 class="w-4 h-4 flex-shrink-0" />
        <span>{{ successMessage }}</span>
      </div>
      <button @click="successMessage = null" class="text-emerald-400 hover:text-white text-xs underline font-mono">
        Tutup
      </button>
    </div>

    <!-- Loading State -->
    <div v-if="loading" class="py-20 text-center text-[#888888]">
      <div class="inline-block w-6 h-6 border-2 border-[#E9543B] border-t-transparent rounded-full animate-spin mb-2"></div>
      <p class="text-xs font-mono">Memuat data lembar keselamatan bagian...</p>
    </div>

    <!-- Error State -->
    <div v-else-if="errorMessage" class="bg-[#111111] border border-[#262626] rounded-md p-8 text-center max-w-md mx-auto">
      <ShieldAlert class="w-8 h-8 text-[#E9543B] mx-auto mb-2" />
      <h2 class="text-base font-bold text-[#FFFFFF] mb-1">Data Tidak Ditemukan</h2>
      <p class="text-xs text-[#E5E5E5] mb-5">{{ errorMessage }}</p>
      <div class="flex justify-center gap-2">
        <router-link to="/scanner" class="px-3 py-1.5 bg-[#E9543B] hover:bg-[#D8432A] text-white rounded-md text-xs font-semibold">
          Scan QR Lain
        </router-link>
        <router-link to="/" class="px-3 py-1.5 bg-[#111111] hover:bg-[#222222] text-[#E5E5E5] rounded-md text-xs font-medium border border-[#262626]">
          Kembali ke Beranda
        </router-link>
      </div>
    </div>

    <!-- Detail Lini -->
    <div v-else-if="line" class="space-y-6">
      <div class="bg-[#111111] border border-[#262626] rounded-md p-4 sm:p-5">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div class="flex items-center gap-2 mb-1.5">
              <span class="text-[10px] font-mono text-[#888888] bg-[#1A1A1A] border border-[#262626] px-1.5 py-0.5 rounded">
                Bagian Produksi
              </span>
              <span class="text-[10px] font-mono text-[#888888] bg-[#1A1A1A] border border-[#262626] px-1.5 py-0.5 rounded">
                slug: {{ line.slug }}
              </span>
            </div>

            <!-- Judul Utama Solid White -->
            <h1 class="text-xl sm:text-2xl font-bold text-[#FFFFFF] tracking-tight">
              {{ line.name }}
            </h1>

            <div class="flex items-center gap-1.5 mt-1.5 text-xs text-[#E5E5E5]">
              <MapPin class="w-3.5 h-3.5 text-[#888888] flex-shrink-0" />
              <span>{{ line.location || 'Area Produksi' }}</span>
            </div>
          </div>

          <!-- Metrik Ringkas Bahan -->
          <div class="flex items-center gap-4 bg-[#000000] border border-[#262626] rounded-md px-3.5 py-2.5">
            <div>
              <div class="text-[10px] font-mono uppercase text-[#888888]">Bahan Terdaftar</div>
              <div class="text-lg font-bold text-[#FFFFFF]">
                {{ line.chemicals ? line.chemicals.length : 0 }}
                <span class="text-xs font-normal text-[#888888]">Material</span>
              </div>
            </div>
            <div class="w-px h-8 bg-[#262626]"></div>
            <div>
              <div class="text-[10px] font-mono uppercase text-[#888888]">Status Tanggap</div>
              <div class="text-xs font-semibold text-emerald-500 mt-0.5">
                Siap Diakses
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Section Title & Tombol Tambah Bahan Langsung -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="text-sm font-semibold text-[#FFFFFF] tracking-tight">
            Katalog Bahan Kimia di Bagian Ini
          </h2>
          <span class="text-xs text-[#888888]">
            Klik P3K Darurat untuk panduan instan atau kelola bahan di stasiun kerja ini.
          </span>
        </div>

        <div class="flex items-center gap-2 self-start sm:self-auto">
          <!-- Tombol Sinkronisasi Offline untuk Seluruh Pekerja (Dibuat jelas dan kontras) -->
          <button 
            v-if="line.chemicals && line.chemicals.length > 0"
            @sync="syncAllLinePdfs"
            @click="syncAllLinePdfs"
            :disabled="isSyncingPdfs"
            class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] border-2 border-[#E9543B] text-white text-xs font-bold transition-all shadow-md disabled:opacity-50"
            title="Unduh seluruh dokumen ADIS Q-SDS pada bagian ini ke memori HP agar dapat dibuka saat deadzone tanpa sinyal"
          >
            <HardDriveDownload class="w-4 h-4 text-[#E9543B]" :class="{ 'animate-bounce': isSyncingPdfs }" />
            <span>{{ isSyncingPdfs ? syncProgressText : 'Simpan Semua Dokumen Offline' }}</span>
          </button>

          <!-- Tombol Tambah Bahan Kimia Langsung (Khusus Admin) -->
          <button 
            v-if="isAdmin"
            @click="openAddChemicalModal"
            class="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-[#E9543B] hover:bg-[#D8432A] text-white text-xs font-semibold transition-colors"
          >
            <Plus class="w-3.5 h-3.5" />
            <span>Tambah Bahan ke Bagian</span>
          </button>
        </div>
      </div>

      <!-- Empty State -->
      <div 
        v-if="!line.chemicals || line.chemicals.length === 0" 
        class="bg-[#111111] border border-[#262626] rounded-md p-6 text-center text-[#888888] text-xs space-y-3"
      >
        <Info class="w-6 h-6 mx-auto text-[#888888]" />
        <p class="font-medium text-[#FFFFFF]">Belum ada bahan kimia yang dipetakan pada bagian ini.</p>
        <button 
          v-if="isAdmin"
          @click="openAddChemicalModal"
          class="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#E9543B] hover:bg-[#D8432A] text-white text-xs font-semibold transition-colors"
        >
          <Plus class="w-3.5 h-3.5" />
          <span>Tambah Bahan Sekarang</span>
        </button>
      </div>

      <!-- Compact List / Cards Grid -->
      <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
        <div 
          v-for="chemical in line.chemicals" 
          :key="chemical.id"
          @click="router.push(`/chemical/${chemical.id}`)"
          class="bg-[#111111] border border-[#262626] hover:border-[#404040] rounded-md p-3 sm:p-4 flex flex-col justify-between transition-colors relative group cursor-pointer"
        >
          <!-- Info Bahan -->
          <div class="space-y-2 sm:space-y-2.5">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="text-[9px] sm:text-[10px] font-mono text-[#888888] bg-[#1A1A1A] border border-[#262626] px-1.5 py-0.5 rounded">
                    {{ chemical.code }}
                  </span>
                  <span class="text-[10px] sm:text-[11px] text-[#888888] truncate">
                    {{ chemical.category || 'Material' }}
                  </span>
                  <span 
                    v-if="chemical.raw_sds"
                    class="text-[9px] sm:text-[10px] font-mono text-[#E9543B] bg-[#E9543B]/10 border border-[#E9543B]/30 px-1.5 py-0.5 rounded"
                  >
                    Raw Vendor
                  </span>
                </div>
                <h3 class="text-sm sm:text-base font-bold text-[#FFFFFF] group-hover:text-[#E9543B] transition-colors mt-1 leading-snug flex items-center justify-between">
                  <span>{{ chemical.name }}</span>
                  <ChevronRight class="w-3.5 h-3.5 text-[#666666] group-hover:text-[#E9543B] group-hover:translate-x-0.5 transition-all flex-shrink-0" />
                </h3>
              </div>

              <!-- Tombol Lepas dari Lini Ini (Khusus Admin) -->
              <button 
                v-if="isAdmin"
                @click.stop="promptRemoveChemical(chemical)"
                class="p-1 rounded bg-[#1A1A1A] hover:bg-red-950 text-neutral-400 hover:text-red-400 border border-[#262626] hover:border-red-900 transition-colors opacity-80 group-hover:opacity-100 flex-shrink-0"
                title="Lepaskan bahan dari bagian ini"
              >
                <Trash2 class="w-3.5 h-3.5" />
              </button>
            </div>

            <!-- Simbol Bahaya GHS (Compact) -->
            <div>
              <div class="text-[9px] sm:text-[10px] font-mono uppercase text-[#888888] mb-1">Piktogram Bahaya</div>
              <div class="flex flex-wrap gap-1">
                <template v-if="chemical.ghs_symbols && chemical.ghs_symbols.length > 0">
                  <GhsBadge 
                    v-for="sym in chemical.ghs_symbols" 
                    :key="sym" 
                    :symbol-key="sym"
                    size="compact"
                  />
                </template>
                <span v-else class="text-[10px] text-[#888888] italic">Tidak ada catatan bahaya spesifik</span>
              </div>
            </div>

            <!-- APD Diwajibkan (Compact) -->
            <div>
              <div class="text-[9px] sm:text-[10px] font-mono uppercase text-[#888888] mb-1">APD Wajib</div>
              <div class="flex flex-wrap gap-1">
                <template v-if="chemical.ppe_required && chemical.ppe_required.length > 0">
                  <PpeBadge 
                    v-for="ppe in chemical.ppe_required" 
                    :key="ppe" 
                    :ppe-key="ppe" 
                    size="compact"
                  />
                </template>
                <span v-else class="text-[10px] text-[#888888] italic">Gunakan APD standar</span>
              </div>
            </div>
          </div>

          <!-- Aksi Cepat: P3K Darurat & Lihat Dokumen -->
          <div class="pt-2.5 mt-2.5 border-t border-[#262626] flex items-center gap-2">
            <button 
              @click.stop="openFirstAidModal(chemical)"
              class="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md bg-[#E9543B] hover:bg-[#D8432A] text-white text-[11px] sm:text-xs font-semibold transition-colors"
            >
              <AlertOctagon class="w-3.5 h-3.5" />
              <span>P3K Darurat</span>
            </button>

            <button 
              @click.stop="openPdfViewer(chemical)"
              class="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] border border-[#262626] text-[#E5E5E5] hover:text-[#FFFFFF] text-[11px] sm:text-xs font-medium transition-colors"
            >
              <FileText class="w-3.5 h-3.5 text-[#888888]" />
              <span>Lihat Dokumen</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- ======================================================================= -->
    <!-- MODAL: TAMBAH BAHAN KIMIA KE LINI INI (KATALOG ATAU BUAT BARU)         -->
    <!-- ======================================================================= -->
    <div 
      v-if="isAddChemModalOpen" 
      class="fixed inset-0 z-50 overflow-y-auto bg-black/85 flex items-center justify-center p-3 sm:p-4"
      @click.self="isAddChemModalOpen = false"
    >
      <div class="bg-[#111111] border border-[#262626] rounded-md w-full max-w-xl overflow-hidden text-[#E5E5E5]">
        <!-- Header Modal -->
        <div class="bg-[#111111] px-4 py-3 border-b border-[#262626] flex items-center justify-between">
          <div>
            <h3 class="font-bold text-sm text-[#FFFFFF]">Tambah Bahan ke Bagian: {{ line.name }}</h3>
            <p class="text-xs text-[#888888]">Pilih dari katalog yang ada atau daftarkan bahan kimia baru.</p>
          </div>
          <button 
            @click="isAddChemModalOpen = false"
            class="p-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#888888] hover:text-[#FFFFFF] border border-[#262626] transition-colors"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <!-- Tab Pemilihan -->
        <div class="flex border-b border-[#262626] bg-[#000000] px-4 pt-2 gap-4 text-xs font-semibold">
          <button
            @click="addChemTab = 'catalog'"
            class="pb-2 border-b-2 transition-colors flex items-center gap-1.5"
            :class="addChemTab === 'catalog' ? 'border-[#E9543B] text-white' : 'border-transparent text-[#888888] hover:text-white'"
          >
            <Database class="w-3.5 h-3.5" />
            <span>Pilih dari Katalog</span>
          </button>
          <button
            @click="addChemTab = 'new'"
            class="pb-2 border-b-2 transition-colors flex items-center gap-1.5"
            :class="addChemTab === 'new' ? 'border-[#E9543B] text-white' : 'border-transparent text-[#888888] hover:text-white'"
          >
            <Plus class="w-3.5 h-3.5" />
            <span>Buat Bahan Baru</span>
          </button>
        </div>

        <!-- Body Tab 1: Pilih dari Katalog -->
        <div v-if="addChemTab === 'catalog'" class="p-4 space-y-4">
          <p class="text-xs text-[#888888]">Centang bahan yang aktif digunakan di bagian kerja ini:</p>
          <div class="max-h-64 overflow-y-auto space-y-2 p-2 bg-[#000000] rounded-md border border-[#262626]">
            <label 
              v-for="chem in allCatalogChemicals" 
              :key="chem.id"
              class="flex items-center justify-between p-2 rounded hover:bg-[#111111] cursor-pointer text-xs select-none"
            >
              <div class="flex items-center gap-2.5">
                <!-- Checkbox hanya jika belum terpasang -->
                <input 
                  v-if="!line.chemicals?.some(c => c.id === chem.id)"
                  type="checkbox" 
                  :value="chem.id" 
                  v-model="selectedCatalogChemIds"
                  class="rounded border-[#262626] text-[#E9543B] focus:ring-[#E9543B] bg-[#000000]"
                />
                <span v-else class="w-3.5 h-3.5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-[10px]">✓</span>

                <div>
                  <div class="font-medium text-white">{{ chem.name }}</div>
                  <div class="text-[10px] text-[#888888] font-mono">{{ chem.code }} &bull; {{ chem.category }}</div>
                </div>
              </div>

              <span 
                v-if="line.chemicals?.some(c => c.id === chem.id)" 
                class="text-[10px] font-mono text-emerald-400 bg-[#1A1A1A] px-1.5 py-0.5 rounded border border-[#262626]"
              >
                Sudah Terpasang
              </span>
            </label>
          </div>

          <div class="flex justify-end gap-2 pt-2 border-t border-[#262626]">
            <button 
              @click="isAddChemModalOpen = false"
              type="button" 
              class="px-3 py-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] text-xs font-medium border border-[#262626]"
            >
              Batal
            </button>
            <button 
              @click="submitLinkFromCatalog"
              :disabled="isLinkingChemical || selectedCatalogChemIds.length === 0"
              class="px-4 py-1.5 rounded-md bg-[#E9543B] hover:bg-[#D8432A] text-white text-xs font-semibold transition-colors disabled:opacity-50"
            >
              <span v-if="isLinkingChemical">Menghubungkan...</span>
              <span v-else>Tambahkan ke Bagian Ini ({{ selectedCatalogChemIds.length }})</span>
            </button>
          </div>
        </div>

        <!-- Body Tab 2: Buat Bahan Baru -->
        <div v-else class="p-4 space-y-3 text-xs max-h-[70vh] overflow-y-auto">
          <div>
            <label class="block font-medium text-[#E5E5E5] mb-1">
              Nama Bahan Kimia <span class="text-[#E9543B]">*</span>
            </label>
            <input 
              v-model="newChemicalForm.name" 
              type="text" 
              required 
              placeholder="misal: PU Primer 800"
              class="w-full bg-[#000000] border border-[#262626] rounded-md px-3 py-1.5 text-xs text-white placeholder-[#888888] focus:outline-none focus:border-[#E9543B]"
            />
          </div>

          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block font-medium text-[#E5E5E5] mb-1">
                Kode Material <span class="text-[#E9543B]">*</span>
              </label>
              <input 
                v-model="newChemicalForm.code" 
                type="text" 
                required 
                placeholder="CHM-PU800"
                class="w-full bg-[#000000] border border-[#262626] rounded-md px-3 py-1.5 text-xs font-mono uppercase text-white placeholder-[#888888] focus:outline-none focus:border-[#E9543B]"
              />
            </div>
            <div>
              <label class="block font-medium text-[#E5E5E5] mb-1">
                Kategori
              </label>
              <input 
                v-model="newChemicalForm.category" 
                type="text" 
                placeholder="Primer / Lem"
                class="w-full bg-[#000000] border border-[#262626] rounded-md px-3 py-1.5 text-xs text-white placeholder-[#888888] focus:outline-none focus:border-[#E9543B]"
              />
            </div>
          </div>

          <!-- Upload PDF -->
          <div>
            <label class="block font-medium text-[#E5E5E5] mb-1">
              Berkas PDF Dokumen ADIS Q-SDS
            </label>
            <div class="border border-dashed border-[#262626] hover:border-[#404040] rounded-md p-2.5 text-center bg-[#000000]">
              <input 
                type="file" 
                accept="application/pdf" 
                id="modal-pdf-upload"
                class="hidden" 
                @change="handlePdfFileSelect" 
              />
              <label for="modal-pdf-upload" class="cursor-pointer block">
                <FileUp class="w-4 h-4 mx-auto text-[#888888] mb-0.5" />
                <span class="block text-xs font-medium text-white truncate">
                  {{ newChemicalForm.pdfFile ? newChemicalForm.pdfFile.name : 'Pilih Berkas PDF (Opsional)' }}
                </span>
              </label>
            </div>
          </div>

          <!-- GHS Selection -->
          <div>
            <label class="block font-medium text-[#E5E5E5] mb-1">
              Piktogram Bahaya GHS
            </label>
            <div class="grid grid-cols-2 gap-1 p-2 bg-[#000000] rounded-md border border-[#262626]">
              <label 
                v-for="(val, key) in GHS_DATA" 
                :key="key"
                class="flex items-center gap-1.5 p-1 rounded hover:bg-[#111111] cursor-pointer text-[11px]"
              >
                <input 
                  type="checkbox" 
                  :value="key" 
                  v-model="newChemicalForm.ghs_symbols"
                  class="rounded border-[#262626] text-[#E9543B] focus:ring-[#E9543B] bg-[#000000]"
                />
                <span class="text-[#E5E5E5] truncate">{{ val.name }}</span>
              </label>
            </div>
          </div>

          <!-- APD Selection -->
          <div>
            <label class="block font-medium text-[#E5E5E5] mb-1">
              Alat Pelindung Diri (APD)
            </label>
            <div class="grid grid-cols-2 gap-1 p-2 bg-[#000000] rounded-md border border-[#262626] max-h-28 overflow-y-auto">
              <label 
                v-for="(val, key) in PPE_DATA" 
                :key="key"
                class="flex items-center gap-1.5 p-1 rounded hover:bg-[#111111] cursor-pointer text-[11px]"
              >
                <input 
                  type="checkbox" 
                  :value="key" 
                  v-model="newChemicalForm.ppe_required"
                  class="rounded border-[#262626] text-[#E9543B] focus:ring-[#E9543B] bg-[#000000]"
                />
                <span class="text-[#E5E5E5] truncate">{{ val.name }}</span>
              </label>
            </div>
          </div>

          <!-- P3K Ringkas -->
          <div class="space-y-1 pt-1 border-t border-[#262626]">
            <label class="block font-medium text-[#E5E5E5]">
              Petunjuk P3K Inhalasi &amp; Kulit
            </label>
            <textarea 
              v-model="newChemicalForm.first_aid.inhalation"
              rows="1" 
              placeholder="P3K Inhalasi..."
              class="w-full bg-[#000000] border border-[#262626] rounded-md p-1.5 text-xs text-white focus:outline-none focus:border-[#E9543B]"
            ></textarea>
            <textarea 
              v-model="newChemicalForm.first_aid.skin"
              rows="1" 
              placeholder="P3K Kontak Kulit..."
              class="w-full bg-[#000000] border border-[#262626] rounded-md p-1.5 text-xs text-white focus:outline-none focus:border-[#E9543B]"
            ></textarea>
          </div>

          <div class="flex justify-end gap-2 pt-2 border-t border-[#262626]">
            <button 
              @click="isAddChemModalOpen = false"
              type="button" 
              class="px-3 py-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] text-xs font-medium border border-[#262626]"
            >
              Batal
            </button>
            <button 
              @click="submitCreateAndLinkChemical"
              :disabled="isCreatingChem"
              class="px-4 py-1.5 rounded-md bg-[#E9543B] hover:bg-[#D8432A] text-white text-xs font-semibold transition-colors disabled:opacity-50"
            >
              <span v-if="isCreatingChem">Menyimpan...</span>
              <span v-else>Simpan &amp; Pasang ke Bagian</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- ======================================================================= -->
    <!-- MODAL: EDIT LINI PRODUKSI                                              -->
    <!-- ======================================================================= -->
    <div 
      v-if="isEditLineModalOpen" 
      class="fixed inset-0 z-50 overflow-y-auto bg-black/85 flex items-center justify-center p-3 sm:p-4"
      @click.self="isEditLineModalOpen = false"
    >
      <div class="bg-[#111111] border border-[#262626] rounded-md w-full max-w-md overflow-hidden text-[#E5E5E5]">
        <div class="bg-[#111111] px-4 py-3 border-b border-[#262626] flex items-center justify-between">
          <h3 class="font-bold text-sm text-[#FFFFFF]">Edit Bagian Produksi</h3>
          <button 
            @click="isEditLineModalOpen = false"
            class="p-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#888888] hover:text-[#FFFFFF] border border-[#262626] transition-colors"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <form @submit.prevent="submitEditLine" class="p-4 space-y-3 text-xs">
          <div>
            <label class="block font-medium text-[#E5E5E5] mb-1">
              Nama Bagian <span class="text-[#E9543B]">*</span>
            </label>
            <input 
              v-model="editLineForm.name" 
              type="text" 
              required 
              class="w-full bg-[#000000] border border-[#262626] rounded-md px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#E9543B]"
            />
          </div>

          <div>
            <label class="block font-medium text-[#E5E5E5] mb-1">
              URL Slug <span class="text-[#E9543B]">*</span>
            </label>
            <div class="flex items-center bg-[#000000] border border-[#262626] rounded-md px-2.5 py-1 text-xs font-mono text-[#888888]">
              <span>/line/</span>
              <input 
                v-model="editLineForm.slug" 
                type="text" 
                required 
                class="bg-transparent text-white font-mono flex-1 focus:outline-none ml-1"
              />
            </div>
          </div>

          <div>
            <label class="block font-medium text-[#E5E5E5] mb-1">
              Area Pabrik
            </label>
            <input 
              v-model="editLineForm.location" 
              type="text" 
              class="w-full bg-[#000000] border border-[#262626] rounded-md px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#E9543B]"
            />
          </div>

          <div class="flex justify-end gap-2 pt-3 border-t border-[#262626]">
            <button 
              @click="isEditLineModalOpen = false"
              type="button" 
              class="px-3 py-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] text-xs font-medium border border-[#262626]"
            >
              Batal
            </button>
            <button 
              type="submit"
              :disabled="isSubmittingEditLine"
              class="px-4 py-1.5 rounded-md bg-[#E9543B] hover:bg-[#D8432A] text-white text-xs font-semibold transition-colors disabled:opacity-50"
            >
              <span v-if="isSubmittingEditLine">Menyimpan...</span>
              <span v-else>Simpan Perubahan</span>
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modals P3K, PDF, dan Label -->
    <FirstAidModal 
      v-if="selectedChemicalForFirstAid"
      :chemical="selectedChemicalForFirstAid" 
      :is-open="isFirstAidOpen" 
      @close="isFirstAidOpen = false" 
    />

    <InlinePdfViewer 
      v-if="selectedChemicalForPdf"
      :pdf-url="selectedChemicalForPdf.pdf_url" 
      :title="`ADIS Q-SDS: ${selectedChemicalForPdf.name} (${selectedChemicalForPdf.code})`" 
      :is-open="isPdfViewerOpen" 
      @close="isPdfViewerOpen = false" 
    />

    <QrLabelModal 
      v-if="line"
      :line="line" 
      :is-open="isLabelModalOpen" 
      @close="isLabelModalOpen = false" 
    />

    <!-- Modal Konfirmasi Hapus Lini (Sleek Dark Mode) -->
    <ConfirmModal 
      :is-open="isDeleteLineModalOpen"
      title="Hapus Bagian Produksi"
      message="Apakah Anda yakin ingin menghapus bagian produksi ini? Data stasiun kerja dan relasi bahan kimianya akan dihapus dari sistem."
      :item-name="line ? `${line.name} (${line.slug})` : ''"
      confirm-text="Hapus Bagian"
      cancel-text="Batal"
      variant="danger"
      :is-loading="isDeletingLine"
      @confirm="confirmDeleteLine"
      @close="isDeleteLineModalOpen = false"
    />

    <!-- Modal Konfirmasi Lepas Bahan dari Lini (Sleek Dark Mode) -->
    <ConfirmModal 
      :is-open="isUnlinkModalOpen"
      title="Lepas Bahan dari Bagian"
      message="Apakah Anda yakin ingin melepaskan bahan ini dari bagian kerja? Dokumen keselamatan dan data bahan di katalog master tetap aman tersimpan."
      :item-name="chemToUnlink ? `${chemToUnlink.name} (${chemToUnlink.code})` : ''"
      confirm-text="Lepaskan Bahan"
      cancel-text="Batal"
      variant="danger"
      :is-loading="isUnlinkingChem"
      @confirm="confirmRemoveChemical"
      @close="isUnlinkModalOpen = false"
    />
  </div>
</template>
