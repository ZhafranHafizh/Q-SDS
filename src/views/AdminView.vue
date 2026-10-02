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
  ShieldCheck
} from 'lucide-vue-next';

const route = useRoute();
const router = useRouter();

// Tab aktif: 'lines' | 'chemicals' | null (null = menu pilihan awal)
const activeTab = ref(
  route.query.tab === 'lines' || route.query.tab === 'chemicals' 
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
    if (newTab === 'lines' || newTab === 'chemicals') {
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
    title: 'Lini Produksi & QR',
    description: 'Master lini, lokasi pabrik & cetak label 50×30 mm',
    badge: `${productionLines.value.length} Lini`,
    icon: Layers
  },
  {
    id: 'chemicals',
    title: 'Katalog Bahan Kimia',
    description: 'MSDS resmi, piktogram GHS, P3K & standar APD',
    badge: `${chemicals.value.length} Bahan`,
    icon: Database
  }
]);

// State data
const chemicals = ref([]);
const productionLines = ref([]);
const loading = ref(true);
const isSubmittingChemical = ref(false);
const isSubmittingLine = ref(false);
const statusMessage = ref(null);
const errorMessage = ref(null);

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
    const [chemRes, lineRes] = await Promise.all([
      msdsService.getAllChemicals(),
      msdsService.getAllLines()
    ]);

    if (chemRes.data) chemicals.value = chemRes.data;
    if (lineRes.data) productionLines.value = lineRes.data;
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
  chemicalForm.ghs_symbols = [...(chem.ghs_symbols || [])];
  chemicalForm.ppe_required = [...(chem.ppe_required || [])];
  chemicalForm.first_aid = {
    inhalation: chem.first_aid?.inhalation || '',
    skin: chem.first_aid?.skin || '',
    eyes: chem.first_aid?.eyes || '',
    ingestion: chem.first_aid?.ingestion || ''
  };
  chemicalForm.pdfFile = null;

  // Scroll halus ke form
  window.scrollTo({ top: 120, behavior: 'smooth' });
};

const cancelEditChemical = () => {
  editingChemicalId.value = null;
  chemicalForm.name = '';
  chemicalForm.code = '';
  chemicalForm.category = 'Primer & Lem';
  chemicalForm.ghs_symbols = ['flammable'];
  chemicalForm.ppe_required = ['respirator_organic_vapor', 'chemical_res_gloves', 'safety_goggles'];
  chemicalForm.first_aid = {
    inhalation: 'Segera pindahkan korban ke area terbuka dengan udara bersih. Berikan bantuan pernapasan bila diperlukan.',
    skin: 'Lepas pakaian tercemar. Basuh kulit dengan sabun dan air mengalir selama minimal 15 menit.',
    eyes: 'Bilas mata segera dengan air bersih mengalir selama 15 menit. Hubungi dokter spesialis mata.',
    ingestion: 'Jangan memaksakan muntah. Segera bawa korban ke pos medis terdekat dengan membawa kemasan atau dokumen ini.'
  };
  chemicalForm.pdfFile = null;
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

const editLine = (line) => {
  editingLineId.value = line.id;
  lineForm.name = line.name;
  lineForm.slug = line.slug;
  lineForm.location = line.location || '';
  lineForm.selectedChemicalIds = [...(line.chemical_ids || [])];
  
  // Scroll halus ke form jika di mobile
  window.scrollTo({ top: 120, behavior: 'smooth' });
};

const cancelEditLine = () => {
  editingLineId.value = null;
  lineForm.name = '';
  lineForm.slug = '';
  lineForm.location = '';
  lineForm.selectedChemicalIds = [];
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

    statusMessage.value = `Lini produksi "${lineToDelete.value.name}" berhasil dihapus.`;
    if (editingLineId.value === lineToDelete.value.id) {
      cancelEditLine();
    }
    isDeleteConfirmOpen.value = false;
    lineToDelete.value = null;
    await loadData();
  } catch (err) {
    console.error('Error deleting line:', err);
    errorMessage.value = err.message || 'Gagal menghapus lini produksi.';
  } finally {
    isDeletingLine.value = false;
  }
};

