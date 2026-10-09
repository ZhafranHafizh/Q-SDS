<script setup>
import { ref, reactive, onMounted, watch, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { msdsService } from '../lib/supabase';
import { loadNotifications } from '../lib/notification-store';
import { GHS_DATA } from '../lib/ghs-data';
import { PPE_DATA } from '../lib/ppe-data';
import GhsBadge from '../components/GhsBadge.vue';
import PpeBadge from '../components/PpeBadge.vue';
import QrLabelModal from '../components/QrLabelModal.vue';
import ConfirmModal from '../components/ConfirmModal.vue';
import FormModal from '../components/FormModal.vue';
import InlinePdfViewer from '../components/InlinePdfViewer.vue';
import { 
  PlusCircle, 
  Layers, 
  FileUp, 
  Printer, 
  CheckCircle2, 
  AlertCircle, 
  FileText, 
  RefreshCw,
  Building2,
  Database,
  Pencil,
  Trash2,
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  QrCode,
  FlaskConical,
  ShieldCheck,
  Search,
  MapPin
} from 'lucide-vue-next';

const route = useRoute();
const router = useRouter();

// Tab aktif: 'lines' | 'chemicals' | 'raw-sds' | null (null = menu pilihan awal)
const activeTab = ref(
  ['lines', 'chemicals', 'raw-sds'].includes(route.query.tab) 
    ? String(route.query.tab) 
    : null
);

const selectTab = (tab) => {
  activeTab.value = tab;
  if (tab) {
    router.push({ query: { ...route.query, tab } });
  } else {
    const query = { ...route.query };
    delete query.tab;
    router.push({ query });
  }
};

watch(
  () => route.query.tab,
  (newTab) => {
    if (newTab === 'lines' || newTab === 'chemicals' || newTab === 'raw-sds') {
      activeTab.value = newTab;
    } else {
      activeTab.value = null;
    }
  }
);

// Daftar modul administrasi (format grid ringkas & scalable untuk 10+ modul)
const adminModules = computed(() => [
  {
    id: 'lines',
    title: 'Bagian Produksi & QR',
    description: 'Master bagian, area pabrik & cetak lembar QR (A4)',
    badge: `${productionLines.value.length} Bagian`,
    icon: Layers
  },
  {
    id: 'chemicals',
    title: 'Katalog Bahan Kimia (SDS Ready)',
    description: 'Format perusahaan, piktogram GHS, P3K & tautan raw',
    badge: `${chemicals.value.length} Bahan`,
    icon: Database
  },
  {
    id: 'raw-sds',
    title: 'Dokumen SDS Mentah (Raw)',
    description: 'Arsip berkas asli dari perusahaan penyedia/vendor',
    badge: `${rawSdsList.value.length} Dokumen`,
    icon: FileUp
  }
]);

// State data
const chemicals = ref([]);
const productionLines = ref([]);
const rawSdsList = ref([]);
const loading = ref(true);
const isSubmittingChemical = ref(false);
const isSubmittingLine = ref(false);
const isSubmittingRawSds = ref(false);
const statusMessage = ref(null);

// State form modals (Tambah/Edit via modal, bukan side form)
const isLineFormModalOpen = ref(false);
const isChemFormModalOpen = ref(false);
const isRawSdsFormModalOpen = ref(false);
const errorMessage = ref(null);

// State edit Raw SDS
const editingRawSdsId = ref(null);
const isDeleteRawSdsConfirmOpen = ref(false);
const rawSdsToDelete = ref(null);
const isDeletingRawSds = ref(false);

const rawSdsForm = reactive({
  title: '',
  description: '',
  pdfFile: null
});
const rawSearchQuery = ref('');

// State Modal PDF Preview Admin
const previewPdfUrl = ref(null);
const previewPdfTitle = ref('');
const isPreviewPdfOpen = ref(false);

const openPdfPreview = (url, title) => {
  previewPdfUrl.value = url;
  previewPdfTitle.value = title || 'Pratinjau Dokumen PDF';
  isPreviewPdfOpen.value = true;
};

// State edit lini
const editingLineId = ref(null);

// Modal Cetak Label
const selectedLineForLabel = ref(null);
const isLabelModalOpen = ref(false);

// Modal Konfirmasi Hapus Lini (Custom Dark Mode)
const isDeleteConfirmOpen = ref(false);
const lineToDelete = ref(null);
const isDeletingLine = ref(false);

// State edit bahan kimia
const editingChemicalId = ref(null);

// Modal Konfirmasi Hapus Bahan Kimia (Custom Dark Mode)
const isDeleteChemConfirmOpen = ref(false);
const chemToDelete = ref(null);
const isDeletingChem = ref(false);

// Form Chemical State
const chemicalForm = reactive({
  name: '',
  code: '',
  category: 'Primer & Lem',
  raw_sds_id: null,
  ghs_symbols: ['flammable'],
  first_aid: {
    inhalation: 'Segera pindahkan korban ke area terbuka dengan udara bersih. Berikan bantuan pernapasan bila diperlukan.',
    skin: 'Lepas pakaian tercemar. Basuh kulit dengan sabun dan air mengalir selama minimal 15 menit.',
    eyes: 'Bilas mata segera dengan air bersih mengalir selama 15 menit. Hubungi dokter spesialis mata.',
    ingestion: 'Jangan memaksakan muntah. Segera bawa korban ke pos medis terdekat dengan membawa kemasan atau dokumen ini.'
  },
  ppe_required: ['respirator_organic_vapor', 'chemical_res_gloves', 'safety_goggles'],
  pdfFile: null
});

// Form Production Line State
const lineForm = reactive({
  name: '',
  slug: '',
  location: '',
  selectedChemicalIds: []
});

const generateSlug = () => {
  lineForm.slug = lineForm.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');
};

const handlePdfFileSelect = (event) => {
  const file = event.target.files?.[0];
  if (file) {
    chemicalForm.pdfFile = file;
  }
};

const loadData = async () => {
  loading.value = true;
  errorMessage.value = null;
  try {
    const [chemRes, lineRes, rawRes] = await Promise.all([
      msdsService.getAllChemicals(),
      msdsService.getAllLines(),
      msdsService.getAllRawSds()
    ]);

    if (chemRes.data) chemicals.value = chemRes.data;
    if (lineRes.data) productionLines.value = lineRes.data;
    if (rawRes.data) rawSdsList.value = rawRes.data;
  } catch (err) {
    console.error('Error loading data:', err);
    errorMessage.value = 'Gagal memuat data master.';
  } finally {
    loading.value = false;
  }
};

const editChemical = (chem) => {
  editingChemicalId.value = chem.id;
  chemicalForm.name = chem.name;
  chemicalForm.code = chem.code;
  chemicalForm.category = chem.category || '';
  chemicalForm.raw_sds_id = chem.raw_sds_id || (chem.raw_sds ? chem.raw_sds.id : null) || null;
  chemicalForm.ghs_symbols = [...(chem.ghs_symbols || [])];
  chemicalForm.ppe_required = [...(chem.ppe_required || [])];
  chemicalForm.first_aid = {
    inhalation: chem.first_aid?.inhalation || '',
    skin: chem.first_aid?.skin || '',
    eyes: chem.first_aid?.eyes || '',
    ingestion: chem.first_aid?.ingestion || ''
  };
  chemicalForm.pdfFile = null;
  isChemFormModalOpen.value = true;
};

const cancelEditChemical = () => {
  editingChemicalId.value = null;
  chemicalForm.name = '';
  chemicalForm.code = '';
  chemicalForm.category = 'Primer & Lem';
  chemicalForm.raw_sds_id = null;
  chemicalForm.ghs_symbols = ['flammable'];
  chemicalForm.ppe_required = ['respirator_organic_vapor', 'chemical_res_gloves', 'safety_goggles'];
  chemicalForm.first_aid = {
    inhalation: 'Segera pindahkan korban ke area terbuka dengan udara bersih. Berikan bantuan pernapasan bila diperlukan.',
    skin: 'Lepas pakaian tercemar. Basuh kulit dengan sabun dan air mengalir selama minimal 15 menit.',
    eyes: 'Bilas mata segera dengan air bersih mengalir selama 15 menit. Hubungi dokter spesialis mata.',
    ingestion: 'Jangan memaksakan muntah. Segera bawa korban ke pos medis terdekat dengan membawa kemasan atau dokumen ini.'
  };
  chemicalForm.pdfFile = null;
  isChemFormModalOpen.value = false;
};

const promptDeleteChemical = (chem) => {
  chemToDelete.value = chem;
  isDeleteChemConfirmOpen.value = true;
};

const confirmDeleteChemical = async () => {
  if (!chemToDelete.value) return;

  isDeletingChem.value = true;
  errorMessage.value = null;
  statusMessage.value = null;

  try {
    const { error } = await msdsService.deleteChemical(chemToDelete.value.id);
    if (error) throw error;

    statusMessage.value = `Bahan kimia "${chemToDelete.value.name}" berhasil dihapus dari master katalog.`;
    if (editingChemicalId.value === chemToDelete.value.id) {
      cancelEditChemical();
    }
    isDeleteChemConfirmOpen.value = false;
    chemToDelete.value = null;
    await loadData();
  } catch (err) {
    console.error('Error deleting chemical:', err);
    errorMessage.value = err.message || 'Gagal menghapus bahan kimia.';
  } finally {
    isDeletingChem.value = false;
  }
};

const submitChemical = async () => {
  if (!chemicalForm.name || !chemicalForm.code) {
    alert('Nama bahan kimia dan kode wajib diisi.');
    return;
  }

  isSubmittingChemical.value = true;
  statusMessage.value = null;
  errorMessage.value = null;

  try {
    if (editingChemicalId.value) {
      // Mode Edit
      const { data, error } = await msdsService.updateChemical(editingChemicalId.value, {
        name: chemicalForm.name,
        code: chemicalForm.code.toUpperCase(),
        category: chemicalForm.category,
        raw_sds_id: chemicalForm.raw_sds_id || null,
        ghs_symbols: chemicalForm.ghs_symbols,
        first_aid: chemicalForm.first_aid,
        ppe_required: chemicalForm.ppe_required,
      }, chemicalForm.pdfFile);

      if (error) throw error;

      statusMessage.value = `Bahan Kimia "${data.name}" berhasil diperbarui.`;
      cancelEditChemical();
    } else {
      // Mode Tambah Baru
      const { data, error } = await msdsService.createChemical({
        name: chemicalForm.name,
        code: chemicalForm.code.toUpperCase(),
        category: chemicalForm.category,
        raw_sds_id: chemicalForm.raw_sds_id || null,
        ghs_symbols: chemicalForm.ghs_symbols,
        first_aid: chemicalForm.first_aid,
        ppe_required: chemicalForm.ppe_required,
      }, chemicalForm.pdfFile);

      if (error) throw error;

      statusMessage.value = `Bahan Kimia "${data.name}" berhasil disimpan.`;
      cancelEditChemical();
    }

    await loadData();
    loadNotifications();
  } catch (err) {
    console.error('Error submitting chemical:', err);
    errorMessage.value = err.message || 'Gagal menyimpan bahan kimia.';
  } finally {
    isSubmittingChemical.value = false;
  }
};

// Handlers Dokumen SDS Mentah (Raw)
const handleRawPdfFileSelect = (event) => {
  const file = event.target.files?.[0];
  if (file) {
    rawSdsForm.pdfFile = file;
  }
};

const editRawSds = (raw) => {
  editingRawSdsId.value = raw.id;
  rawSdsForm.title = raw.title;
  rawSdsForm.description = raw.description || '';
  rawSdsForm.pdfFile = null;
  isRawSdsFormModalOpen.value = true;
};

const cancelEditRawSds = () => {
  editingRawSdsId.value = null;
  rawSdsForm.title = '';
  rawSdsForm.description = '';
  rawSdsForm.pdfFile = null;
  isRawSdsFormModalOpen.value = false;
};

const promptDeleteRawSds = (raw) => {
  rawSdsToDelete.value = raw;
  isDeleteRawSdsConfirmOpen.value = true;
};

const confirmDeleteRawSds = async () => {
  if (!rawSdsToDelete.value) return;

  isDeletingRawSds.value = true;
  errorMessage.value = null;
  statusMessage.value = null;

  try {
    const { error } = await msdsService.deleteRawSds(rawSdsToDelete.value.id);
    if (error) throw error;

    statusMessage.value = `Dokumen SDS Mentah "${rawSdsToDelete.value.title}" berhasil dihapus.`;
    if (editingRawSdsId.value === rawSdsToDelete.value.id) {
      cancelEditRawSds();
    }
    isDeleteRawSdsConfirmOpen.value = false;
    rawSdsToDelete.value = null;
    await loadData();
  } catch (err) {
    console.error('Error deleting raw sds:', err);
    errorMessage.value = err.message || 'Gagal menghapus dokumen SDS Mentah.';
  } finally {
    isDeletingRawSds.value = false;
  }
};

const submitRawSds = async () => {
  if (!rawSdsForm.title) {
    alert('Judul dokumen SDS Mentah wajib diisi.');
    return;
  }

  isSubmittingRawSds.value = true;
  statusMessage.value = null;
  errorMessage.value = null;

  try {
    if (editingRawSdsId.value) {
      const { data, error } = await msdsService.updateRawSds(editingRawSdsId.value, {
        title: rawSdsForm.title,
        description: rawSdsForm.description
      }, rawSdsForm.pdfFile);

      if (error) throw error;
      statusMessage.value = `Dokumen SDS Mentah "${data.title}" berhasil diperbarui.`;
      cancelEditRawSds();
    } else {
      const { data, error } = await msdsService.createRawSds({
        title: rawSdsForm.title,
        description: rawSdsForm.description
      }, rawSdsForm.pdfFile);

      if (error) throw error;
      statusMessage.value = `Dokumen SDS Mentah "${data.title}" berhasil disimpan.`;
      cancelEditRawSds();
    }

    await loadData();
    loadNotifications();
  } catch (err) {
    console.error('Error submitting raw sds:', err);
    errorMessage.value = err.message || 'Gagal memproses dokumen SDS Mentah.';
  } finally {
    isSubmittingRawSds.value = false;
  }
};

const filteredRawSdsList = computed(() => {
  if (!rawSearchQuery.value) return rawSdsList.value;
  const q = rawSearchQuery.value.toLowerCase().trim();
  return rawSdsList.value.filter(r => 
    r.title?.toLowerCase().includes(q) || 
    r.description?.toLowerCase().includes(q)
  );
});

const getLinkedChemicalsCount = (rawId) => {
  return chemicals.value.filter(c => c.raw_sds_id === rawId).length;
};

const getLinkedChemicalsNames = (rawId) => {
  return chemicals.value
    .filter(c => c.raw_sds_id === rawId)
    .map(c => c.name)
    .join(', ');
};

const getRawSdsTitle = (rawId) => {
  const found = rawSdsList.value.find(r => r.id === rawId);
  return found ? found.title : '';
};

const getRawSdsPdf = (chem) => {
  if (chem.raw_sds && chem.raw_sds.pdf_url) return chem.raw_sds.pdf_url;
  const found = rawSdsList.value.find(r => r.id === chem.raw_sds_id);
  return found ? found.pdf_url : '/sample-msds.pdf';
};

const editLine = (line) => {
  editingLineId.value = line.id;
  lineForm.name = line.name;
  lineForm.slug = line.slug;
  lineForm.location = line.location || '';
  lineForm.selectedChemicalIds = [...(line.chemical_ids || [])];
  isLineFormModalOpen.value = true;
};

const cancelEditLine = () => {
  editingLineId.value = null;
  lineForm.name = '';
  lineForm.slug = '';
  lineForm.location = '';
  lineForm.selectedChemicalIds = [];
  isLineFormModalOpen.value = false;
};

const promptDeleteLine = (line) => {
  lineToDelete.value = line;
  isDeleteConfirmOpen.value = true;
};

const confirmDeleteLine = async () => {
  if (!lineToDelete.value) return;

  isDeletingLine.value = true;
  errorMessage.value = null;
  statusMessage.value = null;

  try {
    const { error } = await msdsService.deleteProductionLine(lineToDelete.value.id);
    if (error) throw error;

    statusMessage.value = `Bagian produksi "${lineToDelete.value.name}" berhasil dihapus.`;
    if (editingLineId.value === lineToDelete.value.id) {
      cancelEditLine();
    }
    isDeleteConfirmOpen.value = false;
    lineToDelete.value = null;
    await loadData();
  } catch (err) {
    console.error('Error deleting line:', err);
    errorMessage.value = err.message || 'Gagal menghapus bagian produksi.';
  } finally {
    isDeletingLine.value = false;
  }
};

const submitProductionLine = async () => {
  if (!lineForm.name || !lineForm.slug) {
    alert('Nama bagian dan slug wajib diisi.');
    return;
  }

  isSubmittingLine.value = true;
  statusMessage.value = null;
  errorMessage.value = null;

  try {
    if (editingLineId.value) {
      // Mode Edit
      const { data, error } = await msdsService.updateProductionLine(editingLineId.value, {
        name: lineForm.name,
        slug: lineForm.slug,
        location: lineForm.location || 'Area Produksi'
      }, lineForm.selectedChemicalIds);

      if (error) throw error;
      statusMessage.value = `Bagian produksi "${data.name}" berhasil diperbarui.`;
      cancelEditLine();
    } else {
      // Mode Tambah Baru
      const { data, error } = await msdsService.createProductionLine({
        name: lineForm.name,
        slug: lineForm.slug,
        location: lineForm.location || 'Area Produksi'
      }, lineForm.selectedChemicalIds);

      if (error) throw error;
      statusMessage.value = `Bagian produksi "${data.name}" berhasil dibuat dengan ${lineForm.selectedChemicalIds.length} bahan terkait.`;
      cancelEditLine();
    }

    await loadData();
    loadNotifications();
  } catch (err) {
    console.error('Error submitting line:', err);
    errorMessage.value = err.message || 'Gagal memproses bagian produksi.';
  } finally {
    isSubmittingLine.value = false;
  }
};

const openPrintModal = (line) => {
  selectedLineForLabel.value = line;
  isLabelModalOpen.value = true;
};

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
    <!-- Header Admin (GitHub Settings Style) -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-[#262626]">
      <div>
        <h1 class="text-xl font-bold text-[#FFFFFF] tracking-tight">
          Administrator
        </h1>
        <p class="text-xs text-[#E5E5E5] mt-1">
          Pengelolaan master data bahan kimia, bagian produksi, dan pencetakan stiker label QR.
        </p>
      </div>

      <button 
        @click="loadData"
        class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#111111] hover:bg-[#222222] text-[#E5E5E5] hover:text-[#FFFFFF] text-xs font-medium border border-[#262626] transition-colors self-start sm:self-auto"
      >
        <RefreshCw class="w-3.5 h-3.5" :class="{ 'animate-spin': loading }" />
        <span>Segarkan Data</span>
      </button>
    </div>

    <!-- Feedback Message Banner (Flat, No Glow) -->
    <div 
      v-if="statusMessage" 
      class="bg-[#111111] border border-emerald-600 text-emerald-400 text-xs p-3 rounded-md flex items-center justify-between"
    >
      <div class="flex items-center gap-2">
        <CheckCircle2 class="w-4 h-4 flex-shrink-0" />
        <span>{{ statusMessage }}</span>
      </div>
      <button @click="statusMessage = null" class="text-emerald-400 hover:text-white text-xs underline font-mono">
        Tutup
      </button>
    </div>

    <div 
      v-if="errorMessage" 
      class="bg-[#111111] border border-[#E9543B] text-[#FFFFFF] text-xs p-3 rounded-md flex items-center justify-between"
    >
      <div class="flex items-center gap-2">
        <AlertCircle class="w-4 h-4 text-[#E9543B] flex-shrink-0" />
        <span>{{ errorMessage }}</span>
      </div>
      <button @click="errorMessage = null" class="text-[#888888] hover:text-white text-xs underline font-mono">
        Tutup
      </button>
    </div>

    <!-- PILIHAN MENU UTAMA ADMIN (Grid Ringkas & Scalable) -->
    <div v-if="!activeTab" class="space-y-4">
      <!-- Section Header Ringkas -->
      <div class="flex items-center justify-between pb-2.5 border-b border-[#262626]">
        <div>
          <h2 class="text-xs font-semibold uppercase tracking-wider text-[#888888]">
            Menu Administrasi
          </h2>
          <p class="text-[11px] text-[#666666] mt-0.5">
            Pilih modul untuk mengelola data operasional sistem.
          </p>
        </div>
        <div class="flex items-center gap-2">
          <span class="text-[11px] font-mono text-[#888888] px-2 py-0.5 rounded bg-[#111111] border border-[#262626]">
            {{ adminModules.length }} Modul Aktif
          </span>
        </div>
      </div>

      <!-- Grid Modul Ringkas (Scalable untuk banyak menu kedepannya) -->
      <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        <button
          v-for="mod in adminModules"
          :key="mod.id"
          type="button"
          @click="selectTab(mod.id)"
          class="group relative text-left bg-[#111111] border border-[#262626] hover:border-[#E9543B] rounded-lg p-3.5 flex flex-col justify-between transition-all duration-150 hover:bg-[#161616] cursor-pointer"
        >
          <!-- Baris Atas: Icon & Badge Counter -->
          <div class="flex items-center justify-between mb-3">
            <div class="w-8 h-8 rounded-md bg-[#1A1A1A] border border-[#262626] group-hover:border-[#E9543B]/40 flex items-center justify-center text-[#E9543B] transition-colors">
              <component :is="mod.icon" class="w-4 h-4" />
            </div>
            <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-[#1A1A1A] border border-[#262626] text-[#A3A3A3]">
              {{ mod.badge }}
            </span>
          </div>

          <!-- Baris Bawah: Judul & Deskripsi Ringkas -->
          <div>
            <h3 class="text-xs font-bold text-white group-hover:text-[#E9543B] transition-colors flex items-center justify-between">
              <span>{{ mod.title }}</span>
              <ChevronRight class="w-3.5 h-3.5 text-[#666666] group-hover:text-[#E9543B] group-hover:translate-x-0.5 transition-all flex-shrink-0 ml-1" />
            </h3>
            <p class="text-[11px] text-[#888888] mt-1 leading-snug line-clamp-1">
              {{ mod.description }}
            </p>
          </div>
        </button>
      </div>
    </div>

    <!-- KONTEN MODUL TERPILIH (Lini Produksi atau Katalog Bahan Kimia) -->
    <div v-else class="space-y-6">
      <!-- Sub Navigation Bar (Kembali ke Pilihan Menu & Quick Switch) -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#262626]">
        <button
          @click="selectTab(null)"
          class="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-[#111111] hover:bg-[#1a1a1a] text-[#E5E5E5] hover:text-[#FFFFFF] text-xs font-medium border border-[#262626] hover:border-[#404040] transition-colors self-start"
        >
          <ArrowLeft class="w-3.5 h-3.5 text-[#E9543B]" />
          <span>Kembali ke Pilihan Menu</span>
        </button>

        <!-- Quick Switch Tab Pills -->
        <div class="flex items-center gap-2 flex-wrap">
          <button
            @click="selectTab('lines')"
            class="px-3 py-1.5 text-xs font-medium rounded-md border flex items-center gap-1.5 transition-colors"
            :class="activeTab === 'lines' 
              ? 'bg-[#E9543B] border-[#E9543B] text-white font-semibold' 
              : 'bg-[#111111] border-[#262626] text-[#888888] hover:text-[#E5E5E5] hover:bg-[#1a1a1a]'"
          >
            <Layers class="w-3.5 h-3.5" />
            <span>Bagian Produksi ({{ productionLines.length }})</span>
          </button>

          <button
            @click="selectTab('chemicals')"
            class="px-3 py-1.5 text-xs font-medium rounded-md border flex items-center gap-1.5 transition-colors"
            :class="activeTab === 'chemicals' 
              ? 'bg-[#E9543B] border-[#E9543B] text-white font-semibold' 
              : 'bg-[#111111] border-[#262626] text-[#888888] hover:text-[#E5E5E5] hover:bg-[#1a1a1a]'"
          >
            <Database class="w-3.5 h-3.5" />
            <span>Katalog Bahan ({{ chemicals.length }})</span>
          </button>

          <button
            @click="selectTab('raw-sds')"
            class="px-3 py-1.5 text-xs font-medium rounded-md border flex items-center gap-1.5 transition-colors"
            :class="activeTab === 'raw-sds' 
              ? 'bg-[#E9543B] border-[#E9543B] text-white font-semibold' 
              : 'bg-[#111111] border-[#262626] text-[#888888] hover:text-[#E5E5E5] hover:bg-[#1a1a1a]'"
          >
            <FileUp class="w-3.5 h-3.5" />
            <span>SDS Mentah / Vendor ({{ rawSdsList.length }})</span>
          </button>
        </div>
      </div>

      <!-- TAB 1: LINI PRODUKSI & CETAK LABEL -->
      <div v-if="activeTab === 'lines'" class="space-y-4">
        <!-- Header Daftar & Tombol Tambah -->
        <div class="flex items-center justify-between">
          <h2 class="text-sm font-bold text-[#FFFFFF] flex items-center gap-1.5">
            <Printer class="w-4 h-4 text-[#888888]" />
            <span>Daftar Bagian &amp; Cetak Lembar QR (Kertas A4)</span>
          </h2>
          <div class="flex items-center gap-2">
            <span class="text-xs text-[#888888] font-mono">
              {{ productionLines.length }} Bagian
            </span>
            <button 
              type="button"
              @click="cancelEditLine(); isLineFormModalOpen = true"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#E9543B] hover:bg-[#D8432A] text-white text-xs font-semibold transition-colors"
            >
              <PlusCircle class="w-3.5 h-3.5" />
              <span>Tambah Bagian</span>
            </button>
          </div>
        </div>

        <!-- Daftar Lini (Grid Responsif Ringkas) -->
        <div v-if="productionLines.length > 0" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          <div 
            v-for="line in productionLines" 
            :key="line.id"
            class="bg-[#111111] border border-[#262626] hover:border-[#383838] rounded-lg p-3.5 flex flex-col justify-between transition-colors space-y-3"
          >
            <div class="space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="text-[10px] font-mono text-[#888888] bg-[#1A1A1A] border border-[#262626] px-1.5 py-0.5 rounded">
                  /line/{{ line.slug }}
                </span>
                <span class="text-[10px] font-mono text-[#E5E5E5] px-1.5 py-0.5 rounded bg-[#181818] border border-[#262626]">
                  {{ (line.chemical_ids || []).length }} zat aktif
                </span>
              </div>
              <h3 class="text-sm font-bold text-white leading-snug">{{ line.name }}</h3>
              <p class="text-xs text-[#888888] flex items-center gap-1.5 truncate">
                <MapPin class="w-3.5 h-3.5 text-[#666666] flex-shrink-0" />
                <span class="truncate">{{ line.location || 'Area Produksi' }}</span>
              </p>
            </div>

            <div class="pt-2.5 border-t border-[#1C1C1C] flex items-center justify-between gap-1.5 flex-wrap">
              <router-link 
                :to="`/line/${line.slug}`"
                class="px-2.5 py-1 rounded bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] hover:text-[#FFFFFF] text-xs font-medium border border-[#262626] transition-colors"
              >
                Detail
              </router-link>
              <div class="flex items-center gap-1">
                <button 
                  @click="editLine(line)"
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] hover:text-[#FFFFFF] text-xs font-medium border border-[#262626] transition-colors"
                >
                  <Pencil class="w-3 h-3 text-[#888888]" />
                  <span>Edit</span>
                </button>
                <button 
                  @click="promptDeleteLine(line)"
                  class="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#1A1A1A] hover:bg-red-950/80 text-neutral-400 hover:text-red-400 text-xs font-medium border border-[#262626] hover:border-red-900 transition-colors"
                  title="Hapus Bagian"
                >
                  <Trash2 class="w-3 h-3" />
                </button>
                <button 
                  @click="openPrintModal(line)"
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#1A1A1A] hover:bg-[#222222] text-[#FFFFFF] text-xs font-semibold border border-[#262626] transition-colors"
                  title="Cetak Dokumen QR Kertas A4"
                >
                  <Printer class="w-3 h-3 text-[#E9543B]" />
                  <span>Cetak (A4)</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div v-else class="bg-[#111111] border border-[#262626] rounded-md p-8 text-center space-y-2">
          <Layers class="w-8 h-8 mx-auto text-[#666666]" />
          <p class="text-xs font-semibold text-white">Belum ada bagian produksi yang terdaftar.</p>
          <p class="text-[11px] text-[#888888]">Klik tombol "Tambah Bagian" di atas untuk membuat bagian pertama.</p>
        </div>
      </div>

    <!-- TAB 2: MASTER BAHAN KIMIA -->
    <div v-if="activeTab === 'chemicals'" class="space-y-4">
      <!-- Header Daftar & Tombol Tambah -->
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-bold text-[#FFFFFF] flex items-center gap-1.5">
          <Database class="w-4 h-4 text-[#888888]" />
          <span>Katalog Bahan Kimia Terdaftar</span>
        </h2>
        <div class="flex items-center gap-2">
          <span class="text-xs text-[#888888] font-mono">{{ chemicals.length }} Bahan</span>
          <button 
            type="button"
            @click="cancelEditChemical(); isChemFormModalOpen = true"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#E9543B] hover:bg-[#D8432A] text-white text-xs font-semibold transition-colors"
          >
            <PlusCircle class="w-3.5 h-3.5" />
            <span>Tambah Bahan</span>
          </button>
        </div>
      </div>

      <!-- Daftar Bahan Kimia (Grid Responsif Ringkas) -->
      <div v-if="chemicals.length > 0" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        <div 
          v-for="chem in chemicals" 
          :key="chem.id"
          class="bg-[#111111] border border-[#262626] hover:border-[#383838] rounded-lg p-3.5 flex flex-col justify-between transition-colors space-y-3"
        >
          <div class="space-y-2">
            <!-- Header Baris Atas: Kode & Kategori -->
            <div class="flex items-center justify-between gap-1.5 flex-wrap">
              <span class="text-[10px] font-mono font-bold text-[#E9543B] bg-[#1A1A1A] border border-[#262626] px-1.5 py-0.5 rounded uppercase">
                {{ chem.code }}
              </span>
              <span class="text-[11px] text-[#888888] truncate max-w-[150px]">
                {{ chem.category || 'Bahan Kimia' }}
              </span>
            </div>

            <!-- Nama Bahan Kimia -->
            <h3 class="text-sm font-bold text-white leading-snug line-clamp-2" :title="chem.name">
              {{ chem.name }}
            </h3>

            <!-- Tautan SDS Raw Vendor (jika ada) -->
            <div v-if="chem.raw_sds_id || chem.raw_sds" class="pt-0.5">
              <span 
                class="text-[10px] font-mono text-[#E9543B] bg-[#E9543B]/10 border border-[#E9543B]/30 px-1.5 py-0.5 rounded inline-flex items-center gap-1 max-w-full"
                :title="`Tertaut ke SDS Raw: ${chem.raw_sds?.title || getRawSdsTitle(chem.raw_sds_id)}`"
              >
                <FileUp class="w-2.5 h-2.5 flex-shrink-0" />
                <span class="truncate">Raw: {{ chem.raw_sds?.title || getRawSdsTitle(chem.raw_sds_id) }}</span>
              </span>
            </div>

            <!-- Piktogram GHS & APD Badges -->
            <div class="space-y-1.5 pt-1">
              <div v-if="(chem.ghs_symbols || []).length > 0" class="flex flex-wrap gap-1">
                <GhsBadge 
                  v-for="sym in chem.ghs_symbols" 
                  :key="sym" 
                  :symbol-key="sym" 
                  size="small"
                />
              </div>
              <div v-if="(chem.ppe_required || []).length > 0" class="flex flex-wrap gap-1">
                <PpeBadge 
                  v-for="ppe in chem.ppe_required" 
                  :key="ppe" 
                  :ppe-key="ppe" 
                />
              </div>
            </div>
          </div>

          <!-- Tombol Aksi di Bawah Kartu -->
          <div class="pt-2.5 border-t border-[#1C1C1C] flex items-center justify-between gap-1.5 flex-wrap">
            <!-- Berkas PDF -->
            <div class="flex items-center gap-1">
              <a 
                v-if="chem.pdf_url" 
                :href="chem.pdf_url" 
                target="_blank"
                class="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] hover:text-white text-[11px] font-mono border border-[#262626] transition-colors"
                title="Buka Dokumen PDF Ready"
              >
                <FileText class="w-3 h-3 text-[#888888]" />
                <span>PDF Ready</span>
              </a>
              <button 
                v-if="getRawSdsPdf(chem)" 
                type="button"
                @click="openPdfPreview(getRawSdsPdf(chem), `Dokumen Raw Asal: ${chem.raw_sds?.title || getRawSdsTitle(chem.raw_sds_id)}`)"
                class="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#1A1A1A] hover:bg-[#222222] text-[#E9543B] hover:text-white text-[11px] font-mono border border-[#E9543B]/40 hover:border-[#E9543B] transition-colors"
                title="Buka Dokumen PDF Raw"
              >
                <FileUp class="w-3 h-3 text-[#E9543B]" />
                <span>PDF Raw</span>
              </button>
            </div>

            <!-- Edit & Hapus -->
            <div class="flex items-center gap-1">
              <button 
                @click="editChemical(chem)"
                class="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] hover:text-white text-[11px] font-mono border border-[#262626] transition-colors"
                title="Edit Bahan"
              >
                <Pencil class="w-3 h-3 text-[#888888]" />
                <span>Edit</span>
              </button>
              <button 
                @click="promptDeleteChemical(chem)"
                class="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#1A1A1A] hover:bg-red-950/60 text-neutral-400 hover:text-red-400 text-[11px] font-mono border border-[#262626] hover:border-red-900 transition-colors"
                title="Hapus Bahan"
              >
                <Trash2 class="w-3 h-3" />
                <span>Hapus</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div v-else class="bg-[#111111] border border-[#262626] rounded-md p-8 text-center space-y-2">
        <Database class="w-8 h-8 mx-auto text-[#666666]" />
        <p class="text-xs font-semibold text-white">Belum ada bahan kimia yang terdaftar.</p>
        <p class="text-[11px] text-[#888888]">Klik tombol "Tambah Bahan" di atas untuk menambahkan bahan pertama.</p>
      </div>
    </div>

      <!-- TAB 3: DOKUMEN SDS MENTAH (RAW VENDOR) -->
      <div v-if="activeTab === 'raw-sds'" class="space-y-4">
        <!-- Header Daftar & Tombol Tambah -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="text-sm font-bold text-[#FFFFFF] flex items-center gap-1.5">
              <FileUp class="w-4 h-4 text-[#888888]" />
              <span>Arsip Dokumen SDS Mentah (Vendor / Pemasok)</span>
            </h2>
            <p class="text-xs text-[#888888] mt-0.5">
              Dokumen asli dari supplier untuk referensi silang katalog SDS Ready perusahaan.
            </p>
          </div>
          <div class="flex items-center gap-2 self-start sm:self-auto">
            <span class="text-xs text-[#888888] font-mono">
              {{ filteredRawSdsList.length }} / {{ rawSdsList.length }} Dokumen
            </span>
            <button 
              type="button"
              @click="cancelEditRawSds(); isRawSdsFormModalOpen = true"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#E9543B] hover:bg-[#D8432A] text-white text-xs font-semibold transition-colors"
            >
              <PlusCircle class="w-3.5 h-3.5" />
              <span>Tambah SDS Mentah</span>
            </button>
          </div>
        </div>

        <!-- Bilah Pencarian Raw SDS -->
        <div class="relative">
          <Search class="w-3.5 h-3.5 text-[#888888] absolute left-3 top-1/2 -translate-y-1/2" />
          <input 
            v-model="rawSearchQuery"
            type="text"
            placeholder="Cari dokumen SDS mentah berdasarkan judul atau deskripsi..."
            class="w-full bg-[#111111] border border-[#262626] rounded-md pl-9 pr-3 py-1.5 text-xs text-white placeholder-[#888888] focus:outline-none focus:border-[#E9543B] transition-colors"
          />
          <button 
            v-if="rawSearchQuery" 
            @click="rawSearchQuery = ''"
            class="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#888888] hover:text-white font-mono"
          >
            ✕
          </button>
        </div>

        <!-- List Cards (Grid Responsif Ringkas) -->
        <div v-if="filteredRawSdsList.length > 0" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          <div 
            v-for="raw in filteredRawSdsList" 
            :key="raw.id"
            class="bg-[#111111] border border-[#262626] hover:border-[#383838] rounded-lg p-3.5 flex flex-col justify-between transition-colors space-y-3"
          >
            <div class="space-y-2">
              <div class="flex items-center gap-2 flex-wrap justify-between">
                <span class="text-[10px] font-mono text-[#E9543B] bg-[#E9543B]/10 border border-[#E9543B]/30 px-1.5 py-0.5 rounded">
                  Raw Vendor
                </span>
                <span v-if="raw.pdf_url" class="text-[10px] font-mono text-emerald-400 bg-emerald-950/30 border border-emerald-900/40 px-1.5 py-0.5 rounded inline-flex items-center gap-1">
                  <CheckCircle2 class="w-2.5 h-2.5" />
                  <span>PDF Tersimpan</span>
                </span>
              </div>

              <h3 class="text-sm font-bold text-white leading-snug line-clamp-2" :title="raw.title">
                {{ raw.title }}
              </h3>

              <p v-if="raw.description" class="text-xs text-[#CCCCCC] leading-relaxed line-clamp-2" :title="raw.description">
                {{ raw.description }}
              </p>
              <p v-else class="text-xs text-[#666666] italic">
                Tidak ada catatan tambahan untuk dokumen ini.
              </p>

              <!-- Bahan Terkait Tag -->
              <div class="pt-1 text-[11px] text-[#888888] font-mono flex items-center justify-between gap-1">
                <span>Bahan Terkait:</span>
                <span v-if="getLinkedChemicalsCount(raw.id) > 0" class="text-white font-medium truncate max-w-[160px]">
                  {{ getLinkedChemicalsCount(raw.id) }} zat
                </span>
                <span v-else class="text-[#666666] italic">Belum ditautkan</span>
              </div>
            </div>

            <!-- Tombol Aksi Footer -->
            <div class="pt-2.5 border-t border-[#1C1C1C] flex items-center justify-between gap-1.5 flex-wrap">
              <button 
                v-if="raw.pdf_url"
                type="button"
                @click="openPdfPreview(raw.pdf_url, raw.title)"
                class="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#1A1A1A] hover:bg-[#222222] text-[#E9543B] hover:text-white text-xs font-mono border border-[#E9543B]/40 hover:border-[#E9543B] transition-colors"
                title="Buka Dokumen PDF Raw"
              >
                <FileUp class="w-3 h-3 text-[#E9543B]" />
                <span>Lihat PDF</span>
              </button>
              <span v-else class="text-[10px] text-[#666666] italic">Tanpa PDF</span>

              <div class="flex items-center gap-1">
                <button 
                  type="button"
                  @click="editRawSds(raw)"
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] hover:text-white text-xs font-mono border border-[#262626] transition-colors"
                  title="Ubah dokumen SDS mentah ini"
                >
                  <Pencil class="w-3 h-3 text-[#888888]" />
                  <span>Edit</span>
                </button>

                <button 
                  type="button"
                  @click="promptDeleteRawSds(raw)"
                  class="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#1A1A1A] hover:bg-red-950/60 text-neutral-400 hover:text-red-400 text-xs font-mono border border-[#262626] hover:border-red-900 transition-colors"
                  title="Hapus dokumen SDS mentah ini"
                >
                  <Trash2 class="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Empty State -->
        <div v-else class="bg-[#111111] border border-[#262626] rounded-md p-8 text-center space-y-2">
          <FileUp class="w-8 h-8 mx-auto text-[#666666]" />
          <p class="text-xs font-semibold text-white">Tidak ada dokumen SDS mentah yang cocok.</p>
          <p class="text-[11px] text-[#888888]">
            {{ rawSearchQuery ? 'Coba gunakan kata kunci pencarian yang berbeda.' : 'Klik tombol "Tambah SDS Mentah" di atas untuk mengunggah dokumen SDS mentah pertama dari vendor.' }}
          </p>
        </div>
      </div>
    </div>

    <!-- MODAL FORM BAGIAN PRODUKSI (Hanya Ditutup via Tombol X atau Tutup) -->
    <FormModal 
      :is-open="isLineFormModalOpen"
      :title="editingLineId ? 'Edit Bagian Produksi' : 'Tambah Bagian Produksi'"
      subtitle="Kelola bagian kerja produksi dan petakan bahan kimia yang aktif digunakan"
      :icon="Layers"
      max-width="max-w-lg"
      @close="cancelEditLine"
    >
      <form @submit.prevent="submitProductionLine" class="space-y-4 text-xs">
        <div>
          <label class="block font-medium text-[#E5E5E5] mb-1">
            Nama Bagian <span class="text-[#E9543B]">*</span>
          </label>
          <input 
            v-model="lineForm.name" 
            @input="generateSlug"
            type="text" 
            required 
            placeholder="misal: Assembling Line 2"
            class="w-full bg-[#000000] border border-[#262626] rounded-md px-3 py-2 text-xs text-white placeholder-[#888888] focus:outline-none focus:border-[#E9543B] transition-colors"
          />
        </div>

        <div>
          <label class="block font-medium text-[#E5E5E5] mb-1">
            URL Slug <span class="text-[#E9543B]">*</span>
          </label>
          <div class="flex items-center bg-[#000000] border border-[#262626] rounded-md px-2.5 py-1.5 text-xs font-mono text-[#888888]">
            <span>/line/</span>
            <input 
              v-model="lineForm.slug" 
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
            v-model="lineForm.location" 
            type="text" 
            placeholder="misal: Gedung A - Lantai 2"
            class="w-full bg-[#000000] border border-[#262626] rounded-md px-3 py-2 text-xs text-white placeholder-[#888888] focus:outline-none focus:border-[#E9543B] transition-colors"
          />
        </div>

        <!-- Pemetaan Checklist Bahan Kimia -->
        <div>
          <div class="flex items-center justify-between mb-1">
            <label class="block font-medium text-[#E5E5E5]">
              Petakan Bahan Kimia Aktif
            </label>
            <span class="text-[10px] font-mono text-[#888888]">
              {{ lineForm.selectedChemicalIds.length }} Terpilih
            </span>
          </div>
          <div class="max-h-48 overflow-y-auto space-y-1.5 p-2.5 bg-[#000000] rounded-md border border-[#262626]">
            <label 
              v-for="chem in chemicals" 
              :key="chem.id"
              class="flex items-center gap-2 p-1.5 rounded hover:bg-[#111111] cursor-pointer select-none text-xs"
            >
              <input 
                type="checkbox" 
                :value="chem.id" 
                v-model="lineForm.selectedChemicalIds"
                class="rounded border-[#262626] text-[#E9543B] focus:ring-[#E9543B] bg-[#000000]"
              />
              <div class="flex-1 truncate">
                <span class="font-medium text-white">{{ chem.name }}</span>
                <span class="text-[10px] text-[#888888] font-mono ml-1.5">({{ chem.code }})</span>
              </div>
            </label>
            <div v-if="chemicals.length === 0" class="text-xs text-[#888888] text-center py-2">
              Belum ada master bahan kimia.
            </div>
          </div>
        </div>

        <div class="flex items-center gap-2 pt-3 border-t border-[#262626]">
          <button
            type="submit"
            :disabled="isSubmittingLine"
            class="flex-1 py-2 bg-[#E9543B] hover:bg-[#D8432A] text-white font-semibold text-xs rounded-md transition-colors disabled:opacity-50"
          >
            <span v-if="isSubmittingLine">Menyimpan...</span>
            <span v-else>{{ editingLineId ? 'Simpan Perubahan Bagian' : 'Simpan Bagian Produksi' }}</span>
          </button>
          <button
            type="button"
            @click="cancelEditLine"
            class="px-4 py-2 bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] hover:text-white text-xs font-medium rounded-md border border-[#262626] transition-colors"
          >
            Tutup
          </button>
        </div>
      </form>
    </FormModal>

    <!-- MODAL FORM BAHAN KIMIA (SDS READY - Hanya Ditutup via Tombol X atau Tutup) -->
    <FormModal 
      :is-open="isChemFormModalOpen"
      :title="editingChemicalId ? 'Edit Bahan Kimia' : 'Input Bahan Kimia (SDS Ready)'"
      subtitle="Format resmi perusahaan, piktogram GHS, prosedur P3K, dan tautan dokumen SDS Mentah"
      :icon="Database"
      max-width="max-w-2xl"
      @close="cancelEditChemical"
    >
      <form @submit.prevent="submitChemical" class="space-y-4 text-xs">
        <div>
          <label class="block font-medium text-[#E5E5E5] mb-1">
            Nama Bahan Kimia <span class="text-[#E9543B]">*</span>
          </label>
          <input 
            v-model="chemicalForm.name" 
            type="text" 
            required 
            placeholder="misal: PU Primer 800"
            class="w-full bg-[#000000] border border-[#262626] rounded-md px-3 py-2 text-xs text-white placeholder-[#888888] focus:outline-none focus:border-[#E9543B] transition-colors"
          />
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block font-medium text-[#E5E5E5] mb-1">
              Kode Material <span class="text-[#E9543B]">*</span>
            </label>
            <input 
              v-model="chemicalForm.code" 
              type="text" 
              required 
              placeholder="CHM-PU800"
              class="w-full bg-[#000000] border border-[#262626] rounded-md px-3 py-2 text-xs font-mono uppercase text-white placeholder-[#888888] focus:outline-none focus:border-[#E9543B] transition-colors"
            />
          </div>
          <div>
            <label class="block font-medium text-[#E5E5E5] mb-1">
              Kategori
            </label>
            <input 
              v-model="chemicalForm.category" 
              type="text" 
              placeholder="Primer / Lem"
              class="w-full bg-[#000000] border border-[#262626] rounded-md px-3 py-2 text-xs text-white placeholder-[#888888] focus:outline-none focus:border-[#E9543B] transition-colors"
            />
          </div>
        </div>

        <!-- Tautan Dokumen SDS Mentah (Vendor Asal) -->
        <div>
          <div class="flex items-center justify-between mb-1">
            <label class="block font-medium text-[#E5E5E5]">
              Tautan SDS Mentah (Raw Vendor)
            </label>
            <button
              type="button"
              @click="isChemFormModalOpen = false; selectTab('raw-sds'); isRawSdsFormModalOpen = true;"
              class="text-[11px] text-[#E9543B] hover:underline font-mono"
            >
              + Upload SDS Raw Baru
            </button>
          </div>
          <select 
            v-model="chemicalForm.raw_sds_id"
            class="w-full bg-[#000000] border border-[#262626] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#E9543B] transition-colors"
          >
            <option :value="null">-- Tidak Ada Tautan Dokumen Mentah --</option>
            <option v-for="raw in rawSdsList" :key="raw.id" :value="raw.id">
              {{ raw.title }} {{ raw.pdf_url ? '(PDF Ada)' : '' }}
            </option>
          </select>
          <p class="text-[10px] text-[#888888] mt-1">
            Tautkan file SDS asli dari pemasok agar pengguna dapat memeriksa berkas format asal vendor.
          </p>
        </div>

        <!-- Upload Dokumen PDF Ready -->
        <div>
          <label class="block font-medium text-[#E5E5E5] mb-1">
            Berkas PDF Lembar Keselamatan Resmi (SDS Ready)
          </label>
          <div class="border border-dashed border-[#262626] hover:border-[#404040] rounded-md p-3 text-center transition-colors bg-[#000000]">
            <input 
              type="file" 
              accept="application/pdf" 
              id="pdf-upload"
              class="hidden" 
              @change="handlePdfFileSelect" 
            />
            <label for="pdf-upload" class="cursor-pointer block">
              <FileUp class="w-5 h-5 mx-auto text-[#888888] mb-1" />
              <span class="block text-xs font-medium text-white truncate max-w-full">
                {{ chemicalForm.pdfFile ? chemicalForm.pdfFile.name : (editingChemicalId ? 'Ganti Berkas PDF Ready (Opsional)' : 'Pilih Berkas PDF Ready') }}
              </span>
            </label>
          </div>
          <span v-if="editingChemicalId" class="text-[10px] text-[#888888] block mt-1">
            Kosongkan jika tidak ingin mengganti dokumen PDF saat ini.
          </span>
        </div>

        <!-- GHS Hazards Selection -->
        <div>
          <label class="block font-medium text-[#E5E5E5] mb-1">
            Piktogram Bahaya GHS
          </label>
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5 p-2 bg-[#000000] rounded-md border border-[#262626]">
            <label 
              v-for="(val, key) in GHS_DATA" 
              :key="key"
              class="flex items-center gap-1.5 p-1 rounded hover:bg-[#111111] cursor-pointer text-[11px]"
            >
              <input 
                type="checkbox" 
                :value="key" 
                v-model="chemicalForm.ghs_symbols"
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
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5 p-2 bg-[#000000] rounded-md border border-[#262626] max-h-36 overflow-y-auto">
            <label 
              v-for="(val, key) in PPE_DATA" 
              :key="key"
              class="flex items-center gap-1.5 p-1 rounded hover:bg-[#111111] cursor-pointer text-[11px]"
            >
              <input 
                type="checkbox" 
                :value="key" 
                v-model="chemicalForm.ppe_required"
                class="rounded border-[#262626] text-[#E9543B] focus:ring-[#E9543B] bg-[#000000]"
              />
              <span class="text-[#E5E5E5] truncate">{{ val.name }}</span>
            </label>
          </div>
        </div>

        <!-- First Aid Details -->
        <div class="space-y-2 pt-2 border-t border-[#262626]">
          <label class="block font-medium text-[#E5E5E5]">
            Petunjuk Tanggap Darurat P3K
          </label>
          <div>
            <span class="text-[10px] text-[#888888] font-mono mb-0.5 block">1. Tindakan Inhalasi (Pernapasan):</span>
            <textarea 
              v-model="chemicalForm.first_aid.inhalation"
              rows="2" 
              placeholder="Inhalasi..."
              class="w-full bg-[#000000] border border-[#262626] rounded-md p-2 text-xs text-white focus:outline-none focus:border-[#E9543B]"
            ></textarea>
          </div>
          <div>
            <span class="text-[10px] text-[#888888] font-mono mb-0.5 block">2. Kontak Kulit:</span>
            <textarea 
              v-model="chemicalForm.first_aid.skin"
              rows="2" 
              placeholder="Kontak Kulit..."
              class="w-full bg-[#000000] border border-[#262626] rounded-md p-2 text-xs text-white focus:outline-none focus:border-[#E9543B]"
            ></textarea>
          </div>
          <div>
            <span class="text-[10px] text-[#888888] font-mono mb-0.5 block">3. Kontak Mata:</span>
            <textarea 
              v-model="chemicalForm.first_aid.eyes"
              rows="2" 
              placeholder="Kontak Mata..."
              class="w-full bg-[#000000] border border-[#262626] rounded-md p-2 text-xs text-white focus:outline-none focus:border-[#E9543B]"
            ></textarea>
          </div>
          <div>
            <span class="text-[10px] text-[#888888] font-mono mb-0.5 block">4. Tertelan (Ingestion):</span>
            <textarea 
              v-model="chemicalForm.first_aid.ingestion"
              rows="2" 
              placeholder="Tertelan..."
              class="w-full bg-[#000000] border border-[#262626] rounded-md p-2 text-xs text-white focus:outline-none focus:border-[#E9543B]"
            ></textarea>
          </div>
        </div>

        <div class="flex items-center gap-2 pt-3 border-t border-[#262626]">
          <button
            type="submit"
            :disabled="isSubmittingChemical"
            class="flex-1 py-2 bg-[#E9543B] hover:bg-[#D8432A] text-white font-semibold text-xs rounded-md transition-colors disabled:opacity-50"
          >
            <span v-if="isSubmittingChemical">Menyimpan...</span>
            <span v-else>{{ editingChemicalId ? 'Simpan Perubahan Bahan' : 'Simpan Master Bahan' }}</span>
          </button>
          <button
            type="button"
            @click="cancelEditChemical"
            class="px-4 py-2 bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] hover:text-white text-xs font-medium rounded-md border border-[#262626] transition-colors"
          >
            Tutup
          </button>
        </div>
      </form>
    </FormModal>

    <!-- MODAL FORM DOKUMEN SDS MENTAH (RAW VENDOR - Hanya Ditutup via Tombol X atau Tutup) -->
    <FormModal 
      :is-open="isRawSdsFormModalOpen"
      :title="editingRawSdsId ? 'Edit Dokumen SDS Mentah' : 'Upload Dokumen SDS Mentah'"
      subtitle="Arsip berkas asli dari perusahaan penyedia/vendor untuk referensi silang"
      :icon="FileUp"
      max-width="max-w-xl"
      @close="cancelEditRawSds"
    >
      <form @submit.prevent="submitRawSds" class="space-y-4 text-xs">
        <div>
          <label class="block font-medium text-[#E5E5E5] mb-1">
            Judul Dokumen SDS Mentah <span class="text-[#E9543B]">*</span>
          </label>
          <input 
            v-model="rawSdsForm.title" 
            type="text" 
            required 
            placeholder="misal: SDS Asli Dow Corning Adhesive 2024"
            class="w-full bg-[#000000] border border-[#262626] rounded-md px-3 py-2 text-xs text-white placeholder-[#888888] focus:outline-none focus:border-[#E9543B] transition-colors"
          />
        </div>

        <div>
          <label class="block font-medium text-[#E5E5E5] mb-1">
            Deskripsi / Catatan Vendor (Free Text)
          </label>
          <textarea 
            v-model="rawSdsForm.description"
            rows="4" 
            placeholder="Nama distributor, pabrikan asal, batch spesifik, masa berlaku dokumen, atau catatan khusus dari supplier..."
            class="w-full bg-[#000000] border border-[#262626] rounded-md p-2.5 text-xs text-white placeholder-[#888888] focus:outline-none focus:border-[#E9543B] transition-colors leading-relaxed"
          ></textarea>
        </div>

        <!-- Upload Berkas PDF Raw -->
        <div>
          <label class="block font-medium text-[#E5E5E5] mb-1">
            Berkas PDF Asli dari Pemasok <span v-if="!editingRawSdsId" class="text-[#E9543B]">*</span>
          </label>
          <div class="border border-dashed border-[#262626] hover:border-[#404040] rounded-md p-3 text-center transition-colors bg-[#000000]">
            <input 
              type="file" 
              accept="application/pdf" 
              id="raw-pdf-upload"
              class="hidden" 
              @change="handleRawPdfFileSelect" 
            />
            <label for="raw-pdf-upload" class="cursor-pointer block">
              <FileUp class="w-5 h-5 mx-auto text-[#888888] mb-1" />
              <span class="block text-xs font-medium text-white truncate max-w-full">
                {{ rawSdsForm.pdfFile ? rawSdsForm.pdfFile.name : (editingRawSdsId ? 'Ganti Berkas PDF Raw (Opsional)' : 'Pilih Berkas PDF Mentah') }}
              </span>
            </label>
          </div>
          <span v-if="editingRawSdsId" class="text-[10px] text-[#888888] block mt-1">
            Kosongkan jika tidak ingin mengganti berkas PDF yang sudah ada.
          </span>
        </div>

        <div class="flex items-center gap-2 pt-3 border-t border-[#262626]">
          <button
            type="submit"
            :disabled="isSubmittingRawSds"
            class="flex-1 py-2 bg-[#E9543B] hover:bg-[#D8432A] text-white font-semibold text-xs rounded-md transition-colors disabled:opacity-50"
          >
            <span v-if="isSubmittingRawSds">Menyimpan...</span>
            <span v-else>{{ editingRawSdsId ? 'Simpan Perubahan SDS Mentah' : 'Simpan SDS Mentah' }}</span>
          </button>
          <button
            type="button"
            @click="cancelEditRawSds"
            class="px-4 py-2 bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] hover:text-white text-xs font-medium rounded-md border border-[#262626] transition-colors"
          >
            Tutup
          </button>
        </div>
      </form>
    </FormModal>

    <!-- Modal Cetak Dokumen QR Kertas A4 -->
    <QrLabelModal 
      v-if="selectedLineForLabel"
      :line="selectedLineForLabel"
      :is-open="isLabelModalOpen"
      @close="isLabelModalOpen = false"
    />

    <!-- Modal Konfirmasi Hapus Lini (Sleek Dark Mode) -->
    <ConfirmModal 
      :is-open="isDeleteConfirmOpen"
      title="Hapus Bagian Produksi"
      message="Apakah Anda yakin ingin menghapus bagian produksi ini? Relasi pemetaan bahan kimia pada bagian ini akan dilepas."
      :item-name="lineToDelete ? `${lineToDelete.name} (${lineToDelete.slug})` : ''"
      confirm-text="Hapus Bagian"
      cancel-text="Batal"
      variant="danger"
      :is-loading="isDeletingLine"
      @confirm="confirmDeleteLine"
      @close="isDeleteConfirmOpen = false"
    />

    <!-- Modal Konfirmasi Hapus Bahan Kimia (Sleek Dark Mode) -->
    <ConfirmModal 
      :is-open="isDeleteChemConfirmOpen"
      title="Hapus Bahan Kimia"
      message="Apakah Anda yakin ingin menghapus bahan kimia ini dari katalog? Bahan ini akan otomatis dilepas dari seluruh bagian produksi yang menggunakannya."
      :item-name="chemToDelete ? `${chemToDelete.name} (${chemToDelete.code})` : ''"
      confirm-text="Hapus Bahan"
      cancel-text="Batal"
      variant="danger"
      :is-loading="isDeletingChem"
      @confirm="confirmDeleteChemical"
      @close="isDeleteChemConfirmOpen = false"
    />

    <!-- Modal Konfirmasi Hapus SDS Mentah (Sleek Dark Mode) -->
    <ConfirmModal 
      :is-open="isDeleteRawSdsConfirmOpen"
      title="Hapus Dokumen SDS Mentah"
      message="Apakah Anda yakin ingin menghapus dokumen SDS mentah ini? Tautan pada bahan kimia katalog yang menggunakan dokumen ini akan dilepas."
      :item-name="rawSdsToDelete ? rawSdsToDelete.title : ''"
      confirm-text="Hapus Dokumen"
      cancel-text="Batal"
      variant="danger"
      :is-loading="isDeletingRawSds"
      @confirm="confirmDeleteRawSds"
      @close="isDeleteRawSdsConfirmOpen = false"
    />

    <!-- Modal Pratinjau Dokumen PDF Admin -->
    <InlinePdfViewer 
      v-if="previewPdfUrl"
      :is-open="isPreviewPdfOpen"
      :pdf-url="previewPdfUrl"
      :title="previewPdfTitle"
      @close="isPreviewPdfOpen = false"
    />
  </div>
</template>
