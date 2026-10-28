<script setup>
import { ref, reactive, onMounted, onUnmounted, watch, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { msdsService } from '../lib/supabase';
import { loadNotifications } from '../lib/notification-store';
import { showToast, toasts } from '../lib/toast-service';
import { GHS_DATA, GHS_LIST, getGhsInfo, registerKnownGhsKeys } from '../lib/ghs-data';
import { PPE_DATA, PPE_LIST, getPpeInfo, registerKnownPpeKeys } from '../lib/ppe-data';
import GhsBadge from '../components/GhsBadge.vue';
import PpeBadge from '../components/PpeBadge.vue';
import QrLabelModal from '../components/QrLabelModal.vue';
import ConfirmModal from '../components/ConfirmModal.vue';
import FormModal from '../components/FormModal.vue';
import InlinePdfViewer from '../components/InlinePdfViewer.vue';
import VersionHistoryModal from '../components/VersionHistoryModal.vue';
import SupplierModal from '../components/SupplierModal.vue';
import UserModal from '../components/UserModal.vue';
import { currentUser } from '../lib/auth';
import { 
  Plus,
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
  ShieldAlert,
  Search,
  MapPin,
  Clock,
  Ban,
  Phone,
  Mail,
  UserCheck,
  Users,
  UserPlus,
  UserX,
  KeyRound,
  Sparkles,
  Loader2
} from 'lucide-vue-next';
import { fetchCompoundByCas, fetchCompoundByName, isValidCasFormat } from '../lib/pubchem';

const route = useRoute();
const router = useRouter();

// Tab aktif: 'lines' | 'chemicals' | 'raw-sds' | 'suppliers' | 'users' | null (null = menu pilihan awal)
const activeTab = ref(
  ['lines', 'chemicals', 'raw-sds', 'suppliers', 'users'].includes(route.query.tab) 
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
    if (['lines', 'chemicals', 'raw-sds', 'suppliers', 'users'].includes(newTab)) {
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
    title: 'Katalog QR Code',
    description: 'Master bagian, area pabrik & cetak lembar QR (A4)',
    badge: `${productionLines.value.length} Bagian`,
    icon: Layers
  },
  {
    id: 'chemicals',
    title: 'Katalog SDS Bahan Kimia (Publish)',
    description: 'Format perusahaan, piktogram GHS, P3K & tautan raw',
    badge: `${chemicals.value.length} Bahan`,
    icon: Database
  },
  {
    id: 'raw-sds',
    title: 'Arsip SDS dari Vendor (Raw)',
    description: 'Arsip berkas asli dari perusahaan penyedia/vendor',
    badge: `${rawSdsList.value.length} Dokumen`,
    icon: FileUp
  },
  {
    id: 'suppliers',
    title: 'Katalog Pemasok (Vendors)',
    description: 'Master data manufaktur dan rekanan penyedia bahan kimia resmi',
    badge: `${suppliersList.value.length} Vendor`,
    icon: Building2
  },
  {
    id: 'users',
    title: 'Manajemen Pengguna (Users)',
    description: 'Kelola akun administrator, petugas K3 & status akses sistem',
    badge: `${usersList.value.length} Akun`,
    icon: Users
  }
]);

// State data
const chemicals = ref([]);
const productionLines = ref([]);
const rawSdsList = ref([]);
const suppliersList = ref([]);
const usersList = ref([]);

// State Pengguna (Users Management)
const userSearchQuery = ref('');
const isUserModalOpen = ref(false);
const userToEdit = ref(null);
const isDeleteUserConfirmOpen = ref(false);
const userToDelete = ref(null);
const isDeletingUser = ref(false);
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

// Sinkronisasi errorMessage ke Push Notification Toast
watch(errorMessage, (newVal) => {
  if (newVal && !toasts.value.some(t => t.message === newVal)) {
    showToast({
      type: 'error',
      title: 'Pemberitahuan Sistem',
      message: newVal,
      duration: 5000
    });
  }
});

// State edit Raw SDS
const editingRawSdsId = ref(null);
const isDeleteRawSdsConfirmOpen = ref(false);
const rawSdsToDelete = ref(null);
const isDeletingRawSds = ref(false);

const rawSdsForm = reactive({
  title: '',
  description: '',
  supplier_id: null,
  pdfFile: null
});
const rawSearchQuery = ref(route.query.tab === 'raw-sds' && route.query.q ? String(route.query.q) : '');
const chemicalSearchQuery = ref('');
const lineSearchQuery = ref('');

watch(
  () => route.query.q,
  (newQ) => {
    if (route.query.tab === 'raw-sds' && newQ) {
      rawSearchQuery.value = String(newQ);
    }
  }
);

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
  cas_number: '',
  composition: [
    { component_name: '', cas_number: '', percentage: '' }
  ],
  supplier_id: null,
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

// State & Operasi Komposisi Dinamis (Multi-CAS Repeater)
const primaryCompIndex = ref(0);
const casLookupLoading = reactive({});
const casLookupStatus = reactive({});
const rowErrors = reactive({});

const addCompositionRow = () => {
  chemicalForm.composition.push({
    component_name: '',
    cas_number: '',
    percentage: ''
  });
};

const removeCompositionRow = (idx) => {
  delete casLookupLoading[idx];
  delete casLookupStatus[idx];
  delete rowErrors[idx];
  if (chemicalForm.composition.length <= 1) {
    chemicalForm.composition[0] = { component_name: '', cas_number: '', percentage: '' };
    primaryCompIndex.value = 0;
    return;
  }
  chemicalForm.composition.splice(idx, 1);
  if (primaryCompIndex.value === idx) {
    primaryCompIndex.value = 0;
  } else if (primaryCompIndex.value > idx) {
    primaryCompIndex.value--;
  }
};

const clearRowError = (idx, field) => {
  if (rowErrors[idx]) {
    delete rowErrors[idx][field];
    if (Object.keys(rowErrors[idx]).length === 0) {
      delete rowErrors[idx];
    }
  }
};

// PENCARIAN TUNGGAL OTOMATIS (SMART LOOKUP VIA CAS ATAU NAMA SENYAWA)
const lookupSmart = async (idx) => {
  const row = chemicalForm.composition[idx];
  if (!row) return;

  const cas = (row.cas_number || '').trim();
  const name = (row.component_name || '').trim();

  // Jika kedua input masih kosong
  if (!cas && !name) {
    showToast({
      type: 'warning',
      title: 'Input Masih Kosong',
      message: 'Ketik Nomor CAS atau Nama Senyawa terlebih dahulu untuk mencari otomatis.'
    });
    return;
  }

  casLookupLoading[idx] = true;
  casLookupStatus[idx] = null;
  if (rowErrors[idx]) delete rowErrors[idx];

  try {
    let res = null;

    // Prioritas 1: Jika CAS terisi dan valid format CAS (atau jika nama masih kosong)
    if (cas && (isValidCasFormat(cas) || !name)) {
      res = await fetchCompoundByCas(cas);
      if (res.success && res.name) {
        row.component_name = res.name;
        if (res.cas) row.cas_number = res.cas;
        const isLocal = res.source === 'local_offline' || res.source === 'local_fallback';
        casLookupStatus[idx] = {
          type: 'success',
          text: `Ditemukan: ${res.name}${isLocal ? ' (Katalog Lokal)' : ' (PubChem)'}`
        };
        showToast({
          type: 'success',
          title: 'Senyawa Teridentifikasi',
          message: `${res.name} (${row.cas_number})${res.formula ? ` • Rumus: ${res.formula}` : ''}`
        });
        return;
      }
    }

    // Prioritas 2: Jika Nama terisi, cari berdasarkan Nama Senyawa
    if (name) {
      res = await fetchCompoundByName(name);
      if (res.success && (res.cas || res.name)) {
        if (res.name) row.component_name = res.name;
        if (res.cas) row.cas_number = res.cas;
        const isLocal = res.source === 'local_offline' || res.source === 'local_fallback';
        casLookupStatus[idx] = {
          type: 'success',
          text: `Ditemukan: ${res.name || name}${res.cas ? ` (CAS: ${res.cas})` : ''}${isLocal ? ' (Katalog Lokal)' : ' (PubChem)'}`
        };
        showToast({
          type: 'success',
          title: 'Senyawa Teridentifikasi',
          message: `${res.name || name}${res.cas ? ` (CAS: ${res.cas})` : ''}${res.formula ? ` • Rumus: ${res.formula}` : ''}`
        });
        return;
      }
    }

    // Tidak ditemukan di PubChem maupun kamus lokal
    casLookupStatus[idx] = {
      type: 'warning',
      text: res?.error || 'Senyawa tidak ditemukan di PubChem. Silakan ketik Nama dan Nomor CAS secara manual (*wajib keduanya).'
    };
    showToast({
      type: 'warning',
      title: 'Tidak Ditemukan',
      message: 'Senyawa tidak ditemukan di PubChem. Silakan ketik Nama dan Nomor CAS secara manual.'
    });
  } catch (err) {
    console.error('Error smart lookup:', err);
    casLookupStatus[idx] = {
      type: 'error',
      text: 'Gagal menghubungi PubChem API. Anda dapat mengisi Nama dan CAS secara manual.'
    };
  } finally {
    casLookupLoading[idx] = false;
  }
};

const lookupByCas = lookupSmart;
const lookupByName = lookupSmart;