const submitProductionLine = async () => {
  if (!lineForm.name || !lineForm.slug) {
    alert('Nama lini dan slug wajib diisi.');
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
      statusMessage.value = `Lini produksi "${data.name}" berhasil diperbarui.`;
      cancelEditLine();
    } else {
      // Mode Tambah Baru
      const { data, error } = await msdsService.createProductionLine({
        name: lineForm.name,
        slug: lineForm.slug,
        location: lineForm.location || 'Area Produksi'
      }, lineForm.selectedChemicalIds);

      if (error) throw error;
      statusMessage.value = `Lini produksi "${data.name}" berhasil dibuat dengan ${lineForm.selectedChemicalIds.length} bahan terkait.`;
      cancelEditLine();
    }

    await loadData();
    loadNotifications();
  } catch (err) {
    console.error('Error submitting line:', err);
    errorMessage.value = err.message || 'Gagal memproses lini produksi.';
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
          Pengelolaan master data bahan kimia, lini produksi, dan pencetakan stiker label QR.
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
        <div class="flex items-center gap-2">
          <button
            @click="selectTab('lines')"
            class="px-3 py-1.5 text-xs font-medium rounded-md border flex items-center gap-1.5 transition-colors"
            :class="activeTab === 'lines' 
              ? 'bg-[#E9543B] border-[#E9543B] text-white font-semibold' 
              : 'bg-[#111111] border-[#262626] text-[#888888] hover:text-[#E5E5E5] hover:bg-[#1a1a1a]'"
          >
            <Layers class="w-3.5 h-3.5" />
            <span>Lini Produksi ({{ productionLines.length }})</span>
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
        </div>
      </div>

      <!-- TAB 1: LINI PRODUKSI & CETAK LABEL -->
      <div v-if="activeTab === 'lines'" class="space-y-6">
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <!-- Form Pembuatan Lini Produksi -->
        <div class="lg:col-span-1 bg-[#111111] border border-[#262626] rounded-md p-4 space-y-4">
          <div class="flex items-center justify-between pb-3 border-b border-[#262626]">
            <div class="flex items-center gap-2">
              <Building2 class="w-4 h-4 text-[#888888]" />
              <h2 class="text-sm font-bold text-[#FFFFFF]">
                {{ editingLineId ? 'Edit Lini Produksi' : 'Tambah Lini Produksi' }}
              </h2>
            </div>
            <button 
              v-if="editingLineId" 
              @click="cancelEditLine"
              type="button"
              class="text-[11px] text-[#888888] hover:text-white underline font-mono"
            >
              Batal
            </button>
          </div>

          <form @submit.prevent="submitProductionLine" class="space-y-3 text-xs">
            <div>
              <label class="block font-medium text-[#E5E5E5] mb-1">
                Nama Lini <span class="text-[#E9543B]">*</span>
              </label>
              <input 
                v-model="lineForm.name" 
                @input="generateSlug"
                type="text" 
                required 
                placeholder="misal: Assembling Line 2"
                class="w-full bg-[#000000] border border-[#262626] rounded-md px-3 py-1.5 text-xs text-white placeholder-[#888888] focus:outline-none focus:border-[#E9543B] transition-colors"
              />
            </div>

            <div>
              <label class="block font-medium text-[#E5E5E5] mb-1">
                URL Slug <span class="text-[#E9543B]">*</span>
              </label>
              <div class="flex items-center bg-[#000000] border border-[#262626] rounded-md px-2.5 py-1 text-xs font-mono text-[#888888]">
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
                Lokasi / Area Pabrik
              </label>
              <input 
                v-model="lineForm.location" 
                type="text" 
                placeholder="misal: Gedung A - Lantai 2"
                class="w-full bg-[#000000] border border-[#262626] rounded-md px-3 py-1.5 text-xs text-white placeholder-[#888888] focus:outline-none focus:border-[#E9543B] transition-colors"
              />
            </div>

            <!-- Pemetaan Checklist Bahan Kimia -->
            <div>
              <label class="block font-medium text-[#E5E5E5] mb-1">
                Petakan Bahan Kimia Aktif:
              </label>
              <div class="max-h-44 overflow-y-auto space-y-1.5 p-2 bg-[#000000] rounded-md border border-[#262626]">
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

            <div class="flex items-center gap-2 mt-2">
              <button
                type="submit"
                :disabled="isSubmittingLine"
                class="flex-1 py-2 bg-[#E9543B] hover:bg-[#D8432A] text-white font-semibold text-xs rounded-md transition-colors disabled:opacity-50"
              >
                <span v-if="isSubmittingLine">Menyimpan...</span>
                <span v-else>{{ editingLineId ? 'Simpan Perubahan' : 'Simpan Lini Produksi' }}</span>
              </button>
              <button
                v-if="editingLineId"
                @click="cancelEditLine"
                type="button"
                class="px-3 py-2 bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] text-xs font-medium rounded-md border border-[#262626] transition-colors"
              >
                Batal
              </button>
            </div>
          </form>
        </div>

        <!-- Tabel / Daftar Lini & Cetak Stiker QR 50x30 mm -->
        <div class="lg:col-span-2 space-y-3">
          <div class="flex items-center justify-between">
            <h2 class="text-sm font-bold text-[#FFFFFF] flex items-center gap-1.5">
              <Printer class="w-4 h-4 text-[#888888]" />
              <span>Daftar Lini &amp; Cetak Label Stiker (50&times;30 mm)</span>
            </h2>
            <span class="text-xs text-[#888888] font-mono">
              {{ productionLines.length }} Lini
            </span>
          </div>

          <div class="space-y-2.5">
            <div 
              v-for="line in productionLines" 
              :key="line.id"
              class="bg-[#111111] border border-[#262626] rounded-md p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div class="flex items-center gap-2">
                  <span class="text-[10px] font-mono text-[#888888] bg-[#1A1A1A] border border-[#262626] px-1.5 py-0.5 rounded">
                    {{ line.slug }}
                  </span>
                  <h3 class="text-sm font-bold text-white">{{ line.name }}</h3>
                </div>
                <p class="text-xs text-[#888888] mt-1">{{ line.location || 'Area Produksi' }}</p>
                <div class="text-[11px] text-[#E5E5E5] mt-1">
                  Bahan Terkait: 
                  <span class="text-white font-mono">{{ (line.chemical_ids || []).length }} zat</span>
                </div>
              </div>

              <!-- Tombol Aksi (Detail, Edit, Hapus, Cetak) -->
              <div class="flex flex-wrap items-center gap-1.5">
                <router-link 
                  :to="`/line/${line.slug}`"
                  class="px-2.5 py-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] hover:text-[#FFFFFF] text-xs font-medium border border-[#262626] transition-colors"
                >
                  Detail
                </router-link>

                <button 
                  @click="editLine(line)"
                  class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] hover:text-[#FFFFFF] text-xs font-medium border border-[#262626] transition-colors"
                  title="Ubah data lini"
                >
                  <Pencil class="w-3.5 h-3.5 text-[#888888]" />
                  <span>Edit</span>
                </button>

                <button 
                  @click="promptDeleteLine(line)"
                  class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#1A1A1A] hover:bg-red-950/80 text-neutral-400 hover:text-red-400 text-xs font-medium border border-[#262626] hover:border-red-900 transition-colors"
                  title="Hapus lini"
                >
                  <Trash2 class="w-3.5 h-3.5" />
                  <span>Hapus</span>
                </button>

                <button 
                  @click="openPrintModal(line)"
                  class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#FFFFFF] text-xs font-semibold border border-[#262626] transition-colors"
                >
                  <Printer class="w-3.5 h-3.5 text-[#E9543B]" />
                  <span>Cetak (50&times;30)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- TAB 2: MASTER BAHAN KIMIA (TAMBAH & UPLOAD DOKUMEN) -->
    <div v-if="activeTab === 'chemicals'" class="space-y-6">
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <!-- Form Tambah / Edit Bahan Kimia -->
        <div class="lg:col-span-1 bg-[#111111] border border-[#262626] rounded-md p-4 space-y-4">
          <div class="flex items-center justify-between pb-3 border-b border-[#262626]">
            <div class="flex items-center gap-2">
              <Pencil v-if="editingChemicalId" class="w-4 h-4 text-[#E9543B]" />
              <PlusCircle v-else class="w-4 h-4 text-[#888888]" />
              <h2 class="text-sm font-bold text-[#FFFFFF]">
                {{ editingChemicalId ? 'Edit Bahan Kimia' : 'Input Bahan Kimia' }}
              </h2>
              <span v-if="editingChemicalId" class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#E9543B]/20 text-[#E9543B] border border-[#E9543B]/40">
                Mode Edit
              </span>
            </div>
            <button 
              v-if="editingChemicalId" 
              type="button" 
              @click="cancelEditChemical"
              class="text-xs text-[#888888] hover:text-white underline font-mono"
            >
              Batal
            </button>
          </div>

          <form @submit.prevent="submitChemical" class="space-y-3 text-xs">
            <div>
              <label class="block font-medium text-[#E5E5E5] mb-1">
                Nama Bahan Kimia <span class="text-[#E9543B]">*</span>
              </label>
              <input 
                v-model="chemicalForm.name" 
                type="text" 
                required 
                placeholder="misal: PU Primer 800"
                class="w-full bg-[#000000] border border-[#262626] rounded-md px-3 py-1.5 text-xs text-white placeholder-[#888888] focus:outline-none focus:border-[#E9543B] transition-colors"
              />
            </div>

            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="block font-medium text-[#E5E5E5] mb-1">
                  Kode Material <span class="text-[#E9543B]">*</span>
                </label>
                <input 
                  v-model="chemicalForm.code" 
                  type="text" 
                  required 
                  placeholder="CHM-PU800"
                  class="w-full bg-[#000000] border border-[#262626] rounded-md px-3 py-1.5 text-xs font-mono uppercase text-white placeholder-[#888888] focus:outline-none focus:border-[#E9543B] transition-colors"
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
                  class="w-full bg-[#000000] border border-[#262626] rounded-md px-3 py-1.5 text-xs text-white placeholder-[#888888] focus:outline-none focus:border-[#E9543B] transition-colors"
                />
              </div>
            </div>

            <!-- Upload Dokumen PDF -->
            <div>
              <label class="block font-medium text-[#E5E5E5] mb-1">
                Berkas PDF Lembar Keselamatan (MSDS)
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
                    {{ chemicalForm.pdfFile ? chemicalForm.pdfFile.name : (editingChemicalId ? 'Ganti Berkas PDF (Opsional)' : 'Pilih Berkas PDF') }}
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
              <div class="grid grid-cols-2 gap-1.5 p-2 bg-[#000000] rounded-md border border-[#262626]">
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
              <div class="grid grid-cols-2 gap-1.5 p-2 bg-[#000000] rounded-md border border-[#262626] max-h-36 overflow-y-auto">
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
            <div class="space-y-1.5 pt-2 border-t border-[#262626]">
              <label class="block font-medium text-[#E5E5E5]">
                Petunjuk Tanggap Darurat P3K
              </label>
              <textarea 
                v-model="chemicalForm.first_aid.inhalation"
                rows="2" 
                placeholder="Inhalasi..."
                class="w-full bg-[#000000] border border-[#262626] rounded-md p-2 text-xs text-white focus:outline-none focus:border-[#E9543B]"
              ></textarea>
              <textarea 
                v-model="chemicalForm.first_aid.skin"
                rows="2" 
                placeholder="Kontak Kulit..."
                class="w-full bg-[#000000] border border-[#262626] rounded-md p-2 text-xs text-white focus:outline-none focus:border-[#E9543B]"
              ></textarea>
              <textarea 
                v-model="chemicalForm.first_aid.eyes"
                rows="2" 
                placeholder="Kontak Mata..."
                class="w-full bg-[#000000] border border-[#262626] rounded-md p-2 text-xs text-white focus:outline-none focus:border-[#E9543B]"
              ></textarea>
              <textarea 
                v-model="chemicalForm.first_aid.ingestion"
                rows="2" 
                placeholder="Tertelan..."
                class="w-full bg-[#000000] border border-[#262626] rounded-md p-2 text-xs text-white focus:outline-none focus:border-[#E9543B]"
              ></textarea>
            </div>

            <div class="flex items-center gap-2 pt-2">
              <button
                type="submit"
                :disabled="isSubmittingChemical"
                class="flex-1 py-2 bg-[#E9543B] hover:bg-[#D8432A] text-white font-semibold text-xs rounded-md transition-colors disabled:opacity-50"
              >
                <span v-if="isSubmittingChemical">Menyimpan...</span>
                <span v-else>{{ editingChemicalId ? 'Simpan Perubahan Bahan' : 'Simpan Master Bahan' }}</span>
              </button>
              <button
                v-if="editingChemicalId"
                type="button"
                @click="cancelEditChemical"
                class="px-3 py-2 bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] text-xs font-medium rounded-md border border-[#262626] transition-colors"
              >
                Batal
              </button>
            </div>
          </form>
        </div>

        <!-- Master Chemicals Catalog List -->
        <div class="lg:col-span-2 space-y-3">
          <div class="flex items-center justify-between">
            <h2 class="text-sm font-bold text-[#FFFFFF] flex items-center gap-1.5">
              <Database class="w-4 h-4 text-[#888888]" />
              <span>Katalog Bahan Kimia Terdaftar</span>
            </h2>
            <span class="text-xs text-[#888888] font-mono">{{ chemicals.length }} Bahan</span>
          </div>

          <div class="space-y-2.5">
            <div 
              v-for="chem in chemicals" 
              :key="chem.id"
              class="bg-[#111111] border border-[#262626] rounded-md p-3.5 space-y-2.5"
            >
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div class="flex items-center gap-2">
                    <span class="text-[10px] font-mono text-[#888888] bg-[#1A1A1A] border border-[#262626] px-1.5 py-0.5 rounded">
                      {{ chem.code }}
                    </span>
                    <span class="text-xs text-[#888888]">{{ chem.category }}</span>
                  </div>
                  <h3 class="text-sm font-bold text-white mt-1">{{ chem.name }}</h3>
                </div>

                <div class="flex items-center gap-1.5 self-start sm:self-auto flex-wrap">
                  <a 
                    v-if="chem.pdf_url" 
                    :href="chem.pdf_url" 
                    target="_blank"
                    class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] hover:text-white text-xs font-mono border border-[#262626] transition-colors"
                    title="Buka Dokumen PDF Resmi"
                  >
                    <FileText class="w-3.5 h-3.5 text-[#888888]" />
                    <span>Dokumen PDF</span>
                  </a>

                  <!-- Tombol Edit Bahan -->
                  <button 
                    @click="editChemical(chem)"
                    class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] hover:text-white text-xs font-mono border border-[#262626] transition-colors"
                    title="Ubah data bahan kimia ini"
                  >
                    <Pencil class="w-3.5 h-3.5 text-[#888888]" />
                    <span>Edit</span>
                  </button>

                  <!-- Tombol Hapus Bahan -->
                  <button 
                    @click="promptDeleteChemical(chem)"
                    class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#1A1A1A] hover:bg-red-950/60 text-neutral-400 hover:text-red-400 text-xs font-mono border border-[#262626] hover:border-red-900 transition-colors"
                    title="Hapus bahan kimia ini dari katalog"
                  >
                    <Trash2 class="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                </div>
              </div>

              <!-- GHS Badges -->
              <div class="flex flex-wrap gap-1">
                <GhsBadge 
                  v-for="sym in (chem.ghs_symbols || [])" 
                  :key="sym" 
                  :symbol-key="sym" 
                  size="small"
                />
              </div>

              <!-- APD Badges -->
              <div class="flex flex-wrap gap-1">
                <PpeBadge 
                  v-for="ppe in (chem.ppe_required || [])" 
                  :key="ppe" 
                  :ppe-key="ppe" 
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    </div>

    <!-- Modal Cetak Label 50x30 mm -->
    <QrLabelModal 
      v-if="selectedLineForLabel"
      :line="selectedLineForLabel"
      :is-open="isLabelModalOpen"
      @close="isLabelModalOpen = false"
    />

    <!-- Modal Konfirmasi Hapus Lini (Sleek Dark Mode) -->
    <ConfirmModal 
      :is-open="isDeleteConfirmOpen"
      title="Hapus Lini Produksi"
      message="Apakah Anda yakin ingin menghapus lini produksi ini? Relasi pemetaan bahan kimia pada lini ini akan dilepas."
      :item-name="lineToDelete ? `${lineToDelete.name} (${lineToDelete.slug})` : ''"
      confirm-text="Hapus Lini"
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
      message="Apakah Anda yakin ingin menghapus bahan kimia ini dari katalog? Bahan ini akan otomatis dilepas dari seluruh lini produksi yang menggunakannya."
      :item-name="chemToDelete ? `${chemToDelete.name} (${chemToDelete.code})` : ''"
      confirm-text="Hapus Bahan"
      cancel-text="Batal"
      variant="danger"
      :is-loading="isDeletingChem"
      @confirm="confirmDeleteChemical"
      @close="isDeleteChemConfirmOpen = false"
    />
  </div>
</template>
