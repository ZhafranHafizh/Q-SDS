<script setup>
import { ref, reactive, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { msdsService, getLocalProductionLines, getLocalChemicals } from '../lib/supabase';
import { GHS_DATA, addCustomGhs, deleteCustomGhs, registerKnownGhsKeys } from '../lib/ghs-data';
import { PPE_DATA, addCustomPpe, deleteCustomPpe, registerKnownPpeKeys } from '../lib/ppe-data';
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

// State Tambah Piktogram GHS Kustom (Line Detail)
const isAddingCustomGhs = ref(false);
const newCustomGhs = reactive({ name: '', code: 'GHS' });
const handleAddCustomGhs = () => {
  if (!newCustomGhs.name.trim()) return;
  const created = addCustomGhs({ name: newCustomGhs.name, code: newCustomGhs.code });
  if (created && !newChemicalForm.ghs_symbols.includes(created.key)) {
    newChemicalForm.ghs_symbols.push(created.key);
  }
  newCustomGhs.name = '';
  newCustomGhs.code = 'GHS';
  isAddingCustomGhs.value = false;
};
const handleRemoveCustomGhs = (key) => {
  if (confirm(`Hapus opsi piktogram "${GHS_DATA[key]?.name || key}"?`)) {
    deleteCustomGhs(key);
    newChemicalForm.ghs_symbols = newChemicalForm.ghs_symbols.filter(k => k !== key);
  }
};

// State Tambah APD Kustom (Line Detail)
const isAddingCustomPpe = ref(false);
const newCustomPpe = reactive({ name: '', category: '' });
const handleAddCustomPpe = () => {
  if (!newCustomPpe.name.trim()) return;
  const created = addCustomPpe({ name: newCustomPpe.name, category: newCustomPpe.category });
  if (created && !newChemicalForm.ppe_required.includes(created.key)) {
    newChemicalForm.ppe_required.push(created.key);
  }
  newCustomPpe.name = '';
  newCustomPpe.category = '';
  isAddingCustomPpe.value = false;
};
const handleRemoveCustomPpe = (key) => {
  if (confirm(`Hapus opsi APD "${PPE_DATA[key]?.name || key}"?`)) {
    deleteCustomPpe(key);
    newChemicalForm.ppe_required = newChemicalForm.ppe_required.filter(k => k !== key);
  }
};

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
    <div class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#D0D7DE]">
      <div class="flex items-center gap-2">
        <router-link 
          to="/dashboard" 
          class="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F2328] hover:text-[#24338A] bg-[#F6F8FA] hover:bg-[#EAEFF2] px-3 py-1.5 rounded-md border border-[#D0D7DE] hover:border-[#8C959F] transition-colors"
        >
          <ArrowLeft class="w-3.5 h-3.5" />
          <span>Daftar Bagian</span>
        </router-link>

        <router-link
          to="/scanner"
          class="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F2328] hover:text-[#24338A] bg-[#F6F8FA] hover:bg-[#EAEFF2] px-3 py-1.5 rounded-md border border-[#D0D7DE] hover:border-[#8C959F] transition-colors"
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
          class="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F2328] hover:text-[#24338A] bg-[#F6F8FA] hover:bg-[#EAEFF2] border border-[#D0D7DE] hover:border-[#8C959F] px-3 py-1.5 rounded-md transition-colors"
          title="Ubah identitas bagian ini"
        >
          <Pencil class="w-3.5 h-3.5 text-[#656D76]" />
          <span>Edit Bagian</span>
        </button>

        <!-- Tombol Hapus Lini (Khusus Admin) -->
        <button 
          v-if="line && isAdmin"
          @click="promptDeleteLine"
          class="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 hover:text-rose-700 bg-[#F6F8FA] hover:bg-rose-50 border border-[#D0D7DE] hover:border-rose-300 px-3 py-1.5 rounded-md transition-colors"
          title="Hapus bagian produksi ini"
        >
          <Trash2 class="w-3.5 h-3.5" />
          <span>Hapus</span>
        </button>

        <!-- Tombol Cetak Label (Khusus Admin) -->
        <button 
          v-if="line && isAdmin"
          @click="openLabelModal"
          class="inline-flex items-center gap-1.5 text-xs font-medium text-white bg-[#24338A] hover:bg-[#1B2773] px-3 py-1.5 rounded-md transition-colors shadow-sm"
          title="Cetak lembar QR format kertas A4"
        >
          <Printer class="w-3.5 h-3.5 text-white" />
          <span>Cetak Lembar QR (A4)</span>
        </button>

        <!-- Refresh Data -->
        <button 
          @click="fetchLineData" 
          class="p-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] border border-[#D0D7DE] hover:border-[#8C959F] transition-colors"
          title="Segarkan Data"
        >
          <RefreshCw class="w-3.5 h-3.5" :class="{ 'animate-spin': loading }" />
        </button>
      </div>
    </div>

    <!-- Alert Sukses -->
    <div 
      v-if="successMessage" 
      class="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs p-3 rounded-md flex items-center justify-between"
    >
      <div class="flex items-center gap-2">
        <CheckCircle2 class="w-4 h-4 flex-shrink-0 text-emerald-600" />
        <span>{{ successMessage }}</span>
      </div>
      <button @click="successMessage = null" class="text-emerald-700 hover:text-emerald-900 text-xs underline font-mono">
        Tutup
      </button>
    </div>

    <!-- Loading State -->
    <div v-if="loading" class="py-20 text-center text-[#656D76]">
      <div class="inline-block w-6 h-6 border-2 border-[#24338A] border-t-transparent rounded-full animate-spin mb-2"></div>
      <p class="text-xs font-mono">Memuat data lembar keselamatan bagian...</p>
    </div>

    <!-- Error State -->
    <div v-else-if="errorMessage" class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-md p-8 text-center max-w-md mx-auto shadow-sm">
      <ShieldAlert class="w-8 h-8 text-rose-600 mx-auto mb-2" />
      <h2 class="text-base font-bold text-[#1F2328] mb-1">Data Tidak Ditemukan</h2>
      <p class="text-xs text-[#656D76] mb-5">{{ errorMessage }}</p>
      <div class="flex justify-center gap-2">
        <router-link to="/scanner" class="px-3 py-1.5 bg-[#24338A] hover:bg-[#1B2773] text-white rounded-md text-xs font-semibold shadow-sm">
          Scan QR Lain
        </router-link>
        <router-link to="/" class="px-3 py-1.5 bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] rounded-md text-xs font-medium border border-[#D0D7DE]">
          Kembali ke Beranda
        </router-link>
      </div>
    </div>

    <!-- Detail Lini -->
    <div v-else-if="line" class="space-y-6">
      <div class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-md p-4 sm:p-5 shadow-sm">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div class="flex items-center gap-2 mb-1.5">
              <span class="text-[10px] font-mono text-[#656D76] bg-[#F6F8FA] border border-[#D0D7DE] px-1.5 py-0.5 rounded">
                Bagian Produksi
              </span>
              <span class="text-[10px] font-mono text-[#656D76] bg-[#F6F8FA] border border-[#D0D7DE] px-1.5 py-0.5 rounded">
                slug: {{ line.slug }}
              </span>
            </div>

            <!-- Judul Utama Solid Text -->
            <h1 class="text-xl sm:text-2xl font-bold text-[#1F2328] tracking-tight">
              {{ line.name }}
            </h1>

            <div class="flex items-center gap-1.5 mt-1.5 text-xs text-[#656D76]">
              <MapPin class="w-3.5 h-3.5 text-[#656D76] flex-shrink-0" />
              <span>{{ line.location || 'Area Produksi' }}</span>
            </div>
          </div>

          <!-- Metrik Ringkas Bahan -->
          <div class="flex items-center gap-4 bg-[#F6F8FA] border border-[#D0D7DE] rounded-md px-3.5 py-2.5">
            <div>
              <div class="text-[10px] font-mono uppercase text-[#656D76]">Bahan Terdaftar</div>
              <div class="text-lg font-bold text-[#1F2328]">
                {{ line.chemicals ? line.chemicals.length : 0 }}
                <span class="text-xs font-normal text-[#656D76]">Material</span>
              </div>
            </div>
            <div class="w-px h-8 bg-[#D0D7DE]"></div>
            <div>
              <div class="text-[10px] font-mono uppercase text-[#656D76]">Status Tanggap</div>
              <div class="text-xs font-semibold text-emerald-600 mt-0.5">
                Siap Diakses
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Section Title & Tombol Tambah Bahan Langsung -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="text-sm font-semibold text-[#1F2328] tracking-tight">
            Katalog Bahan Kimia di Bagian Ini
          </h2>
          <span class="text-xs text-[#656D76]">
            Klik P3K Darurat untuk panduan instan atau kelola bahan di stasiun kerja ini.
          </span>
        </div>

        <div class="flex items-center gap-2 self-start sm:self-auto">
          <!-- Tombol Sinkronisasi Offline untuk Seluruh Pekerja -->
          <button 
            v-if="line.chemicals && line.chemicals.length > 0"
            @click="syncAllLinePdfs"
            :disabled="isSyncingPdfs"
            class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] border border-[#D0D7DE] text-[#1F2328] text-xs font-semibold transition-all shadow-sm disabled:opacity-50"
            title="Unduh seluruh dokumen ADIS Q-SDS pada bagian ini ke memori HP agar dapat dibuka saat deadzone tanpa sinyal"
          >
            <HardDriveDownload class="w-4 h-4 text-[#24338A]" :class="{ 'animate-bounce': isSyncingPdfs }" />
            <span>{{ isSyncingPdfs ? syncProgressText : 'Simpan Semua Dokumen Offline' }}</span>
          </button>

          <!-- Tombol Tambah Bahan Kimia Langsung (Khusus Admin) -->
          <button 
            v-if="isAdmin"
            @click="openAddChemicalModal"
            class="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-[#24338A] hover:bg-[#1B2773] text-white text-xs font-semibold transition-colors shadow-sm"
          >
            <Plus class="w-3.5 h-3.5" />
            <span>Tambah Bahan ke Bagian</span>
          </button>
        </div>
      </div>

      <!-- Empty State -->
      <div 
        v-if="!line.chemicals || line.chemicals.length === 0" 
        class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-md p-6 text-center text-[#656D76] text-xs space-y-3 shadow-sm"
      >
        <Info class="w-6 h-6 mx-auto text-[#656D76]" />
        <p class="font-medium text-[#1F2328]">Belum ada bahan kimia yang dipetakan pada bagian ini.</p>
        <button 
          v-if="isAdmin"
          @click="openAddChemicalModal"
          class="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#24338A] hover:bg-[#1B2773] text-white text-xs font-semibold transition-colors"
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
          class="bg-[#FFFFFF] border border-[#D0D7DE] hover:border-[#8C959F] rounded-md p-3 sm:p-4 flex flex-col justify-between transition-colors relative group cursor-pointer shadow-sm"
        >
          <!-- Info Bahan -->
          <div class="space-y-2 sm:space-y-2.5">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="text-[9px] sm:text-[10px] font-mono text-[#656D76] bg-[#F6F8FA] border border-[#D0D7DE] px-1.5 py-0.5 rounded">
                    {{ chemical.code }}
                  </span>
                  <span class="text-[10px] sm:text-[11px] text-[#656D76] truncate">
                    {{ chemical.category || 'Material' }}
                  </span>
                  <span 
                    v-if="chemical.raw_sds"
                    class="text-[9px] sm:text-[10px] font-mono text-[#24338A] bg-[#EEF2FF] border border-[#24338A]/30 px-1.5 py-0.5 rounded"
                  >
                    Raw Vendor
                  </span>
                </div>
                <h3 class="text-sm sm:text-base font-bold text-[#1F2328] group-hover:text-[#24338A] transition-colors mt-1 leading-snug flex items-center justify-between">
                  <span>{{ chemical.name }}</span>
                  <ChevronRight class="w-3.5 h-3.5 text-[#656D76] group-hover:text-[#24338A] group-hover:translate-x-0.5 transition-all flex-shrink-0" />
                </h3>
              </div>

              <!-- Tombol Lepas dari Lini Ini (Khusus Admin) -->
              <button 
                v-if="isAdmin"
                @click.stop="promptRemoveChemical(chemical)"
                class="p-1 rounded bg-[#F6F8FA] hover:bg-red-50 text-[#656D76] hover:text-red-600 border border-[#D0D7DE] hover:border-red-300 transition-colors opacity-80 group-hover:opacity-100 flex-shrink-0"
                title="Lepaskan bahan dari bagian ini"
              >
                <Trash2 class="w-3.5 h-3.5" />
              </button>
            </div>

            <!-- Simbol Bahaya GHS (Compact) -->
            <div>
              <div class="text-[9px] sm:text-[10px] font-mono uppercase text-[#656D76] mb-1">Piktogram Bahaya</div>
              <div class="flex flex-wrap gap-1">
                <template v-if="chemical.ghs_symbols && chemical.ghs_symbols.length > 0">
                  <GhsBadge 
                    v-for="sym in chemical.ghs_symbols" 
                    :key="sym" 
                    :symbol-key="sym"
                    size="compact"
                  />
                </template>
                <span v-else class="text-[10px] text-[#656D76] italic">Tidak ada catatan bahaya spesifik</span>
              </div>
            </div>

            <!-- APD Diwajibkan (Compact) -->
            <div>
              <div class="text-[9px] sm:text-[10px] font-mono uppercase text-[#656D76] mb-1">APD Wajib</div>
              <div class="flex flex-wrap gap-1">
                <template v-if="chemical.ppe_required && chemical.ppe_required.length > 0">
                  <PpeBadge 
                    v-for="ppe in chemical.ppe_required" 
                    :key="ppe" 
                    :ppe-key="ppe" 
                    size="compact"
                  />
                </template>
                <span v-else class="text-[10px] text-[#656D76] italic">Gunakan APD standar</span>
              </div>
            </div>
          </div>

          <!-- Aksi Cepat Sesuai ui-ux-guidelines.md: P3K Darurat (Secondary Abu-abu) & Lihat Dokumen (Primary ADF Blue) -->
          <div class="pt-2.5 mt-2.5 border-t border-[#D0D7DE] flex items-center gap-2">
            <button 
              @click.stop="openFirstAidModal(chemical)"
              class="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] border border-[#D0D7DE] hover:border-[#8C959F] text-[11px] sm:text-xs font-medium transition-colors"
            >
              <AlertOctagon class="w-3.5 h-3.5 text-[#D8432A]" />
              <span>P3K Darurat</span>
            </button>

            <button 
              @click.stop="openPdfViewer(chemical)"
              class="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md bg-[#24338A] hover:bg-[#1B2773] text-white text-[11px] sm:text-xs font-semibold transition-colors shadow-sm"
            >
              <FileText class="w-3.5 h-3.5" />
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
      class="fixed inset-0 z-50 overflow-y-auto bg-black/40 flex items-center justify-center p-3 sm:p-4"
      @click.self="isAddChemModalOpen = false"
    >
      <div class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-md w-full max-w-xl overflow-hidden text-[#1F2328] shadow-lg">
        <!-- Header Modal -->
        <div class="bg-[#FFFFFF] px-4 py-3 border-b border-[#D0D7DE] flex items-center justify-between">
          <div>
            <h3 class="font-bold text-sm text-[#1F2328]">Tambah Bahan ke Bagian: {{ line.name }}</h3>
            <p class="text-xs text-[#656D76]">Pilih dari katalog yang ada atau daftarkan bahan kimia baru.</p>
          </div>
          <button 
            @click="isAddChemModalOpen = false"
            class="p-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#656D76] hover:text-[#1F2328] border border-[#D0D7DE] transition-colors"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <!-- Tab Pemilihan -->
        <div class="flex border-b border-[#D0D7DE] bg-[#F6F8FA] px-4 pt-2 gap-4 text-xs font-semibold">
          <button
            @click="addChemTab = 'catalog'"
            class="pb-2 border-b-2 transition-colors flex items-center gap-1.5"
            :class="addChemTab === 'catalog' ? 'border-[#24338A] text-[#24338A]' : 'border-transparent text-[#656D76] hover:text-[#1F2328]'"
          >
            <Database class="w-3.5 h-3.5" />
            <span>Pilih dari Katalog</span>
          </button>
          <button
            @click="addChemTab = 'new'"
            class="pb-2 border-b-2 transition-colors flex items-center gap-1.5"
            :class="addChemTab === 'new' ? 'border-[#24338A] text-[#24338A]' : 'border-transparent text-[#656D76] hover:text-[#1F2328]'"
          >
            <Plus class="w-3.5 h-3.5" />
            <span>Buat Bahan Baru</span>
          </button>
        </div>

        <!-- Body Tab 1: Pilih dari Katalog -->
        <div v-if="addChemTab === 'catalog'" class="p-4 space-y-4">
          <p class="text-xs text-[#656D76]">Centang bahan yang aktif digunakan di bagian kerja ini:</p>
          <div class="max-h-64 overflow-y-auto space-y-2 p-2 bg-[#F6F8FA] rounded-md border border-[#D0D7DE]">
            <label 
              v-for="chem in allCatalogChemicals" 
              :key="chem.id"
              class="flex items-center justify-between p-2 rounded hover:bg-[#FFFFFF] cursor-pointer text-xs select-none border border-transparent hover:border-[#D0D7DE]"
            >
              <div class="flex items-center gap-2.5">
                <!-- Checkbox hanya jika belum terpasang -->
                <input 
                  v-if="!line.chemicals?.some(c => c.id === chem.id)"
                  type="checkbox" 
                  :value="chem.id" 
                  v-model="selectedCatalogChemIds"
                  class="rounded border-[#D0D7DE] text-[#24338A] focus:ring-[#24338A] bg-[#FFFFFF]"
                />
                <span v-else class="w-3.5 h-3.5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-[10px] font-bold">✓</span>

                <div>
                  <div class="font-medium text-[#1F2328]">{{ chem.name }}</div>
                  <div class="text-[10px] text-[#656D76] font-mono">{{ chem.code }} &bull; {{ chem.category }}</div>
                </div>
              </div>

              <span 
                v-if="line.chemicals?.some(c => c.id === chem.id)" 
                class="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200"
              >
                Sudah Terpasang
              </span>
            </label>
          </div>

          <div class="flex justify-end gap-2 pt-2 border-t border-[#D0D7DE]">
            <button 
              @click="isAddChemModalOpen = false"
              type="button" 
              class="px-3 py-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] text-xs font-medium border border-[#D0D7DE]"
            >
              Batal
            </button>
            <button 
              @click="submitLinkFromCatalog"
              :disabled="isLinkingChemical || selectedCatalogChemIds.length === 0"
              class="px-4 py-1.5 rounded-md bg-[#24338A] hover:bg-[#1B2773] text-white text-xs font-semibold transition-colors disabled:opacity-50"
            >
              <span v-if="isLinkingChemical">Menghubungkan...</span>
              <span v-else>Tambahkan ke Bagian Ini ({{ selectedCatalogChemIds.length }})</span>
            </button>
          </div>
        </div>

        <!-- Body Tab 2: Buat Bahan Baru -->
        <div v-else class="p-4 space-y-3 text-xs max-h-[70vh] overflow-y-auto">
          <div>
            <label class="block font-medium text-[#1F2328] mb-1">
              Nama Bahan Kimia <span class="text-[#24338A]">*</span>
            </label>
            <input 
              v-model="newChemicalForm.name" 
              type="text" 
              required 
              placeholder="misal: PU Primer 800"
              class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-1.5 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A]"
            />
          </div>

          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block font-medium text-[#1F2328] mb-1">
                Kode Material <span class="text-[#24338A]">*</span>
              </label>
              <input 
                v-model="newChemicalForm.code" 
                type="text" 
                required 
                placeholder="CHM-PU800"
                class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-1.5 text-xs font-mono uppercase text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A]"
              />
            </div>
            <div>
              <label class="block font-medium text-[#1F2328] mb-1">
                Kategori
              </label>
              <input 
                v-model="newChemicalForm.category" 
                type="text" 
                placeholder="Primer / Lem"
                class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-1.5 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A]"
              />
            </div>
          </div>

          <!-- Upload PDF -->
          <div>
            <label class="block font-medium text-[#1F2328] mb-1">
              Berkas PDF Dokumen ADIS Q-SDS
            </label>
            <div class="border border-dashed border-[#D0D7DE] hover:border-[#8C959F] rounded-md p-2.5 text-center bg-[#F6F8FA]">
              <input 
                type="file" 
                accept="application/pdf" 
                id="modal-pdf-upload" 
                class="hidden" 
                @change="handlePdfFileSelect" 
              />
              <label for="modal-pdf-upload" class="cursor-pointer block">
                <FileUp class="w-4 h-4 mx-auto text-[#656D76] mb-0.5" />
                <span class="block text-xs font-medium text-[#1F2328] truncate">
                  {{ newChemicalForm.pdfFile ? newChemicalForm.pdfFile.name : 'Pilih Berkas PDF (Opsional)' }}
                </span>
              </label>
            </div>
          </div>

          <!-- GHS Selection -->
          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="block font-medium text-[#1F2328]">
                Piktogram Bahaya GHS
              </label>
              <button 
                type="button" 
                @click="isAddingCustomGhs = !isAddingCustomGhs"
                class="text-[11px] text-[#24338A] hover:underline font-mono font-medium inline-flex items-center gap-1"
              >
                <Plus class="w-3 h-3" />
                <span>{{ isAddingCustomGhs ? 'Tutup' : '+ Tambah' }}</span>
              </button>
            </div>

            <!-- Form Tambah Piktogram Kustom Baru (Inline) -->
            <div v-if="isAddingCustomGhs" class="mb-2 p-2 bg-[#FFFFFF] border border-[#24338A] rounded-md space-y-1.5 text-xs shadow-xs">
              <div class="flex items-center justify-between">
                <span class="font-semibold text-[#1F2328] text-[11px]">Tambah Piktogram Baru</span>
                <button type="button" @click="isAddingCustomGhs = false" class="text-[#656D76] hover:text-[#1F2328] text-xs font-mono">✕</button>
              </div>
              <div class="grid grid-cols-2 gap-1.5">
                <input 
                  v-model="newCustomGhs.name" 
                  type="text" 
                  placeholder="Nama piktogram..."
                  class="bg-[#FFFFFF] border border-[#D0D7DE] rounded px-2 py-1 text-xs text-[#1F2328] focus:outline-none focus:border-[#24338A]"
                  @keydown.enter.prevent="handleAddCustomGhs"
                />
                <input 
                  v-model="newCustomGhs.code" 
                  type="text" 
                  placeholder="Kode GHS..."
                  class="bg-[#FFFFFF] border border-[#D0D7DE] rounded px-2 py-1 text-xs text-[#1F2328] focus:outline-none focus:border-[#24338A]"
                  @keydown.enter.prevent="handleAddCustomGhs"
                />
              </div>
              <div class="flex justify-end gap-1 pt-0.5">
                <button 
                  type="button" 
                  @click="handleAddCustomGhs"
                  :disabled="!newCustomGhs.name.trim()"
                  class="px-2 py-0.5 bg-[#24338A] hover:bg-[#1B2773] text-white rounded text-[11px] font-semibold disabled:opacity-50"
                >
                  Simpan & Centang
                </button>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-1 p-2 bg-[#F6F8FA] rounded-md border border-[#D0D7DE] max-h-36 overflow-y-auto">
              <div 
                v-for="(val, key) in GHS_DATA" 
                :key="key"
                class="group flex items-center justify-between p-1 rounded hover:bg-[#FFFFFF] text-[11px] transition-colors"
              >
                <label class="flex items-center gap-1.5 cursor-pointer min-w-0 flex-1">
                  <input 
                    type="checkbox" 
                    :value="key" 
                    v-model="newChemicalForm.ghs_symbols"
                    class="rounded border-[#D0D7DE] text-[#24338A] focus:ring-[#24338A] bg-[#FFFFFF] flex-shrink-0"
                  />
                  <span class="text-[#1F2328] truncate">{{ val.name }}</span>
                </label>
                <button 
                  v-if="val.isCustom" 
                  type="button" 
                  @click.stop="handleRemoveCustomGhs(key)"
                  class="opacity-0 group-hover:opacity-100 text-[#656D76] hover:text-red-600 p-0.5 rounded text-[10px] ml-1"
                  title="Hapus opsi piktogram kustom ini"
                >
                  ✕
                </button>
              </div>
            </div>
          </div>

          <!-- APD Selection -->
          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="block font-medium text-[#1F2328]">
                Alat Pelindung Diri (APD)
              </label>
              <button 
                type="button" 
                @click="isAddingCustomPpe = !isAddingCustomPpe"
                class="text-[11px] text-[#24338A] hover:underline font-mono font-medium inline-flex items-center gap-1"
              >
                <Plus class="w-3 h-3" />
                <span>{{ isAddingCustomPpe ? 'Tutup' : '+ Tambah' }}</span>
              </button>
            </div>

            <!-- Form Tambah APD Kustom Baru (Inline) -->
            <div v-if="isAddingCustomPpe" class="mb-2 p-2 bg-[#FFFFFF] border border-[#24338A] rounded-md space-y-1.5 text-xs shadow-xs">
              <div class="flex items-center justify-between">
                <span class="font-semibold text-[#1F2328] text-[11px]">Tambah APD Baru</span>
                <button type="button" @click="isAddingCustomPpe = false" class="text-[#656D76] hover:text-[#1F2328] text-xs font-mono">✕</button>
              </div>
              <div class="grid grid-cols-2 gap-1.5">
                <input 
                  v-model="newCustomPpe.name" 
                  type="text" 
                  placeholder="Nama APD..."
                  class="bg-[#FFFFFF] border border-[#D0D7DE] rounded px-2 py-1 text-xs text-[#1F2328] focus:outline-none focus:border-[#24338A]"
                  @keydown.enter.prevent="handleAddCustomPpe"
                />
                <input 
                  v-model="newCustomPpe.category" 
                  type="text" 
                  placeholder="Kategori/standar..."
                  class="bg-[#FFFFFF] border border-[#D0D7DE] rounded px-2 py-1 text-xs text-[#1F2328] focus:outline-none focus:border-[#24338A]"
                  @keydown.enter.prevent="handleAddCustomPpe"
                />
              </div>
              <div class="flex justify-end gap-1 pt-0.5">
                <button 
                  type="button" 
                  @click="handleAddCustomPpe"
                  :disabled="!newCustomPpe.name.trim()"
                  class="px-2 py-0.5 bg-[#24338A] hover:bg-[#1B2773] text-white rounded text-[11px] font-semibold disabled:opacity-50"
                >
                  Simpan & Centang
                </button>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-1 p-2 bg-[#F6F8FA] rounded-md border border-[#D0D7DE] max-h-36 overflow-y-auto">
              <div 
                v-for="(val, key) in PPE_DATA" 
                :key="key"
                class="group flex items-center justify-between p-1 rounded hover:bg-[#FFFFFF] text-[11px] transition-colors"
              >
                <label class="flex items-center gap-1.5 cursor-pointer min-w-0 flex-1">
                  <input 
                    type="checkbox" 
                    :value="key" 
                    v-model="newChemicalForm.ppe_required"
                    class="rounded border-[#D0D7DE] text-[#24338A] focus:ring-[#24338A] bg-[#FFFFFF] flex-shrink-0"
                  />
                  <span class="text-[#1F2328] truncate">{{ val.name }}</span>
                </label>
                <button 
                  v-if="val.isCustom" 
                  type="button" 
                  @click.stop="handleRemoveCustomPpe(key)"
                  class="opacity-0 group-hover:opacity-100 text-[#656D76] hover:text-red-600 p-0.5 rounded text-[10px] ml-1"
                  title="Hapus opsi APD kustom ini"
                >
                  ✕
                </button>
              </div>
            </div>
          </div>

          <!-- P3K Ringkas -->
          <div class="space-y-1 pt-1 border-t border-[#D0D7DE]">
            <label class="block font-medium text-[#1F2328]">
              Petunjuk P3K Inhalasi &amp; Kulit
            </label>
            <textarea 
              v-model="newChemicalForm.first_aid.inhalation" 
              rows="1" 
              placeholder="P3K Inhalasi..."
              class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md p-1.5 text-xs text-[#1F2328] focus:outline-none focus:border-[#24338A]"
            ></textarea>
            <textarea 
              v-model="newChemicalForm.first_aid.skin" 
              rows="1" 
              placeholder="P3K Kontak Kulit..."
              class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md p-1.5 text-xs text-[#1F2328] focus:outline-none focus:border-[#24338A]"
            ></textarea>
          </div>

          <div class="flex justify-end gap-2 pt-2 border-t border-[#D0D7DE]">
            <button 
              @click="isAddChemModalOpen = false"
              type="button" 
              class="px-3 py-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] text-xs font-medium border border-[#D0D7DE]"
            >
              Batal
            </button>
            <button 
              @click="submitCreateAndLinkChemical"
              :disabled="isCreatingChem"
              class="px-4 py-1.5 rounded-md bg-[#24338A] hover:bg-[#1B2773] text-white text-xs font-semibold transition-colors disabled:opacity-50"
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
      class="fixed inset-0 z-50 overflow-y-auto bg-black/40 flex items-center justify-center p-3 sm:p-4"
      @click.self="isEditLineModalOpen = false"
    >
      <div class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-md w-full max-w-md overflow-hidden text-[#1F2328] shadow-lg">
        <div class="bg-[#FFFFFF] px-4 py-3 border-b border-[#D0D7DE] flex items-center justify-between">
          <h3 class="font-bold text-sm text-[#1F2328]">Edit Bagian Produksi</h3>
          <button 
            @click="isEditLineModalOpen = false"
            class="p-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#656D76] hover:text-[#1F2328] border border-[#D0D7DE] transition-colors"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <form @submit.prevent="submitEditLine" class="p-4 space-y-3 text-xs">
          <div>
            <label class="block font-medium text-[#1F2328] mb-1">
              Nama Bagian <span class="text-[#24338A]">*</span>
            </label>
            <input 
              v-model="editLineForm.name" 
              type="text" 
              required 
              class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-1.5 text-xs text-[#1F2328] focus:outline-none focus:border-[#24338A]"
            />
          </div>

          <div>
            <label class="block font-medium text-[#1F2328] mb-1">
              URL Slug <span class="text-[#24338A]">*</span>
            </label>
            <div class="flex items-center bg-[#F6F8FA] border border-[#D0D7DE] rounded-md px-2.5 py-1 text-xs font-mono text-[#656D76]">
              <span>/line/</span>
              <input 
                v-model="editLineForm.slug" 
                type="text" 
                required 
                class="bg-transparent text-[#1F2328] font-mono flex-1 focus:outline-none ml-1"
              />
            </div>
          </div>

          <div>
            <label class="block font-medium text-[#1F2328] mb-1">
              Area Pabrik
            </label>
            <input 
              v-model="editLineForm.location" 
              type="text" 
              class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-1.5 text-xs text-[#1F2328] focus:outline-none focus:border-[#24338A]"
            />
          </div>

          <div class="flex justify-end gap-2 pt-3 border-t border-[#D0D7DE]">
            <button 
              @click="isEditLineModalOpen = false"
              type="button" 
              class="px-3 py-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] text-xs font-medium border border-[#D0D7DE]"
            >
              Batal
            </button>
            <button 
              type="submit"
              :disabled="isSubmittingEditLine"
              class="px-4 py-1.5 rounded-md bg-[#24338A] hover:bg-[#1B2773] text-white text-xs font-semibold transition-colors disabled:opacity-50"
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