// Otomatis sinkronkan supplier jika bahan kimia memilih SDS Mentah yang telah memiliki vendor
watch(() => chemicalForm.raw_sds_id, (newRawId) => {
  if (newRawId && !chemicalForm.supplier_id) {
    const raw = rawSdsList.value.find(r => r.id === newRawId);
    const supId = raw?.supplier_id || raw?.supplier?.id;
    if (supId) {
      chemicalForm.supplier_id = supId;
    }
  }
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
    const [chemRes, lineRes, rawRes, supRes, userRes] = await Promise.all([
      msdsService.getAllChemicals(),
      msdsService.getAllLines(),
      msdsService.getAllRawSds(),
      msdsService.getAllSuppliers(),
      msdsService.getAllUsers()
    ]);

    if (chemRes.data) {
      chemicals.value = chemRes.data;
    }
    if (lineRes.data) productionLines.value = lineRes.data;
    if (rawRes.data) rawSdsList.value = rawRes.data;
    if (supRes.data) suppliersList.value = supRes.data;
    if (userRes.data) usersList.value = userRes.data;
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
  chemicalForm.cas_number = chem.cas_number || '';
  if (Array.isArray(chem.composition) && chem.composition.length > 0) {
    chemicalForm.composition = chem.composition.map(c => ({
      component_name: c.component_name || '',
      cas_number: c.cas_number || '',
      percentage: c.percentage || '',
      is_primary: Boolean(c.is_primary)
    }));
    const explicitIdx = chemicalForm.composition.findIndex(c => c.is_primary);
    if (explicitIdx !== -1) {
      primaryCompIndex.value = explicitIdx;
    } else if (chem.cas_number) {
      const matchCas = chemicalForm.composition.findIndex(c => c.cas_number === chem.cas_number);
      primaryCompIndex.value = matchCas !== -1 ? matchCas : 0;
    } else {
      primaryCompIndex.value = 0;
    }
  } else if (chem.cas_number) {
    chemicalForm.composition = [{
      component_name: chem.name || '',
      cas_number: chem.cas_number,
      percentage: '100%',
      is_primary: true
    }];
    primaryCompIndex.value = 0;
  } else {
    chemicalForm.composition = [{ component_name: '', cas_number: '', percentage: '', is_primary: true }];
    primaryCompIndex.value = 0;
  }
  for (const k in casLookupLoading) delete casLookupLoading[k];
  for (const k in casLookupStatus) delete casLookupStatus[k];
  for (const k in rowErrors) delete rowErrors[k];
  chemicalForm.supplier_id = chem.supplier_id || (chem.supplier ? chem.supplier.id : null) || null;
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
  chemicalForm.cas_number = '';
  chemicalForm.composition = [{ component_name: '', cas_number: '', percentage: '', is_primary: true }];
  primaryCompIndex.value = 0;
  for (const k in casLookupLoading) delete casLookupLoading[k];
  for (const k in casLookupStatus) delete casLookupStatus[k];
  for (const k in rowErrors) delete rowErrors[k];
  chemicalForm.supplier_id = null;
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
    showToast({
      type: 'error',
      title: 'Form Belum Lengkap',
      message: 'Nama bahan kimia dan kode wajib diisi.'
    });
    return;
  }

  // Validasi Komposisi Multi-CAS: Jika admin input manual, keduanya (Nama & CAS) wajib diisi!
  const compRows = chemicalForm.composition || [];
  for (const k in rowErrors) delete rowErrors[k];

  for (let i = 0; i < compRows.length; i++) {
    const r = compRows[i];
    const hasName = Boolean(r.component_name && r.component_name.trim());
    const hasCas = Boolean(r.cas_number && r.cas_number.trim());

    if (!hasName && !hasCas) {
      if (compRows.length === 1) {
        rowErrors[i] = { name: true, cas: true };
        showToast({
          type: 'error',
          title: 'Komposisi Belum Lengkap',
          message: 'Informasi Komposisi: Nama Komponen dan Nomor CAS wajib diisi keduanya.'
        });
        return;
      }
      continue;
    }

    if (hasName && !hasCas) {
      rowErrors[i] = { cas: true };
      showToast({
        type: 'error',
        title: 'Nomor CAS Wajib Diisi',
        message: `Baris ke-${i + 1} ("${r.component_name}"): Nomor CAS wajib diisi (masukkan manual jika tidak ditemukan otomatis).`
      });
      return;
    }

    if (!hasName && hasCas) {
      rowErrors[i] = { name: true };
      showToast({
        type: 'error',
        title: 'Nama Senyawa Wajib Diisi',
        message: `Baris ke-${i + 1} (CAS: "${r.cas_number}"): Nama komponen senyawa wajib diisi.`
      });
      return;
    }

    if (hasCas && !isValidCasFormat(r.cas_number.trim())) {
      rowErrors[i] = { cas: true };
      showToast({
        type: 'error',
        title: 'Format CAS Tidak Valid',
        message: `Baris ke-${i + 1}: Format Nomor CAS "${r.cas_number}" tidak valid (contoh: 78-93-3 atau 57-27-2).`
      });
      return;
    }
  }

  // Identifikasi baris yang dipilih sebagai Zat Utama
  const chosenPrimary = compRows[primaryCompIndex.value] || compRows[0];
  const chosenPrimaryCas = (chosenPrimary?.cas_number || '').trim();

  const cleanComposition = compRows
    .filter(c => (c.cas_number && c.cas_number.trim()) && (c.component_name && c.component_name.trim()))
    .map((c, i) => {
      const isPrimary = chosenPrimaryCas 
        ? (c.cas_number.trim() === chosenPrimaryCas)
        : (i === 0);
      return {
        component_name: c.component_name.trim(),
        cas_number: c.cas_number.trim(),
        percentage: (c.percentage || '').trim(),
        is_primary: isPrimary
      };
    });

  if (cleanComposition.length === 0) {
    rowErrors[0] = { name: true, cas: true };
    showToast({
      type: 'error',
      title: 'Komposisi Bahan Wajib',
      message: 'Minimal harus ada 1 komponen bahan dengan Nama Senyawa dan Nomor CAS terisi lengkap.'
    });
    return;
  }

  // Pastikan ada 1 yang bertanda is_primary
  if (!cleanComposition.some(c => c.is_primary)) {
    cleanComposition[0].is_primary = true;
  }

  isSubmittingChemical.value = true;
  statusMessage.value = null;
  errorMessage.value = null;

  try {
    const primaryObj = cleanComposition.find(c => c.is_primary) || cleanComposition[0];
    const primaryCas = primaryObj?.cas_number || null;

    if (editingChemicalId.value) {
      // Mode Edit
      const { data, error } = await msdsService.updateChemical(editingChemicalId.value, {
        name: chemicalForm.name,
        code: chemicalForm.code.toUpperCase(),
        category: chemicalForm.category,
        cas_number: primaryCas,
        composition: cleanComposition,
        supplier_id: chemicalForm.supplier_id || null,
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
        cas_number: primaryCas,
        composition: cleanComposition,
        supplier_id: chemicalForm.supplier_id || null,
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

// ==========================================
// EHS COMPLIANCE & VERSION HISTORY MANAGEMENT
// ==========================================
const selectedChemicalForVersions = ref(null);
const isVersionModalOpen = ref(false);

const openVersionModal = (chem) => {
  selectedChemicalForVersions.value = chem;
  isVersionModalOpen.value = true;
};

// State Konfirmasi Larang Bahan Kimia
const isProhibitConfirmOpen = ref(false);
const chemicalToToggleProhibit = ref(null);
const isTogglingProhibit = ref(false);

const isChemicalProhibited = (chem) => {
  if (!chem) return false;
  return (
    chem.compliance_status === 'prohibited' ||
    chem.compliance?.key === 'prohibited' ||
    chem.compliance?.isProhibited === true ||
    chem.active_version?.status === 'prohibited' ||
    (Array.isArray(chem.sds_versions) && chem.sds_versions.some(v => v.status === 'prohibited' && v.id === chem.active_version?.id))
  );
};

const promptToggleProhibited = (chem) => {
  if (isChemicalProhibited(chem)) return;
  chemicalToToggleProhibit.value = chem;
  isProhibitConfirmOpen.value = true;
};

const confirmToggleProhibited = async () => {
  if (!chemicalToToggleProhibit.value) return;
  const chem = chemicalToToggleProhibit.value;

  isTogglingProhibit.value = true;
  errorMessage.value = null;

  try {
    const activeVer = chem.active_version || (chem.sds_versions && chem.sds_versions[0]);
    if (activeVer) {
      await msdsService.updateSdsVersion(activeVer.id, { 
        status: 'prohibited',
        pic: 'Tim EHS PT Adis'
      });
    } else {
      await msdsService.createSdsVersion({
        chemical_id: chem.id,
        version_number: '1.0',
        status: 'prohibited',
        pdf_url: chem.pdf_url || null,
        pic: 'Tim EHS PT Adis',
        notes: 'Perubahan status regulasi oleh Petugas EHS: prohibited'
      });
    }

    showToast({
      type: 'error',
      title: 'Bahan Kimia Dilarang (Prohibited)',
      message: `Bahan "${chem.name}" (${chem.code}) berhasil DILARANG. Peringatan bahaya aktif untuk seluruh lini produksi.`,
      duration: 5000
    });

    isProhibitConfirmOpen.value = false;
    chemicalToToggleProhibit.value = null;
    await loadData();
    loadNotifications();
  } catch (err) {
    console.error('Error prohibiting chemical:', err);
    errorMessage.value = `Gagal memperbarui status regulasi: ${err.message}`;
    showToast({
      type: 'error',
      title: 'Gagal Memperbarui Status',
      message: err.message || 'Terjadi kesalahan saat memperbarui status di database.'
    });
  } finally {
    isTogglingProhibit.value = false;
  }
};

const toggleProhibitedQuickAction = promptToggleProhibited;

// ==========================================
// SUPPLIER / VENDOR MANAGEMENT
// ==========================================
const isSupplierModalOpen = ref(false);
const supplierToEdit = ref(null);
const isAutoSelectNewSupplier = ref(false);
const isAutoSelectNewSupplierForRaw = ref(false);
const isDeleteSupplierConfirmOpen = ref(false);
const supplierToDelete = ref(null);
const isDeletingSupplier = ref(false);
const supplierSearchQuery = ref('');

const filteredSuppliers = computed(() => {
  const q = (supplierSearchQuery.value || '').trim().toLowerCase();
  if (!q) return suppliersList.value;
  return suppliersList.value.filter(s => 
    (s.name && s.name.toLowerCase().includes(q)) ||
    (s.code && s.code.toLowerCase().includes(q)) ||
    (s.contact_info && s.contact_info.toLowerCase().includes(q))
  );
});

const getSupplierById = (supplierId) => {
  if (!supplierId || !suppliersList.value) return null;
  return suppliersList.value.find(s => s.id === supplierId) || null;
};

const getSupplierName = (supplierId) => {
  const sup = getSupplierById(supplierId);
  return sup ? sup.name : '';
};

const getSupplierChemicalCount = (sup) => {
  if (!chemicals.value) return 0;
  return chemicals.value.filter(c => c.supplier_id === sup.id || c.supplier?.id === sup.id).length;
};

const getSupplierRawSdsCount = (supId) => {
  if (!rawSdsList.value) return 0;
  return rawSdsList.value.filter(r => r.supplier_id === supId || r.supplier?.id === supId).length;
};

const openAddSupplier = (autoSelect = false) => {
  isAutoSelectNewSupplier.value = autoSelect;
  isAutoSelectNewSupplierForRaw.value = false;
  supplierToEdit.value = null;
  isSupplierModalOpen.value = true;
};

const openAddSupplierForRaw = () => {
  isAutoSelectNewSupplierForRaw.value = true;
  isAutoSelectNewSupplier.value = false;
  isRawSdsFormModalOpen.value = false;
  supplierToEdit.value = null;
  isSupplierModalOpen.value = true;
};

const onSupplierModalClose = () => {
  isSupplierModalOpen.value = false;
  if (isAutoSelectNewSupplierForRaw.value) {
    isRawSdsFormModalOpen.value = true;
    isAutoSelectNewSupplierForRaw.value = false;
  }
};

const openEditSupplier = (sup) => {
  isAutoSelectNewSupplier.value = false;
  isAutoSelectNewSupplierForRaw.value = false;
  supplierToEdit.value = sup;
  isSupplierModalOpen.value = true;
};

const onSupplierSaved = async (savedSupplier) => {
  isSupplierModalOpen.value = false;
  await loadData();
  if (isAutoSelectNewSupplier.value && savedSupplier?.id) {
    chemicalForm.supplier_id = savedSupplier.id;
  }
  if (isAutoSelectNewSupplierForRaw.value && savedSupplier?.id) {
    rawSdsForm.supplier_id = savedSupplier.id;
    isRawSdsFormModalOpen.value = true;
    isAutoSelectNewSupplierForRaw.value = false;
  }
  statusMessage.value = `Data pemasok "${savedSupplier.name}" berhasil disimpan.`;
};

const promptDeleteSupplier = (sup) => {
  supplierToDelete.value = sup;
  isDeleteSupplierConfirmOpen.value = true;
};

const confirmDeleteSupplier = async () => {
  if (!supplierToDelete.value) return;
  isDeletingSupplier.value = true;
  errorMessage.value = null;
  statusMessage.value = null;

  try {
    const { error } = await msdsService.deleteSupplier(supplierToDelete.value.id);
    if (error) throw error;
    statusMessage.value = `Pemasok "${supplierToDelete.value.name}" berhasil dihapus.`;
    isDeleteSupplierConfirmOpen.value = false;
    supplierToDelete.value = null;
    await loadData();
  } catch (err) {
    console.error('Error deleting supplier:', err);
    errorMessage.value = err.message || 'Gagal menghapus data pemasok.';
  } finally {
    isDeletingSupplier.value = false;
  }
};

// Handlers Manajemen Pengguna (Users Management)
const openAddUser = () => {
  userToEdit.value = null;
  isUserModalOpen.value = true;
};

const openEditUser = (user) => {
  userToEdit.value = user;
  isUserModalOpen.value = true;
};

const onUserSaved = async (savedUser) => {
  isUserModalOpen.value = false;
  await loadData();
  showToast({
    type: 'success',
    title: 'Akun Disimpan',
    message: `Akun administrator "${savedUser.name || savedUser.username}" berhasil disimpan.`
  });
};

const promptDeleteUser = (user) => {
  if (user.id === currentUser.value?.id) {
    showToast({
      type: 'warning',
      title: 'Aksi Ditolak',
      message: 'Anda tidak dapat menghapus akun Anda sendiri yang sedang aktif digunakan.'
    });
    return;
  }
  const activeCount = usersList.value.filter(u => u.is_active).length;
  if (activeCount <= 1 && user.is_active) {
    showToast({
      type: 'warning',
      title: 'Aksi Ditolak',
      message: 'Minimal harus tersisa 1 akun administrator yang aktif di dalam sistem.'
    });
    return;
  }
  userToDelete.value = user;
  isDeleteUserConfirmOpen.value = true;
};

const confirmDeleteUser = async () => {
  if (!userToDelete.value) return;
  isDeletingUser.value = true;
  errorMessage.value = null;

  try {
    const { error } = await msdsService.deleteAdminUser(userToDelete.value.id, currentUser.value?.id);
    if (error) throw error;
    showToast({
      type: 'success',
      title: 'Akun Dihapus',
      message: `Akun "${userToDelete.value.name || userToDelete.value.username}" berhasil dihapus.`
    });
    isDeleteUserConfirmOpen.value = false;
    userToDelete.value = null;
    await loadData();
  } catch (err) {
    console.error('Error deleting user:', err);
    showToast({
      type: 'error',
      title: 'Gagal Menghapus Akun',
      message: err.message || 'Terjadi kesalahan saat menghapus akun pengguna.'
    });
  } finally {
    isDeletingUser.value = false;
  }
};

const toggleUserStatus = async (user) => {
  if (user.id === currentUser.value?.id) {
    showToast({
      type: 'warning',
      title: 'Aksi Ditolak',
      message: 'Anda tidak dapat menonaktifkan akun Anda sendiri yang sedang digunakan.'
    });
    return;
  }

  const nextStatus = !user.is_active;
  if (!nextStatus) {
    const activeCount = usersList.value.filter(u => u.is_active).length;
    if (activeCount <= 1) {
      showToast({
        type: 'warning',
        title: 'Aksi Ditolak',
        message: 'Minimal harus tersisa 1 akun administrator aktif di dalam sistem.'
      });
      return;
    }
  }

  try {
    const { error } = await msdsService.updateAdminUser(user.id, { is_active: nextStatus });
    if (error) throw error;
    user.is_active = nextStatus;
    showToast({
      type: 'success',
      title: 'Status Akun Diperbarui',
      message: `Akun "${user.name || user.username}" kini berstatus ${nextStatus ? 'Aktif' : 'Nonaktif'}.`
    });
    await loadData();
  } catch (err) {
    console.error('Error toggling user status:', err);
    showToast({
      type: 'error',
      title: 'Gagal Mengubah Status',
      message: err.message || 'Terjadi kesalahan saat mengubah status akun.'
    });
  }
};

const filteredUsers = computed(() => {
  if (!userSearchQuery.value) return usersList.value;
  const q = userSearchQuery.value.toLowerCase().trim();
  return usersList.value.filter(u => 
    u.name?.toLowerCase().includes(q) ||
    u.username?.toLowerCase().includes(q) ||
    u.email?.toLowerCase().includes(q)
  );
});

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
  rawSdsForm.supplier_id = raw.supplier_id || (raw.supplier ? raw.supplier.id : null) || null;
  rawSdsForm.pdfFile = null;
  isRawSdsFormModalOpen.value = true;
};

const cancelEditRawSds = () => {
  editingRawSdsId.value = null;
  rawSdsForm.title = '';
  rawSdsForm.description = '';
  rawSdsForm.supplier_id = null;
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
        description: rawSdsForm.description,
        supplier_id: rawSdsForm.supplier_id || null
      }, rawSdsForm.pdfFile);

      if (error) throw error;
      statusMessage.value = `Dokumen SDS Mentah "${data.title}" berhasil diperbarui.`;
      cancelEditRawSds();
    } else {
      const { data, error } = await msdsService.createRawSds({
        title: rawSdsForm.title,
        description: rawSdsForm.description,
        supplier_id: rawSdsForm.supplier_id || null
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
  return rawSdsList.value.filter(r => {
    const sup = r.supplier || getSupplierById(r.supplier_id);
    const supName = (sup?.name || '').toLowerCase();
    const supCode = (sup?.code || '').toLowerCase();
    return r.title?.toLowerCase().includes(q) || 
      r.description?.toLowerCase().includes(q) ||
      supName.includes(q) ||
      supCode.includes(q);
  });
});

const filteredChemicals = computed(() => {
  if (!chemicalSearchQuery.value) return chemicals.value;
  const q = chemicalSearchQuery.value.toLowerCase().trim();
  return chemicals.value.filter(c => {
    const matchName = c.name?.toLowerCase().includes(q);
    const matchCode = c.code?.toLowerCase().includes(q);
    const matchCategory = c.category?.toLowerCase().includes(q);
    const matchCas = (c.cas_number && c.cas_number.toLowerCase().includes(q)) ||
      (Array.isArray(c.composition) && c.composition.some(comp => 
        (comp.cas_number && comp.cas_number.toLowerCase().includes(q)) ||
        (comp.component_name && comp.component_name.toLowerCase().includes(q))
      ));
    const matchGhs = Array.isArray(c.ghs_symbols) && c.ghs_symbols.some(s => {
      const ghsInfo = getGhsInfo(s);
      return s.toLowerCase().includes(q) || 
        ghsInfo?.name?.toLowerCase().includes(q) || 
        ghsInfo?.code?.toLowerCase().includes(q);
    });
    const matchPpe = Array.isArray(c.ppe_required) && c.ppe_required.some(p => {
      const ppeInfo = getPpeInfo(p);
      return p.toLowerCase().includes(q) || 
        ppeInfo?.name?.toLowerCase().includes(q);
    });
    return matchName || matchCode || matchCategory || matchCas || matchGhs || matchPpe;
  });
});

const filteredProductionLines = computed(() => {
  if (!lineSearchQuery.value) return productionLines.value;
  const q = lineSearchQuery.value.toLowerCase().trim();
  return productionLines.value.filter(l => 
    l.name?.toLowerCase().includes(q) || 
    l.slug?.toLowerCase().includes(q) || 
    l.location?.toLowerCase().includes(q)
  );
});

const getLinkedChemicalsCount = (rawId) => {
  return chemicals.value.filter(c => c.raw_sds_id === rawId).length;
};

const getLinkedChemicals = (rawId) => {
  if (!rawId) return [];
  return chemicals.value.filter(c => c.raw_sds_id === rawId);
};

// State Modal Detail SDS Raw
const isRawSdsDetailOpen = ref(false);
const selectedRawSdsDetail = ref(null);

const openRawSdsDetail = (raw) => {
  selectedRawSdsDetail.value = raw;
  isRawSdsDetailOpen.value = true;
};

const formatDate = (dateStr) => {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return dateStr;
  }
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

const getLineChemicalCount = (line) => {
  if (Array.isArray(line.chemicals) && line.chemicals.length > 0) return line.chemicals.length;
  if (Array.isArray(line.chemical_ids) && line.chemical_ids.length > 0) return line.chemical_ids.length;
  return 0;
};

const getLineChemicalIds = (line) => {
  if (Array.isArray(line.chemicals) && line.chemicals.length > 0) {
    return line.chemicals.map(c => typeof c === 'object' && c !== null ? c.id : c).filter(Boolean);
  }
  if (Array.isArray(line.chemical_ids)) return [...line.chemical_ids];
  return [];
};

// State Search & Debounce untuk Pemetaan Bahan Kimia pada Modal Bagian Produksi
const lineChemSearchInput = ref('');
const lineChemDebouncedQuery = ref('');
const isSearchingLineChems = ref(false);
let lineChemSearchDebounceTimer = null;

const onLineChemSearchInput = (val) => {
  lineChemSearchInput.value = val;
  isSearchingLineChems.value = true;
  if (lineChemSearchDebounceTimer) {
    clearTimeout(lineChemSearchDebounceTimer);
  }
  lineChemSearchDebounceTimer = setTimeout(() => {
    lineChemDebouncedQuery.value = (lineChemSearchInput.value || '').trim().toLowerCase();
    isSearchingLineChems.value = false;
  }, 300);
};

const applyLineChemSearchImmediately = () => {
  if (lineChemSearchDebounceTimer) {
    clearTimeout(lineChemSearchDebounceTimer);
  }
  lineChemDebouncedQuery.value = (lineChemSearchInput.value || '').trim().toLowerCase();
  isSearchingLineChems.value = false;
};

const clearLineChemSearch = () => {
  if (lineChemSearchDebounceTimer) {
    clearTimeout(lineChemSearchDebounceTimer);
  }
  lineChemSearchInput.value = '';
  lineChemDebouncedQuery.value = '';
  isSearchingLineChems.value = false;
};

const displayedLineChemicals = computed(() => {
  const query = lineChemDebouncedQuery.value;
  const allChems = chemicals.value || [];
  const selectedSet = new Set(lineForm.selectedChemicalIds || []);

  if (!query) {
    // Mode Default: Tampilkan maksimal 10 bahan
    // Prioritaskan bahan yang sudah terpilih agar tetap terlihat dan status centang tidak hilang dari pandangan
    const selectedList = allChems.filter(c => selectedSet.has(c.id));
    const unselectedList = allChems.filter(c => !selectedSet.has(c.id));
    
    // Tampilkan semua yang terpilih + unselected hingga total 10 bahan
    const needed = Math.max(0, 10 - selectedList.length);
    return [...selectedList, ...unselectedList.slice(0, needed)];
  }

  // Mode Pencarian: cari berdasarkan nama dagang, kode material, atau kategori
  return allChems.filter(c => {
    const matchName = c.name?.toLowerCase().includes(query);
    const matchCode = c.code?.toLowerCase().includes(query);
    const matchCat = c.category?.toLowerCase().includes(query);
    return matchName || matchCode || matchCat;
  });
});

const editLine = (line) => {
  clearLineChemSearch();
  editingLineId.value = line.id;
  lineForm.name = line.name;
  lineForm.slug = line.slug;
  lineForm.location = line.location || '';
  lineForm.selectedChemicalIds = getLineChemicalIds(line);
  isLineFormModalOpen.value = true;
};

const cancelEditLine = () => {
  clearLineChemSearch();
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

onUnmounted(() => {
  if (lineChemSearchDebounceTimer) {
    clearTimeout(lineChemSearchDebounceTimer);
  }
});
</script>

<template>
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
    <!-- Header Admin (GitHub Settings Style) -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-[#D0D7DE]">
      <div>
        <h1 class="text-xl font-bold text-[#1F2328] tracking-tight">
          Administrator
        </h1>
        <p class="text-xs text-[#656D76] mt-1">
          Pengelolaan master data bahan kimia, bagian produksi, dan pencetakan stiker label QR.
        </p>
      </div>

      <button 
        @click="loadData"
        class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] text-xs font-medium border border-[#D0D7DE] transition-colors self-start sm:self-auto shadow-xs"
      >
        <RefreshCw class="w-3.5 h-3.5" :class="{ 'animate-spin': loading }" />
        <span>Segarkan Data</span>
      </button>
    </div>

    <!-- Feedback Message Banner (Flat, No Glow) -->
    <div 
      v-if="statusMessage" 
      class="bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs p-3 rounded-md flex items-center justify-between"
    >
      <div class="flex items-center gap-2">
        <CheckCircle2 class="w-4 h-4 text-emerald-600 flex-shrink-0" />
        <span>{{ statusMessage }}</span>
      </div>
      <button @click="statusMessage = null" class="text-emerald-700 hover:text-emerald-900 text-xs underline font-mono">
        Tutup
      </button>
    </div>

    <div 
      v-if="errorMessage" 
      class="bg-red-50 border border-red-300 text-red-800 text-xs p-3 rounded-md flex items-center justify-between"
    >
      <div class="flex items-center gap-2">
        <AlertCircle class="w-4 h-4 text-red-600 flex-shrink-0" />
        <span>{{ errorMessage }}</span>
      </div>
      <button @click="errorMessage = null" class="text-red-700 hover:text-red-900 text-xs underline font-mono">
        Tutup
      </button>
    </div>

    <!-- PILIHAN MENU UTAMA ADMIN (Grid Ringkas & Scalable) -->
    <div v-if="!activeTab" class="space-y-4">
      <!-- Section Header Ringkas -->
      <div class="flex items-center justify-between pb-2.5 border-b border-[#D0D7DE]">
        <div>
          <h2 class="text-xs font-semibold uppercase tracking-wider text-[#656D76]">
            Menu Administrasi
          </h2>
          <p class="text-[11px] text-[#656D76] mt-0.5">
            Pilih modul untuk mengelola data operasional sistem.
          </p>
        </div>
        <div class="flex items-center gap-2">
          <span class="text-[11px] font-mono text-[#656D76] px-2 py-0.5 rounded bg-[#F6F8FA] border border-[#D0D7DE]">
            {{ adminModules.length }} Modul Aktif
          </span>
        </div>
      </div>

      <!-- Grid Modul Ringkas (Scalable untuk banyak menu kedepannya) -->
      <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <button
          v-for="mod in adminModules"
          :key="mod.id"
          type="button"
          @click="selectTab(mod.id)"
          class="group relative text-left bg-[#FFFFFF] border border-[#D0D7DE] hover:border-[#24338A] rounded-lg p-3.5 flex flex-col justify-between transition-all duration-150 hover:bg-[#F6F8FA] cursor-pointer shadow-xs"
        >
          <!-- Baris Atas: Icon & Badge Counter -->
          <div class="flex items-center justify-between mb-3">
            <div class="w-8 h-8 rounded-md bg-[#F6F8FA] border border-[#D0D7DE] group-hover:border-[#24338A] flex items-center justify-center text-[#24338A] transition-colors">
              <component :is="mod.icon" class="w-4 h-4" />
            </div>
            <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-[#F6F8FA] border border-[#D0D7DE] text-[#656D76]">
              {{ mod.badge }}
            </span>
          </div>

          <!-- Baris Bawah: Judul & Deskripsi Ringkas -->
          <div>
            <h3 class="text-xs font-bold text-[#1F2328] group-hover:text-[#24338A] transition-colors flex items-center justify-between">
              <span>{{ mod.title }}</span>
              <ChevronRight class="w-3.5 h-3.5 text-[#656D76] group-hover:text-[#24338A] group-hover:translate-x-0.5 transition-all flex-shrink-0 ml-1" />
            </h3>
            <p class="text-[11px] text-[#656D76] mt-1 leading-snug line-clamp-1">
              {{ mod.description }}
            </p>
          </div>
        </button>
      </div>
    </div>

    <!-- KONTEN MODUL TERPILIH (Lini Produksi atau Katalog Bahan Kimia) -->
    <div v-else class="space-y-6">
      <!-- Sub Navigation Bar (Kembali ke Pilihan Menu & Quick Switch) -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#D0D7DE]">
        <button
          @click="selectTab(null)"
          class="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] text-xs font-medium border border-[#D0D7DE] hover:border-[#8C959F] transition-colors self-start shadow-xs"
        >
          <ArrowLeft class="w-3.5 h-3.5 text-[#24338A]" />
          <span>Kembali ke Pilihan Menu</span>
        </button>

        <!-- Quick Switch Tab Pills -->
        <div class="flex items-center gap-2 flex-wrap">
          <button
            @click="selectTab('lines')"
            class="px-3 py-1.5 text-xs font-medium rounded-md border flex items-center gap-1.5 transition-colors"
            :class="activeTab === 'lines' 
              ? 'bg-[#24338A] border-[#24338A] text-white font-semibold shadow-xs' 
              : 'bg-[#FFFFFF] border-[#D0D7DE] text-[#656D76] hover:text-[#1F2328] hover:bg-[#F6F8FA]'"
          >
            <Layers class="w-3.5 h-3.5" />
            <span>Bagian Produksi ({{ productionLines.length }})</span>
          </button>

          <button
            @click="selectTab('chemicals')"
            class="px-3 py-1.5 text-xs font-medium rounded-md border flex items-center gap-1.5 transition-colors"
            :class="activeTab === 'chemicals' 
              ? 'bg-[#24338A] border-[#24338A] text-white font-semibold shadow-xs' 
              : 'bg-[#FFFFFF] border-[#D0D7DE] text-[#656D76] hover:text-[#1F2328] hover:bg-[#F6F8FA]'"
          >
            <Database class="w-3.5 h-3.5" />
            <span>Katalog Bahan ({{ chemicals.length }})</span>
          </button>

          <button
            @click="selectTab('raw-sds')"
            class="px-3 py-1.5 text-xs font-medium rounded-md border flex items-center gap-1.5 transition-colors"
            :class="activeTab === 'raw-sds' 
              ? 'bg-[#24338A] border-[#24338A] text-white font-semibold shadow-xs' 
              : 'bg-[#FFFFFF] border-[#D0D7DE] text-[#656D76] hover:text-[#1F2328] hover:bg-[#F6F8FA]'"
          >
            <FileUp class="w-3.5 h-3.5" />
            <span>SDS Mentah / Vendor ({{ rawSdsList.length }})</span>
          </button>

          <button
            @click="selectTab('suppliers')"
            class="px-3 py-1.5 text-xs font-medium rounded-md border flex items-center gap-1.5 transition-colors"
            :class="activeTab === 'suppliers' 
              ? 'bg-[#24338A] border-[#24338A] text-white font-semibold shadow-xs' 
              : 'bg-[#FFFFFF] border-[#D0D7DE] text-[#656D76] hover:text-[#1F2328] hover:bg-[#F6F8FA]'"
          >
            <Building2 class="w-3.5 h-3.5" />
            <span>Pemasok / Vendor ({{ suppliersList.length }})</span>
          </button>

          <button
            @click="selectTab('users')"
            class="px-3 py-1.5 text-xs font-medium rounded-md border flex items-center gap-1.5 transition-colors"
            :class="activeTab === 'users' 
              ? 'bg-[#24338A] border-[#24338A] text-white font-semibold shadow-xs' 
              : 'bg-[#FFFFFF] border-[#D0D7DE] text-[#656D76] hover:text-[#1F2328] hover:bg-[#F6F8FA]'"
          >
            <Users class="w-3.5 h-3.5" />
            <span>Pengguna ({{ usersList.length }})</span>
          </button>
        </div>
      </div>

      <!-- TAB 1: LINI PRODUKSI & CETAK LABEL -->
      <div v-if="activeTab === 'lines'" class="space-y-4">
        <!-- Header Daftar & Tombol Tambah -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="text-sm font-bold text-[#1F2328] flex items-center gap-1.5">
              <Printer class="w-4 h-4 text-[#656D76]" />
              <span>Daftar Bagian &amp; Cetak Lembar QR (Kertas A4)</span>
            </h2>
            <p class="text-xs text-[#656D76] mt-0.5">
              Pemetaan stasiun kerja produksi di lantai pabrik dan cetak stiker label QR fisik.
            </p>
          </div>
          <div class="flex items-center gap-2 self-start sm:self-auto">
            <span class="text-xs text-[#656D76] font-mono">
              {{ lineSearchQuery ? `${filteredProductionLines.length} / ${productionLines.length}` : productionLines.length }} Bagian
            </span>
            <button 
              type="button"
              @click="cancelEditLine(); isLineFormModalOpen = true"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#24338A] hover:bg-[#1B2773] text-white text-xs font-semibold transition-colors shadow-xs"
            >
              <PlusCircle class="w-3.5 h-3.5" />
              <span>Tambah Bagian</span>
            </button>
          </div>
        </div>

        <!-- Bilah Pencarian Bagian Produksi -->
        <div class="relative">
          <Search class="w-3.5 h-3.5 text-[#656D76] absolute left-3 top-1/2 -translate-y-1/2" />
          <input 
            v-model="lineSearchQuery"
            type="text"
            placeholder="Cari bagian produksi berdasarkan nama, slug URL, atau lokasi..."
            class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md pl-9 pr-3 py-1.5 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A] transition-colors"
          />
          <button 
            v-if="lineSearchQuery" 
            @click="lineSearchQuery = ''"
            class="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#656D76] hover:text-[#1F2328] font-mono"
          >
            ✕
          </button>
        </div>

        <!-- Daftar Lini (Grid Responsif Ringkas) -->
        <div v-if="filteredProductionLines.length > 0" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          <div 
            v-for="line in filteredProductionLines" 
            :key="line.id"
            class="bg-[#FFFFFF] border border-[#D0D7DE] hover:border-[#8C959F] rounded-lg p-3.5 flex flex-col justify-between transition-colors space-y-3 shadow-xs"
          >
            <div class="space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="text-[10px] font-mono text-[#656D76] bg-[#F6F8FA] border border-[#D0D7DE] px-1.5 py-0.5 rounded">
                  /line/{{ line.slug }}
                </span>
                <span class="text-[10px] font-mono text-[#1F2328] px-1.5 py-0.5 rounded bg-[#F6F8FA] border border-[#D0D7DE]">
                  {{ getLineChemicalCount(line) }} zat aktif
                </span>
              </div>
              <h3 class="text-sm font-bold text-[#1F2328] leading-snug">{{ line.name }}</h3>
              <p class="text-xs text-[#656D76] flex items-center gap-1.5 truncate">
                <MapPin class="w-3.5 h-3.5 text-[#656D76] flex-shrink-0" />
                <span class="truncate">{{ line.location || 'Area Produksi' }}</span>
              </p>
            </div>

            <div class="pt-2.5 border-t border-[#D0D7DE] flex items-center justify-between gap-1.5 flex-wrap">
              <router-link 
                :to="`/line/${line.slug}`"
                class="px-2.5 py-1 rounded bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] text-xs font-medium border border-[#D0D7DE] transition-colors"
              >
                Detail
              </router-link>
              <div class="flex items-center gap-1">
                <button 
                  @click="editLine(line)"
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] text-xs font-medium border border-[#D0D7DE] transition-colors"
                >
                  <Pencil class="w-3 h-3 text-[#656D76]" />
                  <span>Edit</span>
                </button>
                <button 
                  @click="promptDeleteLine(line)"
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#F6F8FA] hover:bg-red-50 text-[#656D76] hover:text-red-600 text-xs font-medium border border-[#D0D7DE] hover:border-red-300 transition-colors"
                  title="Hapus Bagian"
                >
                  <Trash2 class="w-3 h-3" />
                </button>
                <button 
                  @click="openPrintModal(line)"
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#24338A] text-xs font-semibold border border-[#D0D7DE] hover:border-[#24338A] transition-colors"
                  title="Cetak Dokumen QR Kertas A4"
                >
                  <Printer class="w-3 h-3 text-[#24338A]" />
                  <span>Cetak (A4)</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Empty State Lini -->
        <div v-else class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-md p-8 text-center space-y-2">
          <Layers class="w-8 h-8 mx-auto text-[#656D76]" />
          <p class="text-xs font-semibold text-[#1F2328]">
            {{ lineSearchQuery ? 'Tidak ada bagian produksi yang cocok dengan kata kunci pencarian.' : 'Belum ada bagian produksi yang terdaftar.' }}
          </p>
          <p class="text-[11px] text-[#656D76]">
            {{ lineSearchQuery ? 'Coba gunakan kata kunci lain seperti nama bagian atau gedung lokasi.' : 'Klik tombol "Tambah Bagian" di atas untuk membuat bagian pertama.' }}
          </p>
          <button 
            v-if="lineSearchQuery"
            type="button" 
            @click="lineSearchQuery = ''"
            class="inline-flex items-center gap-1 text-xs text-[#24338A] font-medium hover:underline pt-1"
          >
            Reset Pencarian
          </button>
        </div>
      </div>

    <!-- TAB 2: MASTER BAHAN KIMIA -->
    <div v-if="activeTab === 'chemicals'" class="space-y-4">
      <!-- Header Daftar & Tombol Tambah -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="text-sm font-bold text-[#1F2328] flex items-center gap-1.5">
            <Database class="w-4 h-4 text-[#656D76]" />
            <span>Katalog Bahan Kimia Terdaftar</span>
          </h2>
          <p class="text-xs text-[#656D76] mt-0.5">
            Kelola lembar keselamatan SDS Ready, piktogram bahaya GHS, APD, dan prosedur P3K darurat.
          </p>
        </div>
        <div class="flex items-center gap-2 self-start sm:self-auto">
          <span class="text-xs text-[#656D76] font-mono">
            {{ chemicalSearchQuery ? `${filteredChemicals.length} / ${chemicals.length}` : chemicals.length }} Bahan
          </span>
          <button 
            type="button"
            @click="cancelEditChemical(); isChemFormModalOpen = true"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#24338A] hover:bg-[#1B2773] text-white text-xs font-semibold transition-colors shadow-xs"
          >
            <PlusCircle class="w-3.5 h-3.5" />
            <span>Tambah Bahan</span>
          </button>
        </div>
      </div>

      <!-- Bilah Pencarian Bahan Kimia -->
      <div class="relative">
        <Search class="w-3.5 h-3.5 text-[#656D76] absolute left-3 top-1/2 -translate-y-1/2" />
        <input 
          v-model="chemicalSearchQuery"
          type="text"
          placeholder="Cari bahan berdasarkan nama, kode material, kategori, piktogram GHS, atau APD..."
          class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md pl-9 pr-3 py-1.5 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A] transition-colors"
        />
        <button 
          v-if="chemicalSearchQuery" 
          @click="chemicalSearchQuery = ''"
          class="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#656D76] hover:text-[#1F2328] font-mono"
        >
          ✕
        </button>
      </div>

      <!-- Daftar Bahan Kimia (Grid Responsif Ringkas) -->
      <div v-if="filteredChemicals.length > 0" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        <div 
          v-for="chem in filteredChemicals" 
          :key="chem.id"
          class="bg-[#FFFFFF] border border-[#D0D7DE] hover:border-[#8C959F] rounded-lg p-3.5 flex flex-col justify-between transition-colors space-y-3 shadow-xs"
        >
          <div class="space-y-2">
            <!-- Header Baris Atas: Kode & Kategori -->
            <div class="flex items-center justify-between gap-1.5 flex-wrap">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="text-[10px] font-mono font-bold text-[#24338A] bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded uppercase">
                  {{ chem.code }}
                </span>
                <span 
                  v-if="chem.composition && chem.composition.length > 1"
                  class="text-[9px] font-mono text-[#24338A] bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded font-medium"
                  :title="chem.composition.map(c => `${c.component_name || 'Senyawa'}: ${c.cas_number || '-'} (${c.percentage || '-'})`).join('\n')"
                >
                  {{ chem.composition.length }} Komponen CAS
                </span>
                <span 
                  v-else-if="chem.cas_number"
                  class="text-[9px] font-mono text-[#656D76] bg-[#F6F8FA] border border-[#D0D7DE] px-1.5 py-0.5 rounded"
                >
                  CAS: {{ chem.cas_number }}
                </span>
                <span 
                  v-if="chem.active_version"
                  :class="['text-[9px] font-mono px-1.5 py-0.5 rounded border font-semibold', chem.compliance?.badgeClass || 'bg-emerald-50 text-emerald-700 border-emerald-200']"
                >
                  v{{ chem.active_version.version_number }}
                </span>
              </div>
              <span class="text-[11px] text-[#656D76] truncate max-w-[150px]">
                {{ chem.category || 'Bahan Kimia' }}
              </span>
            </div>

            <!-- Nama Bahan Kimia -->
            <div>
              <h3 class="text-sm font-bold text-[#1F2328] leading-snug line-clamp-2" :title="chem.name">
                {{ chem.name }}
              </h3>
              <div v-if="chem.supplier_name" class="text-[11px] text-[#656D76] truncate mt-0.5">
                Pemasok: <span class="font-medium text-[#1F2328]">{{ chem.supplier_name }}</span>
              </div>
            </div>

            <!-- Warning Status Kepatuhan EHS (jika Prohibited atau Expired) -->
            <div v-if="isChemicalProhibited(chem)" class="px-2 py-1 bg-red-50 border border-red-200 rounded text-[10px] text-red-700 font-medium flex items-center gap-1.5">
              <Ban class="w-3 h-3 text-red-600 flex-shrink-0" />
              <span>Dilarang digunakan di lini kerja (EHS Blocked)</span>
            </div>
            <div v-else-if="chem.compliance_status === 'expired' || chem.compliance?.isExpired" class="px-2 py-1 bg-amber-50 border border-amber-200 rounded text-[10px] text-amber-800 font-medium flex items-center gap-1.5">
              <ShieldAlert class="w-3 h-3 text-amber-600 flex-shrink-0" />
              <span>Dokumen SDS Kedaluwarsa (Perlu Pembaruan Versi)</span>
            </div>

            <!-- Tautan SDS Raw Vendor (jika ada) -->
            <div v-if="chem.raw_sds_id || chem.raw_sds" class="pt-0.5">
              <span 
                class="text-[10px] font-mono text-[#24338A] bg-[#F6F8FA] border border-[#D0D7DE] px-1.5 py-0.5 rounded inline-flex items-center gap-1 max-w-full font-medium"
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
          <div class="pt-3 border-t border-[#D0D7DE] space-y-2 mt-auto">
            <!-- Baris 1: Dokumen & Riwayat Versi (Full Width Flex) -->
            <div class="flex items-center gap-2 w-full">
              <!-- Versi (Audit Trail) -->
              <button 
                type="button"
                @click="openVersionModal(chem)"
                class="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md bg-[#24338A] hover:bg-[#1B2773] text-white text-xs font-semibold transition-colors shadow-xs cursor-pointer"
                title="Kelola Riwayat Versi Dokumen SDS & Audit Trail"
              >
                <Clock class="w-3.5 h-3.5 flex-shrink-0" />
                <span>Versi ({{ chem.sds_versions?.length || 0 }})</span>
              </button>

              <!-- PDF Dokumen Ready -->
              <a 
                v-if="chem.pdf_url" 
                :href="chem.pdf_url" 
                target="_blank"
                class="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md bg-[#EAEFF2] hover:bg-[#D0D7DE] text-[#1F2328] text-xs font-semibold transition-colors shadow-xs cursor-pointer text-center"
                title="Buka Dokumen PDF Ready"
              >
                <FileText class="w-3.5 h-3.5 text-[#24338A] flex-shrink-0" />
                <span>PDF Ready</span>
              </a>

              <!-- PDF Dokumen Raw -->
              <button 
                v-if="getRawSdsPdf(chem)" 
                type="button"
                @click="openPdfPreview(getRawSdsPdf(chem), `Dokumen Raw Asal: ${chem.raw_sds?.title || getRawSdsTitle(chem.raw_sds_id)}`)"
                class="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md bg-blue-100 hover:bg-blue-200 text-[#24338A] text-xs font-semibold transition-colors shadow-xs cursor-pointer"
                title="Buka Dokumen PDF Raw Vendor"
              >
                <FileUp class="w-3.5 h-3.5 flex-shrink-0" />
                <span>SDS Raw</span>
              </button>
            </div>

            <!-- Baris 2: Tindakan Kepatuhan & Manajemen (Larang, Edit, Hapus - Full Width Grid 3 Kolom) -->
            <div class="grid grid-cols-3 gap-2 w-full">
              <!-- Tombol Larang (Disabled jika sudah berstatus Prohibited) -->
              <button 
                type="button"
                :disabled="isChemicalProhibited(chem)"
                @click="!isChemicalProhibited(chem) && promptToggleProhibited(chem)"
                class="w-full inline-flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-md text-xs font-semibold transition-colors shadow-xs"
                :class="isChemicalProhibited(chem)
                  ? 'bg-[#F6F8FA] border border-[#D0D7DE] text-[#8C959F] opacity-60 cursor-not-allowed select-none'
                  : 'bg-rose-100 hover:bg-rose-200 text-rose-800 cursor-pointer'"
                :title="isChemicalProhibited(chem) 
                  ? 'Bahan kimia ini sudah berstatus Prohibited (Terkunci sebagai dilarang). Buka menu Versi jika perlu meninjau riwayat.' 
                  : 'Blokir / Larang Penggunaan Bahan Ini (EHS)'"
              >
                <Ban class="w-3.5 h-3.5 flex-shrink-0" />
                <span>{{ isChemicalProhibited(chem) ? 'Dilarang' : 'Larang' }}</span>
              </button>

              <!-- Tombol Edit -->
              <button 
                type="button"
                @click="editChemical(chem)"
                class="w-full inline-flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-md bg-[#EAEFF2] hover:bg-[#D0D7DE] text-[#1F2328] text-xs font-semibold transition-colors shadow-xs cursor-pointer"
                title="Edit Data Bahan"
              >
                <Pencil class="w-3.5 h-3.5 text-[#656D76] flex-shrink-0" />
                <span>Edit</span>
              </button>

              <!-- Tombol Hapus -->
              <button 
                type="button"
                @click="promptDeleteChemical(chem)"
                class="w-full inline-flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-md bg-[#EAEFF2] hover:bg-rose-600 hover:text-white text-[#656D76] text-xs font-semibold transition-colors shadow-xs cursor-pointer"
                title="Hapus Bahan dari Katalog"
              >
                <Trash2 class="w-3.5 h-3.5 flex-shrink-0" />
                <span>Hapus</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Empty State Bahan Kimia -->
      <div v-else class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-md p-8 text-center space-y-2">
        <Database class="w-8 h-8 mx-auto text-[#656D76]" />
        <p class="text-xs font-semibold text-[#1F2328]">
          {{ chemicalSearchQuery ? 'Tidak ada bahan kimia yang cocok dengan kata kunci pencarian.' : 'Belum ada bahan kimia yang terdaftar.' }}
        </p>
        <p class="text-[11px] text-[#656D76]">
          {{ chemicalSearchQuery ? 'Coba gunakan kata kunci lain seperti nama bahan, kode material, atau kategori.' : 'Klik tombol "Tambah Bahan" di atas untuk menambahkan bahan pertama.' }}
        </p>
        <button 
          v-if="chemicalSearchQuery"
          type="button" 
          @click="chemicalSearchQuery = ''"
          class="inline-flex items-center gap-1 text-xs text-[#24338A] font-medium hover:underline pt-1"
        >
          Reset Pencarian
        </button>
      </div>
    </div>

      <!-- TAB 3: DOKUMEN SDS MENTAH (RAW VENDOR) -->
      <div v-if="activeTab === 'raw-sds'" class="space-y-4">
        <!-- Header Daftar & Tombol Tambah -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="text-sm font-bold text-[#1F2328] flex items-center gap-1.5">
              <FileUp class="w-4 h-4 text-[#656D76]" />
              <span>Arsip Dokumen SDS Mentah (Vendor / Pemasok)</span>
            </h2>
            <p class="text-xs text-[#656D76] mt-0.5">
              Dokumen SDS mentah dari supplier/vendor sebelum diterjemahkan ke format SDS internal PT Adis.
            </p>
          </div>
          <div class="flex items-center gap-2 self-start sm:self-auto">
            <span class="text-xs text-[#656D76] font-mono">
              {{ filteredRawSdsList.length }} / {{ rawSdsList.length }} Dokumen
            </span>
            <button 
              type="button"
              @click="cancelEditRawSds(); isRawSdsFormModalOpen = true"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#24338A] hover:bg-[#1B2773] text-white text-xs font-semibold transition-colors shadow-xs"
            >
              <PlusCircle class="w-3.5 h-3.5" />
              <span>Tambah SDS Mentah</span>
            </button>
          </div>
        </div>

        <!-- Bilah Pencarian Raw SDS -->
        <div class="relative">
          <Search class="w-3.5 h-3.5 text-[#656D76] absolute left-3 top-1/2 -translate-y-1/2" />
          <input 
            v-model="rawSearchQuery"
            type="text"
            placeholder="Cari dokumen SDS mentah berdasarkan judul atau deskripsi..."
            class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md pl-9 pr-3 py-1.5 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A] transition-colors"
          />
          <button 
            v-if="rawSearchQuery" 
            @click="rawSearchQuery = ''"
            class="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#656D76] hover:text-[#1F2328] font-mono"
          >
            ✕
          </button>
        </div>

        <!-- List Cards (Grid Responsif Ringkas) -->
        <div v-if="filteredRawSdsList.length > 0" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          <div 
            v-for="raw in filteredRawSdsList" 
            :key="raw.id"
            @click="openRawSdsDetail(raw)"
            class="bg-[#FFFFFF] border border-[#D0D7DE] hover:border-[#24338A] rounded-lg p-3.5 flex flex-col justify-between transition-all space-y-3 shadow-xs cursor-pointer group hover:shadow-sm"
          >
            <div class="space-y-2">
              <div class="flex items-center gap-2 flex-wrap justify-between">
                <span class="text-[10px] font-mono text-[#24338A] bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded font-medium">
                  SDS dari Vendor (Raw)
                </span>
                <span v-if="raw.pdf_url" class="text-[10px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded inline-flex items-center gap-1 font-medium">
                  <CheckCircle2 class="w-2.5 h-2.5 text-emerald-600" />
                  <span>PDF Tersimpan</span>
                </span>
              </div>

              <h3 class="text-sm font-bold text-[#1F2328] group-hover:text-[#24338A] leading-snug line-clamp-2 transition-colors" :title="raw.title">
                {{ raw.title }}
              </h3>

              <!-- Pemasok / Vendor Asal -->
              <div class="flex items-center gap-1.5 text-xs">
                <Building2 
                  class="w-3.5 h-3.5 flex-shrink-0" 
                  :class="(raw.supplier || getSupplierById(raw.supplier_id)) ? 'text-[#24338A]' : 'text-[#8C959F]'"
                />
                <span v-if="raw.supplier || getSupplierById(raw.supplier_id)" class="font-medium text-[#1F2328] truncate">
                  {{ (raw.supplier || getSupplierById(raw.supplier_id)).name }}
                  <span 
                    v-if="(raw.supplier || getSupplierById(raw.supplier_id)).code" 
                    class="text-[10px] font-mono text-[#24338A] bg-blue-50 border border-blue-200 px-1 py-0.5 rounded font-semibold uppercase ml-1"
                  >
                    {{ (raw.supplier || getSupplierById(raw.supplier_id)).code }}
                  </span>
                </span>
                <span v-else class="text-[#656D76] italic text-[11px]">
                  Tanpa Pemasok / Belum Ditautkan
                </span>
              </div>

              <p v-if="raw.description" class="text-xs text-[#1F2328] leading-relaxed line-clamp-2" :title="raw.description">
                {{ raw.description }}
              </p>
              <p v-else class="text-xs text-[#656D76] italic">
                Tidak ada catatan tambahan untuk dokumen ini.
              </p>

              <!-- Bahan Terkait Tag -->
              <div class="pt-1 text-[11px] text-[#656D76] font-mono flex items-center justify-between gap-1">
                <span>Bahan Terkait:</span>
                <span v-if="getLinkedChemicalsCount(raw.id) > 0" class="text-[#1F2328] font-medium truncate max-w-[160px]">
                  {{ getLinkedChemicalsCount(raw.id) }} zat
                </span>
                <span v-else class="text-[#656D76] italic">Belum ditautkan</span>
              </div>
            </div>

            <!-- Tombol Aksi Footer -->
            <div class="pt-2.5 border-t border-[#D0D7DE] flex items-center justify-between gap-1.5 flex-wrap">
              <button 
                v-if="raw.pdf_url"
                type="button"
                @click.stop="openPdfPreview(raw.pdf_url, raw.title)"
                class="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-50 hover:bg-blue-100 text-[#24338A] text-xs font-mono border border-blue-200 transition-colors font-medium"
                title="Buka Dokumen PDF Raw"
              >
                <FileUp class="w-3 h-3 text-[#24338A]" />
                <span>Lihat PDF</span>
              </button>
              <span v-else class="text-[10px] text-[#656D76] italic">Tanpa PDF</span>

              <div class="flex items-center gap-1">
                <button 
                  type="button"
                  @click.stop="editRawSds(raw)"
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] text-xs font-mono border border-[#D0D7DE] transition-colors"
                  title="Ubah dokumen SDS mentah ini"
                >
                  <Pencil class="w-3 h-3 text-[#656D76]" />
                  <span>Edit</span>
                </button>

                <button 
                  type="button"
                  @click.stop="promptDeleteRawSds(raw)"
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#F6F8FA] hover:bg-red-50 text-[#656D76] hover:text-red-600 text-xs font-mono border border-[#D0D7DE] hover:border-red-300 transition-colors"
                  title="Hapus dokumen SDS mentah ini"
                >
                  <Trash2 class="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Empty State -->
        <div v-else class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-md p-8 text-center space-y-2">
          <FileUp class="w-8 h-8 mx-auto text-[#656D76]" />
          <p class="text-xs font-semibold text-[#1F2328]">Tidak ada dokumen SDS mentah yang cocok.</p>
          <p class="text-[11px] text-[#656D76]">
            {{ rawSearchQuery ? 'Coba gunakan kata kunci pencarian yang berbeda.' : 'Klik tombol "Tambah SDS Mentah" di atas untuk mengunggah dokumen SDS mentah pertama dari vendor.' }}
          </p>
        </div>
      </div>

      <!-- TAB 4: KATALOG PEMASOK (VENDORS) -->
      <div v-if="activeTab === 'suppliers'" class="space-y-4">
        <!-- Header Daftar & Tombol Tambah -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="text-sm font-bold text-[#1F2328] flex items-center gap-1.5">
              <Building2 class="w-4 h-4 text-[#656D76]" />
              <span>Katalog Pemasok &amp; Produsen Bahan Kimia (Vendors)</span>
            </h2>
            <p class="text-xs text-[#656D76] mt-0.5">
              Kelola master vendor resmi pemasok material kimia, kode identifikasi, dan kontak darurat.
            </p>
          </div>
          <div class="flex items-center gap-2 self-start sm:self-auto">
            <span class="text-xs text-[#656D76] font-mono">
              {{ filteredSuppliers.length }} / {{ suppliersList.length }} Vendor
            </span>
            <button 
              type="button"
              @click="openAddSupplier(false)"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#24338A] hover:bg-[#1B2773] text-white text-xs font-semibold transition-colors shadow-xs"
            >
              <PlusCircle class="w-3.5 h-3.5" />
              <span>Tambah Pemasok</span>
            </button>
          </div>
        </div>

        <!-- Bilah Pencarian Pemasok -->
        <div class="relative">
          <Search class="w-3.5 h-3.5 text-[#656D76] absolute left-3 top-1/2 -translate-y-1/2" />
          <input 
            v-model="supplierSearchQuery"
            type="text"
            placeholder="Cari pemasok berdasarkan nama perusahaan, kode vendor, atau nomor kontak..."
            class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md pl-9 pr-3 py-1.5 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A] transition-colors"
          />
          <button 
            v-if="supplierSearchQuery" 
            @click="supplierSearchQuery = ''"
            class="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#656D76] hover:text-[#1F2328] font-mono"
          >
            ✕
          </button>
        </div>

        <!-- List Cards Pemasok -->
        <div v-if="filteredSuppliers.length > 0" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          <div 
            v-for="sup in filteredSuppliers" 
            :key="sup.id"
            class="bg-[#FFFFFF] border border-[#D0D7DE] hover:border-[#8C959F] rounded-lg p-3.5 flex flex-col justify-between transition-colors space-y-3 shadow-xs"
          >
            <div class="space-y-2">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <span v-if="sup.code" class="text-[10px] font-mono font-bold text-[#24338A] bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded uppercase">
                  {{ sup.code }}
                </span>
                <span v-else class="text-[10px] font-mono text-[#656D76] bg-[#F6F8FA] border border-[#D0D7DE] px-1.5 py-0.5 rounded">
                  Tanpa Kode
                </span>
                <div class="flex items-center gap-1.5 text-[10px] font-mono">
                  <span class="text-[#1F2328] px-1.5 py-0.5 rounded bg-[#F6F8FA] border border-[#D0D7DE]">
                    {{ getSupplierChemicalCount(sup) }} zat
                  </span>
                  <span class="text-[#24338A] px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 font-medium">
                    {{ getSupplierRawSdsCount(sup.id) }} SDS Mentah
                  </span>
                </div>
              </div>

              <h3 class="text-sm font-bold text-[#1F2328] leading-snug">{{ sup.name }}</h3>

              <div v-if="sup.contact_info" class="text-xs text-[#656D76] flex items-start gap-1.5">
                <Phone class="w-3.5 h-3.5 text-[#656D76] flex-shrink-0 mt-0.5" />
                <span class="line-clamp-2 leading-relaxed">{{ sup.contact_info }}</span>
              </div>
              <div v-else class="text-xs text-[#656D76] italic">
                Belum ada kontak darurat / teknis terdaftar.
              </div>
            </div>

            <!-- Footer Aksi Pemasok -->
            <div class="pt-2.5 border-t border-[#D0D7DE] flex items-center justify-end gap-1.5">
              <button 
                type="button"
                @click="openEditSupplier(sup)"
                class="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] text-xs font-medium border border-[#D0D7DE] transition-colors"
              >
                <Pencil class="w-3 h-3 text-[#656D76]" />
                <span>Edit</span>
              </button>
              <button 
                type="button"
                @click="promptDeleteSupplier(sup)"
                class="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#F6F8FA] hover:bg-red-50 text-[#656D76] hover:text-red-600 text-xs font-medium border border-[#D0D7DE] hover:border-red-300 transition-colors"
                title="Hapus Pemasok"
              >
                <Trash2 class="w-3 h-3" />
                <span>Hapus</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Empty State Pemasok -->
        <div v-else class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-md p-8 text-center space-y-2">
          <Building2 class="w-8 h-8 mx-auto text-[#656D76]" />
          <p class="text-xs font-semibold text-[#1F2328]">
            {{ supplierSearchQuery ? 'Tidak ada pemasok yang cocok dengan kata kunci pencarian.' : 'Belum ada pemasok atau vendor yang terdaftar.' }}
          </p>
          <p class="text-[11px] text-[#656D76]">
            {{ supplierSearchQuery ? 'Coba gunakan kata kunci lain seperti nama vendor atau kode.' : 'Klik tombol "Tambah Pemasok" di atas untuk mendaftarkan vendor pertama.' }}
          </p>
          <button 
            v-if="supplierSearchQuery"
            type="button" 
            @click="supplierSearchQuery = ''"
            class="inline-flex items-center gap-1 text-xs text-[#24338A] font-medium hover:underline pt-1"
          >
            Reset Pencarian
          </button>
        </div>
      </div>

      <!-- TAB 5: MANAJEMEN PENGGUNA (USERS) -->
      <div v-if="activeTab === 'users'" class="space-y-4">
        <!-- Header Daftar & Tombol Tambah Pengguna -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="text-sm font-bold text-[#1F2328] flex items-center gap-1.5">
              <Users class="w-4 h-4 text-[#656D76]" />
              <span>Manajemen Akun Administrator &amp; Petugas K3</span>
            </h2>
            <p class="text-xs text-[#656D76] mt-0.5">
              Kelola akun administrator resmi, perbarui profil, reset kata sandi, dan atur status akses operasional.
            </p>
          </div>
          <div class="flex items-center gap-2 self-start sm:self-auto">
            <span class="text-xs text-[#656D76] font-mono">
              {{ userSearchQuery ? `${filteredUsers.length} / ${usersList.length}` : usersList.length }} Akun
            </span>
            <button 
              type="button"
              @click="openAddUser"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#24338A] hover:bg-[#1B2773] text-white text-xs font-semibold transition-colors shadow-xs"
            >
              <UserPlus class="w-3.5 h-3.5" />
              <span>Tambah Akun Admin</span>
            </button>
          </div>
        </div>

        <!-- Bilah Pencarian Pengguna -->
        <div class="relative">
          <Search class="w-3.5 h-3.5 text-[#656D76] absolute left-3 top-1/2 -translate-y-1/2" />
          <input 
            v-model="userSearchQuery"
            type="text"
            placeholder="Cari akun berdasarkan nama lengkap, username, atau email..."
            class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md pl-9 pr-3 py-1.5 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A] transition-colors"
          />
          <button 
            v-if="userSearchQuery" 
            @click="userSearchQuery = ''"
            class="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#656D76] hover:text-[#1F2328] font-mono"
          >
            ✕
          </button>
        </div>

        <!-- Tabel Daftar Akun Pengguna (GitHub Light Data Table) -->
        <div v-if="filteredUsers.length > 0" class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-lg overflow-hidden shadow-xs">
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse text-xs">
              <thead>
                <tr class="bg-[#F6F8FA] border-b border-[#D0D7DE] text-[#656D76] font-semibold">
                  <th class="py-2.5 px-3.5">Pengguna / Username</th>
                  <th class="py-2.5 px-3.5">Nama Lengkap</th>
                  <th class="py-2.5 px-3.5">Email</th>
                  <th class="py-2.5 px-3.5">Peran</th>
                  <th class="py-2.5 px-3.5">Status Akun</th>
                  <th class="py-2.5 px-3.5">Terdaftar</th>
                  <th class="py-2.5 px-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#D0D7DE]">
                <tr 
                  v-for="user in filteredUsers" 
                  :key="user.id"
                  class="hover:bg-[#F6F8FA] transition-colors"
                  :class="{ 'bg-blue-50/30': user.id === currentUser?.id }"
                >
                  <!-- Username & Indicator Akun Anda -->
                  <td class="py-3 px-3.5">
                    <div class="flex items-center gap-2">
                      <div class="w-7 h-7 rounded-full bg-[#F6F8FA] border border-[#D0D7DE] flex items-center justify-center text-[#24338A] font-bold text-xs uppercase flex-shrink-0">
                        {{ (user.username || user.name || 'A').charAt(0) }}
                      </div>
                      <div>
                        <div class="font-mono font-bold text-[#1F2328] flex items-center gap-1.5">
                          <span>@{{ user.username }}</span>
                          <span 
                            v-if="user.id === currentUser?.id" 
                            class="text-[9px] font-sans font-semibold bg-[#24338A] text-white px-1.5 py-0.5 rounded"
                          >
                            Akun Anda
                          </span>
                        </div>
                      </div>
                    </div>
                  </td>

                  <!-- Nama Lengkap -->
                  <td class="py-3 px-3.5 font-medium text-[#1F2328]">
                    {{ user.name || '-' }}
                  </td>

                  <!-- Email -->
                  <td class="py-3 px-3.5 font-mono text-[#656D76]">
                    {{ user.email || '-' }}
                  </td>

                  <!-- Peran -->
                  <td class="py-3 px-3.5">
                    <span class="inline-flex items-center gap-1 text-[11px] font-semibold text-[#24338A] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                      <ShieldCheck class="w-3 h-3 text-[#24338A]" />
                      <span>Administrator</span>
                    </span>
                  </td>

                  <!-- Status Akun -->
                  <td class="py-3 px-3.5">
                    <button
                      type="button"
                      @click="toggleUserStatus(user)"
                      :disabled="user.id === currentUser?.id"
                      class="inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded border transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-80"
                      :class="user.is_active 
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100' 
                        : 'bg-gray-100 text-gray-600 border-gray-300 hover:bg-gray-200'"
                      :title="user.id === currentUser?.id ? 'Tidak dapat menonaktifkan akun sendiri' : (user.is_active ? 'Klik untuk menonaktifkan' : 'Klik untuk mengaktifkan')"
                    >
                      <span 
                        class="w-1.5 h-1.5 rounded-full" 
                        :class="user.is_active ? 'bg-emerald-600' : 'bg-gray-400'"
                      ></span>
                      <span>{{ user.is_active ? 'Aktif' : 'Nonaktif' }}</span>
                    </button>
                  </td>

                  <!-- Tanggal Terdaftar -->
                  <td class="py-3 px-3.5 text-[#656D76] font-mono">
                    {{ formatDate(user.created_at) }}
                  </td>

                  <!-- Aksi -->
                  <td class="py-3 px-3.5 text-right">
                    <div class="inline-flex items-center justify-end gap-1.5">
                      <button 
                        type="button"
                        @click="openEditUser(user)"
                        class="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] text-xs font-medium border border-[#D0D7DE] transition-colors"
                        title="Edit Profil &amp; Reset Password"
                      >
                        <Pencil class="w-3 h-3 text-[#656D76]" />
                        <span>Kelola</span>
                      </button>

                      <button 
                        type="button"
                        @click="promptDeleteUser(user)"
                        :disabled="user.id === currentUser?.id"
                        class="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#F6F8FA] hover:bg-red-50 text-[#656D76] hover:text-red-600 text-xs font-medium border border-[#D0D7DE] hover:border-red-300 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-[#F6F8FA] disabled:hover:text-[#656D76] disabled:hover:border-[#D0D7DE]"
                        :title="user.id === currentUser?.id ? 'Tidak dapat menghapus akun Anda sendiri' : 'Hapus Akun'"
                      >
                        <Trash2 class="w-3 h-3" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Empty State Pengguna -->
        <div v-else class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-md p-8 text-center space-y-2">
          <Users class="w-8 h-8 mx-auto text-[#656D76]" />
          <p class="text-xs font-semibold text-[#1F2328]">
            {{ userSearchQuery ? 'Tidak ada akun pengguna yang cocok dengan kata kunci pencarian.' : 'Belum ada akun administrator yang terdaftar.' }}
          </p>
          <p class="text-[11px] text-[#656D76]">
            {{ userSearchQuery ? 'Coba gunakan kata kunci lain seperti nama lengkap, username, atau email.' : 'Klik tombol "Tambah Akun Admin" di atas untuk mendaftarkan akun baru.' }}
          </p>
          <button 
            v-if="userSearchQuery" 
            type="button" 
            @click="userSearchQuery = ''"
            class="inline-flex items-center gap-1 text-xs text-[#24338A] font-medium hover:underline pt-1"
          >
            Reset Pencarian
          </button>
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
          <label class="block font-medium text-[#1F2328] mb-1">
            Nama Bagian <span class="text-[#24338A]">*</span>
          </label>
          <input 
            v-model="lineForm.name" 
            @input="generateSlug"
            type="text" 
            required 
            placeholder="misal: Assembling Line 2"
            class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-2 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A] transition-colors"
          />
        </div>

        <div>
          <label class="block font-medium text-[#1F2328] mb-1">
            URL Slug <span class="text-[#24338A]">*</span>
          </label>
          <div class="flex items-center bg-[#F6F8FA] border border-[#D0D7DE] rounded-md px-2.5 py-1.5 text-xs font-mono text-[#656D76]">
            <span>/line/</span>
            <input 
              v-model="lineForm.slug" 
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
            v-model="lineForm.location" 
            type="text" 
            placeholder="misal: Gedung A - Lantai 2"
            class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-2 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A] transition-colors"
          />
        </div>

        <!-- Pemetaan Checklist Bahan Kimia -->
        <div>
          <div class="flex items-center justify-between mb-1.5">
            <label class="block font-medium text-[#1F2328]">
              Petakan Bahan Kimia Aktif
            </label>
            <span class="text-[10px] font-mono text-[#656D76]">
              {{ lineForm.selectedChemicalIds.length }} Terpilih
            </span>
          </div>

          <!-- Bilah Pencarian Bahan Kimia dengan Debounce -->
          <div class="relative mb-2">
            <Search v-if="!isSearchingLineChems" class="w-3.5 h-3.5 text-[#656D76] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <RefreshCw v-else class="w-3.5 h-3.5 text-[#24338A] animate-spin absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input 
              :value="lineChemSearchInput"
              @input="onLineChemSearchInput($event.target.value)"
              @keydown.enter.prevent="applyLineChemSearchImmediately"
              type="text" 
              placeholder="Cari nama dagang, kode, atau kategori bahan..."
              class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md pl-8 pr-7 py-1.5 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A] transition-colors"
            />
            <button 
              v-if="lineChemSearchInput" 
              type="button"
              @click="clearLineChemSearch"
              class="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center text-xs text-[#656D76] hover:text-[#1F2328] font-mono rounded"
              title="Hapus pencarian"
            >
              ✕
            </button>
          </div>

          <!-- Daftar Bahan Kimia (Default 10 Bahan / Hasil Pencarian) -->
          <div class="max-h-48 overflow-y-auto space-y-1.5 p-2.5 bg-[#F6F8FA] rounded-md border border-[#D0D7DE]">
            <label 
              v-for="chem in displayedLineChemicals" 
              :key="chem.id"
              class="flex items-center gap-2 p-1.5 rounded hover:bg-[#FFFFFF] cursor-pointer select-none text-xs transition-colors"
              :class="{ 'bg-blue-50/70 border border-blue-200/60': lineForm.selectedChemicalIds.includes(chem.id) }"
            >
              <input 
                type="checkbox" 
                :value="chem.id" 
                v-model="lineForm.selectedChemicalIds"
                class="rounded border-[#D0D7DE] text-[#24338A] focus:ring-[#24338A] bg-[#FFFFFF]"
              />
              <div class="flex-1 truncate">
                <span class="font-medium text-[#1F2328]">{{ chem.name }}</span>
                <span class="text-[10px] text-[#656D76] font-mono ml-1.5">({{ chem.code }})</span>
                <span v-if="chem.category" class="text-[10px] text-[#656D76] ml-2 px-1.5 py-0.5 bg-[#FFFFFF] border border-[#D0D7DE] rounded">
                  {{ chem.category }}
                </span>
              </div>
            </label>

            <!-- State Belum Ada Master Bahan -->
            <div v-if="chemicals.length === 0" class="text-xs text-[#656D76] text-center py-2">
              Belum ada master bahan kimia.
            </div>

            <!-- State Hasil Pencarian Tidak Ditemukan -->
            <div v-else-if="displayedLineChemicals.length === 0" class="text-xs text-[#656D76] text-center py-3">
              Tidak ada bahan kimia yang cocok dengan "{{ lineChemSearchInput }}".
            </div>
          </div>

          <!-- Keterangan Status Tampilan (Default 10 vs Hasil Pencarian) -->
          <div class="flex items-center justify-between mt-1.5 text-[11px] text-[#656D76]">
            <span v-if="!lineChemDebouncedQuery">
              Menampilkan {{ displayedLineChemicals.length }} dari total {{ chemicals.length }} bahan (default 10).
            </span>
            <span v-else>
              Menampilkan {{ displayedLineChemicals.length }} bahan hasil pencarian.
            </span>
            <button 
              v-if="lineChemDebouncedQuery" 
              type="button" 
              @click="clearLineChemSearch"
              class="text-[#24338A] hover:underline font-medium text-[11px]"
            >
              Reset Pencarian
            </button>
          </div>
        </div>

        <div class="flex items-center gap-2 pt-3 border-t border-[#D0D7DE]">
          <button
            type="submit"
            :disabled="isSubmittingLine"
            class="flex-1 py-2 bg-[#24338A] hover:bg-[#1B2773] text-white font-semibold text-xs rounded-md transition-colors disabled:opacity-50 shadow-xs"
          >
            <span v-if="isSubmittingLine">Menyimpan...</span>
            <span v-else>{{ editingLineId ? 'Simpan Perubahan Bagian' : 'Simpan Bagian Produksi' }}</span>
          </button>
          <button
            type="button"
            @click="cancelEditLine"
            class="px-4 py-2 bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] text-xs font-medium rounded-md border border-[#D0D7DE] transition-colors"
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
      max-width="max-w-4xl lg:max-w-5xl"
      @close="cancelEditChemical"
    >
      <form @submit.prevent="submitChemical" class="space-y-4 text-xs">
        <div>
          <label class="block font-medium text-[#1F2328] mb-1">
            Nama Bahan Kimia <span class="text-[#24338A]">*</span>
          </label>
          <input 
            v-model="chemicalForm.name" 
            type="text" 
            required 
            placeholder="misal: PU Primer 800"
            class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-2 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A] transition-colors"
          />
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block font-medium text-[#1F2328] mb-1">
              Kode Produk Bahan Kimia <span class="text-[#24338A]">*</span>
            </label>
            <input 
              v-model="chemicalForm.code" 
              type="text" 
              required 
              placeholder="CHM-PU800"
              class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-2 text-xs font-mono uppercase text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A] transition-colors"
            />
          </div>
          <div>
            <label class="block font-medium text-[#1F2328] mb-1">
              Kategori
            </label>
            <input 
              v-model="chemicalForm.category" 
              type="text" 
              placeholder="Primer / Lem"
              class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-2 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A] transition-colors"
            />
          </div>
        </div>

        <!-- Metadata Kepatuhan EHS: Pemasok & SDS Mentah -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="block font-medium text-[#1F2328]">
                Pemasok / Produsen Bahan
              </label>
              <button
                type="button"
                @click="openAddSupplier(true)"
                class="text-[11px] text-[#24338A] hover:underline font-mono font-medium inline-flex items-center gap-0.5"
                title="Buka form pendaftaran vendor baru"
              >
                + Tambah Vendor Baru
              </button>
            </div>
            <select 
              v-model="chemicalForm.supplier_id"
              class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-2 text-xs text-[#1F2328] focus:outline-none focus:border-[#24338A] transition-colors"
            >
              <option :value="null">-- Tidak ditentukan (Pemasok Umum) --</option>
              <option v-for="sup in suppliersList" :key="sup.id" :value="sup.id">
                {{ sup.name }} {{ sup.code ? `(${sup.code})` : '' }}
              </option>
            </select>
            <p class="text-[10px] text-[#656D76] mt-0.5">Pilih vendor resmi terdaftar atau daftarkan baru.</p>
          </div>

          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="block font-medium text-[#1F2328]">
                Tautkan dengan SDS Vendor (Raw)
              </label>
              <button
                type="button"
                @click="isChemFormModalOpen = false; selectTab('raw-sds'); isRawSdsFormModalOpen = true;"
                class="text-[11px] text-[#24338A] hover:underline font-mono font-medium"
              >
                + Upload SDS Raw Baru
              </button>
            </div>
            <select 
              v-model="chemicalForm.raw_sds_id"
              class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-2 text-xs text-[#1F2328] focus:outline-none focus:border-[#24338A] transition-colors"
            >
              <option :value="null">-- Tidak ada tautan SDS Vendor (Raw) --</option>
              <option v-for="raw in rawSdsList" :key="raw.id" :value="raw.id">
                {{ raw.title }} {{ (raw.supplier || getSupplierById(raw.supplier_id)) ? `[Vendor: ${(raw.supplier || getSupplierById(raw.supplier_id)).name}]` : '' }} {{ raw.pdf_url ? '(PDF Ada)' : '' }}
              </option>
            </select>
            <p class="text-[10px] text-[#656D76] mt-0.5">Tautkan berkas SDS mentah dari vendor jika tersedia.</p>
          </div>
        </div>

        <!-- Bagian Input Dinamis: Informasi Komposisi Kimia (Multi-CAS) - Seksi 3 MSDS -->
        <div class="border border-[#D0D7DE] rounded-lg p-3 sm:p-4 bg-[#F6F8FA] space-y-3">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#D0D7DE] pb-2.5">
            <div>
              <div class="flex items-center gap-1.5 flex-wrap">
                <FlaskConical class="w-4 h-4 text-[#24338A]" />
                <label class="text-xs font-bold text-[#1F2328] uppercase tracking-wide">
                  Informasi Komposisi Kimia (Multi-CAS)
                </label>
                <span class="text-[10px] font-mono px-1.5 py-0.2 bg-[#FFFFFF] border border-[#D0D7DE] rounded text-[#656D76] font-medium">
                  Seksi 3 MSDS
                </span>
              </div>
              <p class="text-[11px] text-[#656D76] mt-0.5">
                Pilih radio button pada salah satu baris sebagai <strong>Zat Utama</strong>. Ketik <strong>Nomor CAS</strong> atau <strong>Nama Senyawa</strong> lalu klik <strong>Cari</strong> untuk auto-fill (*wajib diisi keduanya).
              </p>
            </div>
            <button
              type="button"
              @click="addCompositionRow"
              class="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-md bg-[#FFFFFF] hover:bg-[#EAEFF2] border border-[#D0D7DE] text-[#24338A] font-medium transition-colors shadow-2xs self-start sm:self-auto cursor-pointer"
            >
              <Plus class="w-3.5 h-3.5" />
              <span>Tambah Komponen Bahan</span>
            </button>
          </div>

          <!-- Repeater List (Maksimal 5 bahan terlihat, selebihnya overflow scroll) -->
          <div class="space-y-2.5 max-h-[480px] overflow-y-auto pr-1">
            <div 
              v-for="(row, idx) in chemicalForm.composition" 
              :key="idx"
              class="bg-[#FFFFFF] border rounded-md p-2.5 sm:p-3 space-y-2 shadow-2xs transition-colors"
              :class="[
                rowErrors[idx] ? 'border-rose-400 bg-rose-50/20' : 
                primaryCompIndex === idx ? 'border-[#24338A]/50 bg-blue-50/10' : 'border-[#D0D7DE]'
              ]"
            >
              <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-start">
                <!-- Nomor CAS + Radio Button Zat Utama -->
                <div class="sm:col-span-4 space-y-1">
                  <div class="flex items-center justify-between">
                    <label 
                      class="inline-flex items-center gap-1.5 cursor-pointer select-none group"
                      :title="primaryCompIndex === idx ? 'Komponen ini ditetapkan sebagai Zat Utama' : 'Klik untuk jadikan komponen ini sebagai Zat Utama'"
                    >
                      <input 
                        type="radio" 
                        name="primary_component_radio"
                        :value="idx" 
                        v-model="primaryCompIndex"
                        class="w-3.5 h-3.5 text-[#24338A] border-[#D0D7DE] focus:ring-[#24338A] cursor-pointer"
                      />
                      <span class="text-[11px] font-semibold text-[#1F2328] group-hover:text-[#24338A] transition-colors">
                        Nomor CAS <span class="text-rose-600">*</span>
                      </span>
                    </label>

                    <!-- Badge Zat Utama vs Urutan # -->
                    <span 
                      v-if="primaryCompIndex === idx" 
                      class="text-[9px] font-mono font-bold text-[#24338A] bg-blue-50 border border-blue-200 px-1.5 py-0.2 rounded uppercase inline-flex items-center gap-0.5"
                    >
                      <span>★ Zat Utama</span>
                    </span>
                    <span 
                      v-else 
                      @click="primaryCompIndex = idx"
                      class="text-[10px] font-mono text-[#656D76] hover:text-[#24338A] cursor-pointer"
                      title="Klik untuk jadikan Zat Utama"
                    >
                      #{{ idx + 1 }}
                    </span>
                  </div>
                  <input 
                    v-model="row.cas_number" 
                    type="text" 
                    placeholder="misal: 57-27-2"
                    @keydown.enter.prevent="lookupSmart(idx)"
                    @input="clearRowError(idx, 'cas')"
                    class="w-full bg-[#FFFFFF] border rounded-md px-2.5 py-1.5 text-xs font-mono text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A] transition-colors"
                    :class="rowErrors[idx]?.cas ? 'border-rose-500 bg-rose-50/50' : 'border-[#D0D7DE]'"
                  />
                </div>

                <!-- Nama Komponen Senyawa -->
                <div class="sm:col-span-4 space-y-1">
                  <label class="block text-[11px] font-semibold text-[#1F2328]">
                    Nama Komponen Senyawa <span class="text-rose-600">*</span>
                  </label>
                  <input 
                    v-model="row.component_name" 
                    type="text" 
                    placeholder="misal: Butanol / Morphine"
                    @keydown.enter.prevent="lookupSmart(idx)"
                    @input="clearRowError(idx, 'name')"
                    class="w-full bg-[#FFFFFF] border rounded-md px-2.5 py-1.5 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A] transition-colors"
                    :class="rowErrors[idx]?.name ? 'border-rose-500 bg-rose-50/50' : 'border-[#D0D7DE]'"
                  />
                </div>

                <!-- Persentase Konsentrasi -->
                <div class="sm:col-span-2 space-y-1">
                  <label class="block text-[11px] font-medium text-[#656D76]">
                    Konsentrasi
                  </label>
                  <input 
                    v-model="row.percentage" 
                    type="text" 
                    placeholder="10 - 20%"
                    class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-2.5 py-1.5 text-xs font-mono text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A] transition-colors"
                  />
                </div>

                <!-- Aksi: 1 Tombol Cari Tunggal + Tombol Hapus Baris -->
                <div class="sm:col-span-2 space-y-1">
                  <label class="block text-[11px] font-medium text-[#656D76] invisible sm:visible">
                    Aksi
                  </label>
                  <div class="flex items-center gap-1.5">
                    <button
                      type="button"
                      @click="lookupSmart(idx)"
                      :disabled="Boolean(casLookupLoading[idx])"
                      class="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-[#24338A] hover:bg-[#1B2773] text-white text-xs font-medium transition-colors disabled:opacity-50 cursor-pointer shadow-2xs"
                      title="Cari otomatis via PubChem berdasarkan CAS atau Nama yang diisi"
                    >
                      <Loader2 v-if="casLookupLoading[idx]" class="w-3.5 h-3.5 animate-spin" />
                      <Search v-else class="w-3.5 h-3.5" />
                      <span>{{ casLookupLoading[idx] ? 'Mencari...' : 'Cari' }}</span>
                    </button>
                    <button
                      type="button"
                      @click="removeCompositionRow(idx)"
                      class="p-1.5 rounded-md text-[#656D76] hover:text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200 transition-colors cursor-pointer flex-shrink-0"
                      title="Hapus baris komponen ini"
                    >
                      <Trash2 class="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <!-- Status Feedback Inline jika ada -->
              <div v-if="casLookupStatus[idx]" class="text-[10px] flex items-center gap-1.5 pt-0.5">
                <span 
                  :class="casLookupStatus[idx].type === 'success' 
                    ? 'text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded' 
                    : casLookupStatus[idx].type === 'warning'
                    ? 'text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded'
                    : 'text-red-700 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded'"
                >
                  {{ casLookupStatus[idx].text }}
                </span>
              </div>

              <!-- Peringatan Validasi Wajib Keduanya jika Salah Satu Kosong -->
              <div v-if="rowErrors[idx]" class="text-[10px] text-rose-600 font-medium flex items-center gap-1 pt-0.5">
                <span>⚠️ Komponen bahan belum lengkap: Nama Senyawa dan Nomor CAS wajib diisi keduanya. Jika tidak ditemukan di database, silakan ketik manual keduanya.</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Upload Dokumen PDF Ready -->
        <div>
          <label class="block font-medium text-[#1F2328] mb-1">
            File PDF SDS Bahan Kimia (Publish)
          </label>
          <div class="border border-dashed border-[#D0D7DE] hover:border-[#8C959F] rounded-md p-3 text-center transition-colors bg-[#F6F8FA]">
            <input 
              type="file" 
              accept="application/pdf" 
              id="pdf-upload"
              class="hidden" 
              @change="handlePdfFileSelect" 
            />
            <label for="pdf-upload" class="cursor-pointer block">
              <FileUp class="w-5 h-5 mx-auto text-[#656D76] mb-1" />
              <span class="block text-xs font-medium text-[#1F2328] truncate max-w-full">
                {{ chemicalForm.pdfFile ? chemicalForm.pdfFile.name : (editingChemicalId ? 'Ganti Berkas PDF Ready (Opsional)' : 'Pilih Berkas PDF Ready') }}
              </span>
            </label>
          </div>
          <span v-if="editingChemicalId" class="text-[10px] text-[#656D76] block mt-1">
            Kosongkan jika tidak ingin mengganti dokumen PDF saat ini.
          </span>
        </div>

        <!-- GHS Hazards Selection (9 Piktogram Regulasi Resmi) -->
        <div>
          <div class="flex items-center justify-between mb-1.5">
            <label class="block font-medium text-[#1F2328]">
              Piktogram Bahaya GHS (Standar Regulasi)
            </label>
            <span class="text-[11px] font-mono text-[#656D76]">
              {{ chemicalForm.ghs_symbols.length }} dipilih
            </span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 p-2.5 bg-[#F6F8FA] rounded-md border border-[#D0D7DE]">
            <label 
              v-for="hazard in GHS_LIST" 
              :key="hazard.key"
              class="flex items-center gap-2 p-1.5 rounded bg-[#FFFFFF] border border-[#D0D7DE] hover:border-[#8C959F] text-xs cursor-pointer transition-colors shadow-xs"
              :class="chemicalForm.ghs_symbols.includes(hazard.key) ? 'border-[#24338A] bg-[#EEF2FF]' : ''"
            >
              <input 
                type="checkbox" 
                :value="hazard.key" 
                v-model="chemicalForm.ghs_symbols"
                class="rounded border-[#D0D7DE] text-[#24338A] focus:ring-[#24338A] bg-[#FFFFFF] flex-shrink-0"
              />
              <img 
                :src="hazard.svg" 
                :alt="hazard.name" 
                class="w-4 h-4 object-contain flex-shrink-0" 
              />
              <div class="min-w-0 flex-1 truncate">
                <span class="text-[#1F2328] font-medium block truncate" :title="hazard.name">
                  {{ hazard.name }}
                </span>
                <span class="text-[10px] text-[#656D76] font-mono block">
                  {{ hazard.code }}
                </span>
              </div>
            </label>
          </div>
        </div>

        <!-- APD Selection (9 APD Standar Regulasi) -->
        <div>
          <div class="flex items-center justify-between mb-1.5">
            <label class="block font-medium text-[#1F2328]">
              Alat Pelindung Diri (APD)
            </label>
            <span class="text-[11px] font-mono text-[#656D76]">
              {{ chemicalForm.ppe_required.length }} dipilih
            </span>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5 p-2 bg-[#F6F8FA] rounded-md border border-[#D0D7DE]">
            <label 
              v-for="item in PPE_LIST" 
              :key="item.key"
              class="flex items-center gap-1.5 p-1.5 rounded hover:bg-[#FFFFFF] text-[11px] cursor-pointer transition-colors border border-transparent hover:border-[#D0D7DE]"
              :class="chemicalForm.ppe_required.includes(item.key) ? 'bg-[#FFFFFF] border-[#24338A] shadow-xs' : ''"
            >
              <input 
                type="checkbox" 
                :value="item.key" 
                v-model="chemicalForm.ppe_required"
                class="rounded border-[#D0D7DE] text-[#24338A] focus:ring-[#24338A] bg-[#FFFFFF] flex-shrink-0"
              />
              <span class="text-[#1F2328] font-medium truncate" :title="item.name">{{ item.name }}</span>
            </label>
          </div>
        </div>

        <!-- First Aid Details -->
        <div class="space-y-2 pt-2 border-t border-[#D0D7DE]">
          <label class="block font-medium text-[#1F2328]">
            Petunjuk Tanggap Darurat P3K
          </label>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <span class="text-[10px] text-[#656D76] font-mono mb-0.5 block">1. Tindakan Inhalasi (Pernapasan):</span>
              <textarea 
                v-model="chemicalForm.first_aid.inhalation"
                rows="2" 
                placeholder="Inhalasi..."
                class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md p-2 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A]"
              ></textarea>
            </div>
            <div>
              <span class="text-[10px] text-[#656D76] font-mono mb-0.5 block">2. Kontak Kulit:</span>
              <textarea 
                v-model="chemicalForm.first_aid.skin"
                rows="2" 
                placeholder="Kontak Kulit..."
                class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md p-2 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A]"
              ></textarea>
            </div>
            <div>
              <span class="text-[10px] text-[#656D76] font-mono mb-0.5 block">3. Kontak Mata:</span>
              <textarea 
                v-model="chemicalForm.first_aid.eyes"
                rows="2" 
                placeholder="Kontak Mata..."
                class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md p-2 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A]"
              ></textarea>
            </div>
            <div>
              <span class="text-[10px] text-[#656D76] font-mono mb-0.5 block">4. Tertelan (Ingestion):</span>
              <textarea 
                v-model="chemicalForm.first_aid.ingestion"
                rows="2" 
                placeholder="Tertelan..."
                class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md p-2 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A]"
              ></textarea>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-2 pt-3 border-t border-[#D0D7DE]">
          <button
            type="submit"
            :disabled="isSubmittingChemical"
            class="flex-1 py-2 bg-[#24338A] hover:bg-[#1B2773] text-white font-semibold text-xs rounded-md transition-colors disabled:opacity-50 shadow-xs"
          >
            <span v-if="isSubmittingChemical">Menyimpan...</span>
            <span v-else>{{ editingChemicalId ? 'Simpan Perubahan Bahan' : 'Simpan Master Bahan' }}</span>
          </button>
          <button
            type="button"
            @click="cancelEditChemical"
            class="px-4 py-2 bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] text-xs font-medium rounded-md border border-[#D0D7DE] transition-colors"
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
          <label class="block font-medium text-[#1F2328] mb-1">
            Judul Dokumen SDS Mentah <span class="text-[#24338A]">*</span>
          </label>
          <input 
            v-model="rawSdsForm.title" 
            type="text" 
            required 
            placeholder="misal: SDS Asli Dow Corning Adhesive 2024"
            class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-2 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A] transition-colors"
          />
        </div>

        <!-- Pemasok / Vendor Asal -->
        <div>
          <div class="flex items-center justify-between mb-1">
            <label class="block font-medium text-[#1F2328]">
              Pemasok / Vendor Asal (Opsional)
            </label>
            <button 
              type="button"
              @click="openAddSupplierForRaw"
              class="text-[11px] text-[#24338A] hover:underline font-mono font-medium"
            >
              + Tambah Pemasok Baru
            </button>
          </div>
          <select 
            v-model="rawSdsForm.supplier_id"
            class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-2 text-xs text-[#1F2328] focus:outline-none focus:border-[#24338A] transition-colors"
          >
            <option :value="null">-- Tidak Terikat / Pilih Pemasok Nanti --</option>
            <option v-for="sup in suppliersList" :key="sup.id" :value="sup.id">
              {{ sup.name }} {{ sup.code ? `(${sup.code})` : '' }}
            </option>
          </select>
          <p class="text-[10px] text-[#656D76] mt-0.5">
            Hubungkan dokumen ini ke pemasok resmi untuk riwayat kepatuhan dan kontak darurat.
          </p>
        </div>

        <div>
          <label class="block font-medium text-[#1F2328] mb-1">
            Deskripsi / Catatan Vendor (Free Text)
          </label>
          <textarea 
            v-model="rawSdsForm.description"
            rows="4" 
            placeholder="Nama distributor, pabrikan asal, batch spesifik, masa berlaku dokumen, atau catatan khusus dari supplier..."
            class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md p-2.5 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A] transition-colors leading-relaxed"
          ></textarea>
        </div>

        <!-- Upload Berkas PDF Raw -->
        <div>
          <label class="block font-medium text-[#1F2328] mb-1">
            Berkas PDF Asli dari Pemasok <span v-if="!editingRawSdsId" class="text-[#24338A]">*</span>
          </label>
          <div class="border border-dashed border-[#D0D7DE] hover:border-[#8C959F] rounded-md p-3 text-center transition-colors bg-[#F6F8FA]">
            <input 
              type="file" 
              accept="application/pdf" 
              id="raw-pdf-upload"
              class="hidden" 
              @change="handleRawPdfFileSelect" 
            />
            <label for="raw-pdf-upload" class="cursor-pointer block">
              <FileUp class="w-5 h-5 mx-auto text-[#656D76] mb-1" />
              <span class="block text-xs font-medium text-[#1F2328] truncate max-w-full">
                {{ rawSdsForm.pdfFile ? rawSdsForm.pdfFile.name : (editingRawSdsId ? 'Ganti Berkas PDF Raw (Opsional)' : 'Pilih Berkas PDF Mentah') }}
              </span>
            </label>
          </div>
          <span v-if="editingRawSdsId" class="text-[10px] text-[#656D76] block mt-1">
            Kosongkan jika tidak ingin mengganti berkas PDF yang sudah ada.
          </span>
        </div>

        <div class="flex items-center gap-2 pt-3 border-t border-[#D0D7DE]">
          <button
            type="submit"
            :disabled="isSubmittingRawSds"
            class="flex-1 py-2 bg-[#24338A] hover:bg-[#1B2773] text-white font-semibold text-xs rounded-md transition-colors disabled:opacity-50 shadow-xs"
          >
            <span v-if="isSubmittingRawSds">Menyimpan...</span>
            <span v-else>{{ editingRawSdsId ? 'Simpan Perubahan SDS Mentah' : 'Simpan SDS Mentah' }}</span>
          </button>
          <button
            type="button"
            @click="cancelEditRawSds"
            class="px-4 py-2 bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] text-xs font-medium rounded-md border border-[#D0D7DE] transition-colors"
          >
            Tutup
          </button>
        </div>
      </form>
    </FormModal>

    <!-- MODAL DETAIL DOKUMEN SDS RAW / VENDOR -->
    <FormModal 
      :is-open="isRawSdsDetailOpen"
      :title="selectedRawSdsDetail ? selectedRawSdsDetail.title : 'Detail Dokumen SDS Mentah'"
      subtitle="Arsip berkas asli dari perusahaan penyedia / vendor"
      :icon="FileText"
      max-width="max-w-2xl"
      @close="isRawSdsDetailOpen = false"
    >
      <div v-if="selectedRawSdsDetail" class="space-y-4 text-xs">
        <!-- Status & Meta Bar -->
        <div class="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-[#F6F8FA] border border-[#D0D7DE] rounded-md">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="text-[11px] font-mono text-[#24338A] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded font-medium">
              SDS dari Vendor (Raw)
            </span>
            <span v-if="selectedRawSdsDetail.pdf_url" class="text-[11px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded inline-flex items-center gap-1 font-medium">
              <CheckCircle2 class="w-3 h-3 text-emerald-600" />
              <span>Berkas PDF Tersimpan</span>
            </span>
            <span v-else class="text-[11px] font-mono text-[#656D76] bg-gray-100 border border-[#D0D7DE] px-2 py-0.5 rounded font-medium">
              Tanpa Berkas PDF
            </span>
          </div>

          <div v-if="selectedRawSdsDetail.created_at" class="text-[11px] text-[#656D76] font-mono">
            Ditambahkan: {{ formatDate(selectedRawSdsDetail.created_at) }}
          </div>
        </div>

        <!-- Pemasok / Vendor Terkait -->
        <div>
          <label class="block font-semibold text-[#1F2328] text-xs mb-1.5">
            Pemasok / Vendor Terkait
          </label>
          <div 
            v-if="selectedRawSdsDetail.supplier || getSupplierById(selectedRawSdsDetail.supplier_id)"
            class="p-3 bg-[#F6F8FA] border border-[#D0D7DE] rounded-md flex items-start justify-between gap-3"
          >
            <div class="space-y-1">
              <div class="flex items-center gap-2">
                <Building2 class="w-4 h-4 text-[#24338A] flex-shrink-0" />
                <span class="font-bold text-sm text-[#1F2328]">
                  {{ (selectedRawSdsDetail.supplier || getSupplierById(selectedRawSdsDetail.supplier_id)).name }}
                </span>
                <span 
                  v-if="(selectedRawSdsDetail.supplier || getSupplierById(selectedRawSdsDetail.supplier_id)).code"
                  class="text-[10px] font-mono text-[#24338A] bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded font-bold uppercase"
                >
                  {{ (selectedRawSdsDetail.supplier || getSupplierById(selectedRawSdsDetail.supplier_id)).code }}
                </span>
              </div>
              <div 
                v-if="(selectedRawSdsDetail.supplier || getSupplierById(selectedRawSdsDetail.supplier_id)).contact_info"
                class="text-xs text-[#656D76] flex items-center gap-1.5 pt-0.5"
              >
                <Phone class="w-3.5 h-3.5 text-[#656D76]" />
                <span>{{ (selectedRawSdsDetail.supplier || getSupplierById(selectedRawSdsDetail.supplier_id)).contact_info }}</span>
              </div>
            </div>
            <button 
              type="button"
              @click="editRawSds(selectedRawSdsDetail); isRawSdsDetailOpen = false;"
              class="text-xs text-[#24338A] hover:underline font-mono"
            >
              Ubah
            </button>
          </div>
          <div 
            v-else
            class="p-3 bg-[#F6F8FA] border border-dashed border-[#D0D7DE] rounded-md flex items-center justify-between gap-2"
          >
            <div class="flex items-center gap-2 text-xs text-[#656D76]">
              <Building2 class="w-4 h-4 text-[#8C959F]" />
              <span>Dokumen SDS mentah ini belum dihubungkan ke pemasok/vendor manapun.</span>
            </div>
            <button 
              type="button"
              @click="editRawSds(selectedRawSdsDetail); isRawSdsDetailOpen = false;"
              class="px-2.5 py-1 rounded bg-[#FFFFFF] border border-[#D0D7DE] hover:border-[#8C959F] text-[#1F2328] text-xs font-medium transition-colors"
            >
              Hubungkan Pemasok
            </button>
          </div>
        </div>

        <!-- Judul & Deskripsi Vendor -->
        <div class="space-y-1.5">
          <label class="block font-semibold text-[#1F2328] text-xs">
            Deskripsi / Catatan Vendor
          </label>
          <div class="p-3 bg-[#FFFFFF] border border-[#D0D7DE] rounded-md text-[#1F2328] whitespace-pre-wrap leading-relaxed text-xs min-h-[60px]">
            {{ selectedRawSdsDetail.description || 'Tidak ada catatan tambahan untuk dokumen ini.' }}
          </div>
        </div>

        <!-- Berkas PDF Action -->
        <div>
          <label class="block font-semibold text-[#1F2328] text-xs mb-1.5">
            Dokumen Berkas Asli
          </label>
          <div v-if="selectedRawSdsDetail.pdf_url" class="flex items-center justify-between p-3 bg-blue-50/50 border border-blue-200 rounded-md">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="w-8 h-8 rounded bg-blue-100 flex items-center justify-center text-[#24338A] flex-shrink-0">
                <FileText class="w-4 h-4" />
              </div>
              <div class="min-w-0">
                <span class="font-medium text-[#1F2328] block truncate text-xs">{{ selectedRawSdsDetail.title }}</span>
                <span class="text-[10px] text-[#656D76] block truncate">Klik untuk membuka pratinjau dokumen langsung</span>
              </div>
            </div>
            <button
              type="button"
              @click="openPdfPreview(selectedRawSdsDetail.pdf_url, selectedRawSdsDetail.title)"
              class="px-3 py-1.5 rounded bg-[#24338A] hover:bg-[#1B2773] text-white text-xs font-medium inline-flex items-center gap-1.5 flex-shrink-0 transition-colors shadow-xs"
            >
              <FileUp class="w-3.5 h-3.5" />
              <span>Buka Pratinjau PDF</span>
            </button>
          </div>
          <div v-else class="p-3 bg-[#F6F8FA] border border-[#D0D7DE] rounded-md text-[#656D76] italic text-xs">
            Belum ada berkas PDF yang diunggah untuk dokumen SDS mentah ini.
          </div>
        </div>

        <!-- Bahan Kimia Terkait (Publish / SDS Ready) -->
        <div>
          <div class="flex items-center justify-between mb-1.5">
            <label class="block font-semibold text-[#1F2328] text-xs">
              Bahan Kimia Terkait (SDS Publish)
            </label>
            <span class="text-[11px] font-mono text-[#656D76]">
              {{ getLinkedChemicals(selectedRawSdsDetail.id).length }} bahan
            </span>
          </div>

          <div v-if="getLinkedChemicals(selectedRawSdsDetail.id).length > 0" class="space-y-2 max-h-48 overflow-y-auto p-1">
            <div 
              v-for="chem in getLinkedChemicals(selectedRawSdsDetail.id)" 
              :key="chem.id"
              class="flex items-center justify-between p-2.5 bg-[#F6F8FA] border border-[#D0D7DE] rounded-md hover:border-[#8C959F] transition-colors"
            >
              <div class="space-y-1 min-w-0 flex-1 pr-2">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="font-bold text-xs text-[#1F2328]">{{ chem.name }}</span>
                  <span class="text-[10px] font-mono text-[#656D76] bg-[#FFFFFF] border border-[#D0D7DE] px-1.5 py-0.5 rounded">{{ chem.code }}</span>
                  <span v-if="chem.category" class="text-[10px] text-[#656D76] bg-[#FFFFFF] border border-[#D0D7DE] px-1.5 py-0.5 rounded">{{ chem.category }}</span>
                </div>
                <!-- Piktogram GHS mini -->
                <div v-if="chem.ghs_symbols && chem.ghs_symbols.length > 0" class="flex flex-wrap gap-1 pt-0.5">
                  <GhsBadge 
                    v-for="sym in chem.ghs_symbols" 
                    :key="sym" 
                    :symbol-key="sym" 
                    size="compact" 
                  />
                </div>
              </div>

              <router-link
                :to="`/chemical/${chem.id}`"
                class="px-2.5 py-1 bg-[#FFFFFF] hover:bg-[#EAEFF2] text-[#24338A] border border-[#D0D7DE] hover:border-[#24338A] rounded text-[11px] font-medium flex-shrink-0 transition-colors inline-flex items-center gap-1"
                title="Buka Halaman Detail Bahan"
              >
                <span>Lihat Detail</span>
                <ChevronRight class="w-3 h-3" />
              </router-link>
            </div>
          </div>
          <div v-else class="p-3 bg-[#F6F8FA] border border-[#D0D7DE] rounded-md text-[#656D76] italic text-xs text-center">
            Belum ada bahan kimia katalog (SDS Publish) yang ditautkan ke dokumen mentah ini.
          </div>
        </div>

        <!-- Tombol Aksi Modal Footer -->
        <div class="flex items-center justify-end gap-2 pt-3 border-t border-[#D0D7DE]">
          <button
            type="button"
            @click="editRawSds(selectedRawSdsDetail); isRawSdsDetailOpen = false;"
            class="px-3 py-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] text-xs font-medium border border-[#D0D7DE] inline-flex items-center gap-1.5 transition-colors"
          >
            <Pencil class="w-3.5 h-3.5 text-[#656D76]" />
            <span>Edit Dokumen</span>
          </button>
          <button
            type="button"
            @click="isRawSdsDetailOpen = false"
            class="px-4 py-1.5 bg-[#24338A] hover:bg-[#1B2773] text-white text-xs font-semibold rounded-md transition-colors shadow-xs"
          >
            Tutup
          </button>
        </div>
      </div>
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

    <!-- Modal Riwayat Versi & Siklus Hidup Dokumen SDS -->
    <VersionHistoryModal 
      :is-open="isVersionModalOpen"
      :chemical="selectedChemicalForVersions"
      :raw-sds-list="rawSdsList"
      @close="isVersionModalOpen = false"
      @updated="loadData"
      @preview-pdf="openPdfPreview"
    />

    <!-- Modal Form Tambah / Edit Pemasok (Vendor) -->
    <SupplierModal 
      :is-open="isSupplierModalOpen"
      :supplier-to-edit="supplierToEdit"
      @close="onSupplierModalClose"
      @saved="onSupplierSaved"
    />

    <!-- Modal Konfirmasi Hapus Pemasok -->
    <ConfirmModal 
      :is-open="isDeleteSupplierConfirmOpen"
      title="Hapus Pemasok"
      message="Apakah Anda yakin ingin menghapus data pemasok ini? Referensi vendor pada master bahan kimia terkait akan dikosongkan."
      :item-name="supplierToDelete ? `${supplierToDelete.name} (${supplierToDelete.code || '-'})` : ''"
      confirm-text="Hapus Pemasok"
      cancel-text="Batal"
      variant="danger"
      :is-loading="isDeletingSupplier"
      @confirm="confirmDeleteSupplier"
      @close="isDeleteSupplierConfirmOpen = false"
    />

    <!-- Modal Konfirmasi Larang Bahan Kimia -->
    <ConfirmModal 
      :is-open="isProhibitConfirmOpen"
      title="Konfirmasi Pelarangan Bahan Kimia"
      message="Apakah Anda yakin ingin MELARANG (Prohibited) penggunaan bahan kimia ini di pabrik? Dokumen keselamatan akan dikunci sebagai terlarang, peringatan bahaya aktif di lini kerja, dan bahan tidak boleh digunakan."
      :item-name="chemicalToToggleProhibit ? `${chemicalToToggleProhibit.name} (${chemicalToToggleProhibit.code})` : ''"
      confirm-text="Ya, Tetapkan Larangan (Prohibited)"
      cancel-text="Batal"
      variant="danger"
      :is-loading="isTogglingProhibit"
      @confirm="confirmToggleProhibited"
      @close="isProhibitConfirmOpen = false"
    />

    <!-- Modal Konfirmasi Hapus Akun Pengguna -->
    <ConfirmModal 
      :is-open="isDeleteUserConfirmOpen"
      title="Hapus Akun Administrator"
      message="Apakah Anda yakin ingin menghapus akun administrator ini? Akun yang dihapus tidak akan dapat masuk kembali ke dalam sistem Q-SDS."
      :item-name="userToDelete ? `${userToDelete.name || userToDelete.username} (@${userToDelete.username})` : ''"
      confirm-text="Hapus Akun"
      cancel-text="Batal"
      variant="danger"
      :is-loading="isDeletingUser"
      @confirm="confirmDeleteUser"
      @close="isDeleteUserConfirmOpen = false"
    />

    <!-- Modal Form Tambah / Edit Pengguna -->
    <UserModal 
      :is-open="isUserModalOpen"
      :user-to-edit="userToEdit"
      :current-user-id="currentUser?.id"
      @close="isUserModalOpen = false"
      @saved="onUserSaved"
    />
  </div>
</template>
