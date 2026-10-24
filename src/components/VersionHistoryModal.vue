<script setup>
import { ref, reactive, computed, watch, onMounted, onUnmounted } from 'vue';
import { 
  msdsService, 
  formatComplianceDate, 
  formatComplianceDateTime,
  sortAuditTrailVersions,
  isExpired, 
  isNearExpiry, 
  isProhibited 
} from '../lib/supabase';
import { 
  X, 
  Plus, 
  Clock, 
  FileText, 
  FileUp, 
  ShieldCheck, 
  ShieldAlert, 
  Calendar, 
  AlertTriangle, 
  Check, 
  Trash2, 
  UploadCloud,
  Layers,
  ChevronDown,
  Info,
  UserCheck,
  History,
  ArrowDownUp,
  Ban
} from 'lucide-vue-next';
import ConfirmModal from './ConfirmModal.vue';
import { showToast } from '../lib/toast-service';

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false
  },
  chemical: {
    type: Object,
    default: null
  },
  rawSdsList: {
    type: Array,
    default: () => []
  },
  readOnly: {
    type: Boolean,
    default: false
  }
});

const emit = defineEmits(['close', 'updated', 'preview-pdf']);

// State Versi & Pengurutan Audit Trail
const versions = ref([]);
const loading = ref(false);
const errorMessage = ref(null);
const successMessage = ref(null);

// Mode urut audit trail: 'lifecycle' (Draft -> Approved -> Prohibited) | 'chronological' | 'latest'
const sortMode = ref('lifecycle');

const sortedDisplayVersions = computed(() => {
  return sortAuditTrailVersions(versions.value, sortMode.value);
});

// Form State Terbitkan Versi Baru
const showNewVersionForm = ref(false);
const isSubmitting = ref(false);
const pdfSourceMode = ref('upload'); // 'upload' | 'raw_sds'

const newVersionForm = reactive({
  version_number: '',
  effective_date: '',
  expiry_date: '',
  status: 'approved',
  pic: 'Tim EHS PT Adis',
  notes: '',
  raw_sds_id: null,
  pdfFile: null
});

// Menghitung tanggal 3 tahun ke depan secara otomatis
const setAutoExpiryDate = () => {
  const baseDate = newVersionForm.effective_date ? new Date(newVersionForm.effective_date) : new Date();
  if (!isNaN(baseDate.getTime())) {
    baseDate.setFullYear(baseDate.getFullYear() + 3);
    newVersionForm.expiry_date = baseDate.toISOString().split('T')[0];
  }
};

// Hitung nomor versi yang disarankan
const calculateNextVersionNumber = (existingVersions) => {
  if (!existingVersions || existingVersions.length === 0) return '1.0';

  // Cari versi tertinggi
  let maxMajor = 1;
  let maxMinor = 0;

  existingVersions.forEach(v => {
    const parts = String(v.version_number || '').split('.').map(p => parseInt(p, 10));
    if (!isNaN(parts[0])) {
      if (parts[0] > maxMajor) {
        maxMajor = parts[0];
        maxMinor = parts[1] || 0;
      } else if (parts[0] === maxMajor && (parts[1] || 0) > maxMinor) {
        maxMinor = parts[1] || 0;
      }
    }
  });

  return `${maxMajor + 1}.0`;
};

// Reset form
const resetNewVersionForm = () => {
  const today = new Date().toISOString().split('T')[0];
  newVersionForm.version_number = calculateNextVersionNumber(versions.value);
  newVersionForm.effective_date = today;
  newVersionForm.status = 'approved';
  newVersionForm.pic = 'Tim EHS PT Adis';
  newVersionForm.notes = '';
  newVersionForm.raw_sds_id = null;
  newVersionForm.pdfFile = null;
  pdfSourceMode.value = 'upload';
  setAutoExpiryDate();
};

// Fetch riwayat versi saat modal dibuka
const loadVersions = async () => {
  if (!props.chemical?.id) return;

  loading.value = true;
  errorMessage.value = null;
  successMessage.value = null;

  try {
    const { data, error } = await msdsService.getChemicalVersions(props.chemical.id);
    if (error) throw error;
    versions.value = data || [];
    resetNewVersionForm();
  } catch (err) {
    console.error('Error loading versions:', err);
    errorMessage.value = 'Gagal memuat riwayat versi dokumen.';
  } finally {
    loading.value = false;
  }
};

watch(() => props.isOpen, (newVal) => {
  if (newVal) {
    showNewVersionForm.value = false;
    loadVersions();
  }
});

watch(() => newVersionForm.effective_date, () => {
  if (!newVersionForm.expiry_date) {
    setAutoExpiryDate();
  }
});

const handleFileSelect = (event) => {
  const file = event.target.files?.[0];
  if (file) {
    newVersionForm.pdfFile = file;
  }
};

// Submit Versi Baru
const submitNewVersion = async () => {
  if (!newVersionForm.version_number) {
    alert('Nomor versi wajib diisi.');
    return;
  }

  isSubmitting.value = true;
  errorMessage.value = null;
  successMessage.value = null;

  try {
    let resolvedPdfUrl = null;
    let fileToUpload = null;

    if (pdfSourceMode.value === 'raw_sds' && newVersionForm.raw_sds_id) {
      const selectedRaw = props.rawSdsList.find(r => r.id === newVersionForm.raw_sds_id);
      if (selectedRaw?.pdf_url) {
        resolvedPdfUrl = selectedRaw.pdf_url;
      }
    } else if (newVersionForm.pdfFile) {
      fileToUpload = newVersionForm.pdfFile;
    } else {
      // Fallback ke PDF aktif sebelumnya jika ada
      resolvedPdfUrl = props.chemical.active_version?.pdf_url || props.chemical.pdf_url || '/sample-msds.pdf';
    }

    const payload = {
      chemical_id: props.chemical.id,
      raw_sds_id: newVersionForm.raw_sds_id || null,
      version_number: newVersionForm.version_number,
      effective_date: newVersionForm.effective_date || new Date().toISOString().split('T')[0],
      expiry_date: newVersionForm.expiry_date || null,
      status: newVersionForm.status,
      pdf_url: resolvedPdfUrl,
      pic: newVersionForm.pic || 'Tim EHS PT Adis',
      notes: newVersionForm.notes || `Revisi versi ${newVersionForm.version_number}`
    };

    const { error } = await msdsService.createSdsVersion(payload, fileToUpload);
    if (error) throw error;

    successMessage.value = `Versi dokumen ${newVersionForm.version_number} berhasil diterbitkan!`;
    showToast({
      type: 'success',
      title: 'Versi Baru Diterbitkan',
      message: `Versi ${newVersionForm.version_number} berhasil diterbitkan untuk "${props.chemical?.name}".`,
      duration: 4500
    });
    showNewVersionForm.value = false;
    await loadVersions();
    emit('updated');
  } catch (err) {
    console.error('Error submitting new version:', err);
    errorMessage.value = err.message || 'Gagal menerbitkan versi dokumen baru.';
  } finally {
    isSubmitting.value = false;
  }
};

// State Modal Konfirmasi Prohibited & Hapus Versi
const isProhibitModalOpen = ref(false);
const versionToProhibit = ref(null);
const isUpdatingStatus = ref(false);

const isDeleteModalOpen = ref(false);
const versionToDelete = ref(null);
const isDeletingVersion = ref(false);

// State Dropdown Menu Aksi Status
const activeDropdownVersionId = ref(null);

const toggleStatusDropdown = (verId) => {
  activeDropdownVersionId.value = activeDropdownVersionId.value === verId ? null : verId;
};

const handleSelectStatus = (ver, targetStatus) => {
  activeDropdownVersionId.value = null;
  if (targetStatus === 'prohibited') {
    promptSetVersionStatus(ver, 'prohibited');
  } else {
    updateVersionStatus(ver, targetStatus);
  }
};

const handleDocumentClick = () => {
  activeDropdownVersionId.value = null;
};

onMounted(() => {
  window.addEventListener('click', handleDocumentClick);
});

onUnmounted(() => {
  window.removeEventListener('click', handleDocumentClick);
});

const promptSetVersionStatus = (version, newStatus) => {
  if (newStatus === 'prohibited') {
    versionToProhibit.value = version;
    isProhibitModalOpen.value = true;
  } else {
    updateVersionStatus(version, newStatus);
  }
};

const confirmProhibitVersion = async () => {
  if (!versionToProhibit.value) return;
  const ver = versionToProhibit.value;
  isUpdatingStatus.value = true;
  errorMessage.value = null;
  successMessage.value = null;

  try {
    const { error } = await msdsService.updateSdsVersion(ver.id, {
      chemical_id: props.chemical.id,
      status: 'prohibited',
      pdf_url: ver.pdf_url,
      pic: 'Tim EHS PT Adis'
    });

    if (error) throw error;

    successMessage.value = `Status versi ${ver.version_number} diubah menjadi PROHIBITED (Dilarang)`;
    showToast({
      type: 'error',
      title: 'Versi SDS Dilarang (Prohibited)',
      message: `Versi ${ver.version_number} untuk bahan "${props.chemical?.name}" telah ditetapkan sebagai Prohibited (Dilarang).`,
      duration: 5000
    });

    isProhibitModalOpen.value = false;
    versionToProhibit.value = null;
    await loadVersions();
    emit('updated');
  } catch (err) {
    console.error('Error updating version status:', err);
    errorMessage.value = 'Gagal memperbarui status versi.';
    showToast({
      type: 'error',
      title: 'Gagal Mengubah Status',
      message: err.message || 'Terjadi kesalahan sistem.'
    });
  } finally {
    isUpdatingStatus.value = false;
  }
};

// Aksi Cepat Ubah Status Versi (Approved / Archived)
const updateVersionStatus = async (version, newStatus) => {
  if (version.status === newStatus) return;

  loading.value = true;
  errorMessage.value = null;
  successMessage.value = null;

  try {
    const { error } = await msdsService.updateSdsVersion(version.id, {
      chemical_id: props.chemical.id,
      status: newStatus,
      pdf_url: version.pdf_url,
      pic: 'Tim EHS PT Adis'
    });

    if (error) throw error;

    successMessage.value = `Status versi ${version.version_number} diubah menjadi ${newStatus.toUpperCase()}`;
    showToast({
      type: newStatus === 'approved' ? 'success' : 'info',
      title: `Status Versi: ${newStatus.toUpperCase()}`,
      message: `Versi ${version.version_number} untuk "${props.chemical?.name}" diperbarui menjadi ${newStatus.toUpperCase()}.`,
      duration: 4500
    });
    await loadVersions();
    emit('updated');
  } catch (err) {
    console.error('Error updating version status:', err);
    errorMessage.value = 'Gagal memperbarui status versi.';
    showToast({
      type: 'error',
      title: 'Gagal Mengubah Status',
      message: err.message || 'Terjadi kesalahan sistem.'
    });
  } finally {
    loading.value = false;
  }
};

// Prompt Hapus Versi dengan ConfirmModal
const promptDeleteVersion = (version) => {
  if (versions.value.length <= 1) {
    showToast({
      type: 'warning',
      title: 'Peringatan Audit Trail',
      message: 'Tidak dapat menghapus satu-satunya versi dokumen. Minimal harus ada 1 catatan versi.'
    });
    return;
  }
  versionToDelete.value = version;
  isDeleteModalOpen.value = true;
};

const confirmDeleteVersion = async () => {
  if (!versionToDelete.value) return;
  const ver = versionToDelete.value;
  isDeletingVersion.value = true;
  errorMessage.value = null;

  try {
    const { error } = await msdsService.deleteSdsVersion(ver.id);
    if (error) throw error;

    successMessage.value = `Versi ${ver.version_number} berhasil dihapus.`;
    showToast({
      type: 'success',
      title: 'Versi Dokumen Dihapus',
      message: `Versi ${ver.version_number} telah dihapus dari jejak audit.`,
      duration: 4500
    });

    isDeleteModalOpen.value = false;
    versionToDelete.value = null;
    await loadVersions();
    emit('updated');
  } catch (err) {
    console.error('Error deleting version:', err);
    errorMessage.value = 'Gagal menghapus versi dokumen.';
    showToast({
      type: 'error',
      title: 'Gagal Menghapus Versi',
      message: err.message || 'Terjadi kesalahan sistem saat menghapus versi.'
    });
  } finally {
    isDeletingVersion.value = false;
  }
};

// Status Badge Styling Helper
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
    case 'draft': return 'Draft';
    case 'archived': return 'Archived (Arsip)';
    default: return status;
  }
};
</script>

<template>
  <Teleport to="body">
    <div 
      v-if="isOpen && chemical" 
      class="fixed inset-0 z-50 overflow-y-auto bg-black/40 flex items-start justify-center p-3 sm:p-6 pt-[4vh] sm:pt-[6vh]"
    >
      <div 
        class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-lg w-full max-w-4xl overflow-hidden text-[#1F2328] shadow-lg flex flex-col max-h-[90vh]"
        role="dialog"
        aria-modal="true"
      >
        <!-- 1. HEADER MODAL -->
        <div class="bg-[#FFFFFF] px-4 sm:px-6 py-3.5 border-b border-[#D0D7DE] flex items-center justify-between flex-shrink-0">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-8 h-8 rounded-md bg-[#F6F8FA] border border-[#D0D7DE] flex items-center justify-center text-[#24338A] flex-shrink-0">
              <Clock class="w-4 h-4" />
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="text-xs font-mono font-bold text-[#24338A] bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded uppercase">
                  {{ chemical.code }}
                </span>
                <span v-if="chemical.cas_number" class="text-[11px] font-mono text-[#656D76] bg-[#F6F8FA] border border-[#D0D7DE] px-1.5 py-0.5 rounded">
                  CAS: {{ chemical.cas_number }}
                </span>
                <span v-if="chemical.supplier_name" class="text-[11px] text-[#656D76] bg-[#F6F8FA] border border-[#D0D7DE] px-1.5 py-0.5 rounded">
                  {{ chemical.supplier_name }}
                </span>
                <span v-if="readOnly" class="text-[10px] font-mono text-[#656D76] bg-[#F6F8FA] border border-[#D0D7DE] px-1.5 py-0.5 rounded flex items-center gap-1">
                  <ShieldCheck class="w-3 h-3 text-emerald-600" />
                  <span>Mode Karyawan (View-Only)</span>
                </span>
              </div>
              <h3 class="font-bold text-base text-[#1F2328] tracking-tight truncate mt-0.5">
                Riwayat Versi & Audit Trail: {{ chemical.name }}
              </h3>
            </div>
          </div>

          <button 
            type="button"
            @click="emit('close')"
            class="p-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#656D76] hover:text-[#1F2328] border border-[#D0D7DE] transition-colors flex-shrink-0 ml-3"
            aria-label="Tutup"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <!-- 2. SUB-BAR INFO & AKSI UTAMA -->
        <div class="bg-[#F6F8FA] px-4 sm:px-6 py-2.5 border-b border-[#D0D7DE] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 flex-shrink-0">
          <div class="flex items-center gap-2 text-xs text-[#656D76] flex-wrap">
            <span>Total <strong>{{ versions.length }}</strong> iterasi revisi terdata</span>
            <!-- <span class="text-[#D0D7DE]">&bull;</span> -->
            <!-- <span class="text-emerald-700">Versi aktif disajikan ke pekerja di lini produksi</span> -->
          </div>

          <button 
            v-if="!readOnly"
            type="button"
            @click="showNewVersionForm = !showNewVersionForm; if (showNewVersionForm) resetNewVersionForm();"
            class="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-[#24338A] hover:bg-[#1B2773] text-white text-xs font-semibold transition-colors shadow-xs self-start sm:self-auto"
          >
            <Plus class="w-3.5 h-3.5" />
            <span>{{ showNewVersionForm ? 'Tutup Formulir Revisi' : 'Terbitkan Versi Baru' }}</span>
          </button>
        </div>

        <!-- NOTIFIKASI SUKSES / ERROR -->
        <div v-if="successMessage" class="bg-emerald-50 border-b border-emerald-200 px-4 sm:px-6 py-2 text-xs text-emerald-800 flex items-center justify-between">
          <span>{{ successMessage }}</span>
          <button @click="successMessage = null" class="font-mono text-xs">✕</button>
        </div>
        <div v-if="errorMessage" class="bg-rose-50 border-b border-rose-200 px-4 sm:px-6 py-2 text-xs text-rose-800 flex items-center justify-between">
          <span>{{ errorMessage }}</span>
          <button @click="errorMessage = null" class="font-mono text-xs">✕</button>
        </div>

        <!-- 3. BODY MODAL (SCROLLABLE) -->
        <div class="overflow-y-auto flex-1 p-4 sm:p-6 space-y-5 bg-[#FFFFFF]">
          
          <!-- FORM TERBITKAN VERSI BARU (COLLAPSIBLE) -->
          <div 
            v-if="showNewVersionForm"
            class="bg-[#F6F8FA] border border-[#D0D7DE] rounded-lg p-4 sm:p-5 space-y-4"
          >
            <div class="flex items-center justify-between border-b border-[#D0D7DE] pb-2.5">
              <div class="flex items-center gap-2">
                <UploadCloud class="w-4 h-4 text-[#24338A]" />
                <h4 class="text-xs font-bold text-[#1F2328] uppercase tracking-wider">
                  Formulir Penerbitan Dokumen SDS Versi Baru
                </h4>
              </div>
              <span class="text-[10px] text-[#656D76]">
                Pembaruan siklus 3 tahunan & audit EHS
              </span>
            </div>

            <form @submit.prevent="submitNewVersion" class="space-y-3.5 text-xs">
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <!-- Nomor Versi -->
                <div>
                  <label class="block font-semibold text-[#1F2328] mb-1">
                    Nomor Versi <span class="text-[#24338A]">*</span>
                  </label>
                  <input 
                    v-model="newVersionForm.version_number"
                    type="text"
                    required
                    placeholder="misal: 2.0 atau 1.1"
                    class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-2 text-xs font-mono text-[#1F2328] focus:outline-none focus:border-[#24338A]"
                  />
                  <p class="text-[10px] text-[#656D76] mt-0.5">Disarankan melanjutkan penomoran standar semantik.</p>
                </div>

                <!-- Status Regulasi Dokumen -->
                <div>
                  <label class="block font-semibold text-[#1F2328] mb-1">
                    Status Kepatuhan Dokumen <span class="text-[#24338A]">*</span>
                  </label>
                  <select 
                    v-model="newVersionForm.status"
                    class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-2 text-xs text-[#1F2328] focus:outline-none focus:border-[#24338A]"
                  >
                    <option value="approved">Approved (Disetujui Resmi untuk Lini)</option>
                    <option value="draft">Draft (Sedang Ditinjau Tim EHS)</option>
                    <option value="prohibited">Prohibited (Dilarang Digunakan Pabrik)</option>
                    <option value="archived">Archived (Diarsipkan / Tidak Berlaku)</option>
                  </select>
                  <p class="text-[10px] text-[#656D76] mt-0.5">Versi Approved otomatis menjadi dokumen aktif di lini.</p>
                </div>
              </div>

              <!-- Petugas Penanggung Jawab (PIC) -->
              <div>
                <label class="block font-semibold text-[#1F2328] mb-1">
                  Petugas Penanggung Jawab (PIC) <span class="text-[#24338A]">*</span>
                </label>
                <div class="relative">
                  <input 
                    v-model="newVersionForm.pic"
                    type="text"
                    required
                    placeholder="misal: Bpk. Ahmad Fauzi (Spv EHS) / Sdr. Budi Santoso (Procurement)"
                    class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md pl-8 pr-3 py-2 text-xs text-[#1F2328] focus:outline-none focus:border-[#24338A]"
                  />
                  <UserCheck class="w-4 h-4 text-[#656D76] absolute left-2.5 top-2.5" />
                </div>
                <p class="text-[10px] text-[#656D76] mt-0.5">Nama dan jabatan petugas yang memverifikasi atau menerbitkan revisi.</p>
              </div>

              <!-- Tanggal Efektif & Kedaluwarsa -->
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label class="block font-semibold text-[#1F2328] mb-1">
                    Tanggal Efektif / Rilis <span class="text-[#24338A]">*</span>
                  </label>
                  <input 
                    v-model="newVersionForm.effective_date"
                    type="date"
                    required
                    class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-2 text-xs text-[#1F2328] focus:outline-none focus:border-[#24338A]"
                  />
                </div>

                <div>
                  <div class="flex items-center justify-between mb-1">
                    <label class="block font-semibold text-[#1F2328]">
                      Batas Waktu Tinjau / Kedaluwarsa
                    </label>
                    <button 
                      type="button" 
                      @click="setAutoExpiryDate"
                      class="text-[10px] text-[#24338A] hover:underline font-mono"
                    >
                      +3 Tahun Otomatis
                    </button>
                  </div>
                  <input 
                    v-model="newVersionForm.expiry_date"
                    type="date"
                    class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-2 text-xs text-[#1F2328] focus:outline-none focus:border-[#24338A]"
                  />
                  <p class="text-[10px] text-[#656D76] mt-0.5">Siklus audit tinjauan berkala 3 tahun standar industri.</p>
                </div>
              </div>

              <!-- Sumber Berkas PDF Dokumen -->
              <div class="space-y-2">
                <label class="block font-semibold text-[#1F2328]">
                  Sumber Berkas Dokumen PDF Resmi
                </label>
                
                <div class="flex items-center gap-4">
                  <label class="inline-flex items-center gap-1.5 cursor-pointer">
                    <input 
                      type="radio" 
                      value="upload" 
                      v-model="pdfSourceMode"
                      class="text-[#24338A] focus:ring-[#24338A]"
                    />
                    <span>Unggah Berkas PDF Baru</span>
                  </label>

                  <label class="inline-flex items-center gap-1.5 cursor-pointer">
                    <input 
                      type="radio" 
                      value="raw_sds" 
                      v-model="pdfSourceMode"
                      class="text-[#24338A] focus:ring-[#24338A]"
                    />
                    <span>Gunakan dari Arsip SDS Raw Vendor</span>
                  </label>
                </div>

                <!-- Input Upload -->
                <div v-if="pdfSourceMode === 'upload'" class="pt-1">
                  <input 
                    type="file"
                    accept="application/pdf"
                    @change="handleFileSelect"
                    class="block w-full text-xs text-[#656D76] file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-[#D0D7DE] file:text-xs file:font-semibold file:bg-[#FFFFFF] file:text-[#1F2328] hover:file:bg-[#EAEFF2] cursor-pointer"
                  />
                </div>

                <!-- Input Pilihan Raw SDS -->
                <div v-else class="pt-1">
                  <select 
                    v-model="newVersionForm.raw_sds_id"
                    class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-2 text-xs text-[#1F2328] focus:outline-none focus:border-[#24338A]"
                  >
                    <option :value="null">-- Pilih Berkas SDS Mentah Pemasok --</option>
                    <option v-for="raw in rawSdsList" :key="raw.id" :value="raw.id">
                      {{ raw.title }} {{ raw.supplier ? `[Vendor: ${raw.supplier.name}]` : '' }} {{ raw.pdf_url ? '(PDF Terlampir)' : '' }}
                    </option>
                  </select>
                </div>
              </div>

              <!-- Catatan Perubahan -->
              <div>
                <label class="block font-semibold text-[#1F2328] mb-1">
                  Catatan Revisi / Rangkuman Perubahan
                </label>
                <textarea 
                  v-model="newVersionForm.notes"
                  rows="2"
                  placeholder="misal: Pembaruan komposisi pelarut dan perpanjangan sertifikasi keselamatan dari pemasok."
                  class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-2 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A]"
                ></textarea>
              </div>

              <!-- Auto-archive notice -->
              <div v-if="newVersionForm.status === 'approved'" class="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded p-2 flex items-center gap-1.5">
                <Check class="w-3.5 h-3.5 flex-shrink-0" />
                <span>Saat versi ini disetujui (Approved), versi lama yang sebelumnya aktif akan otomatis diarsipkan (Archived).</span>
              </div>

              <!-- Tombol Simpan Form -->
              <div class="flex items-center gap-2 pt-2">
                <button 
                  type="submit"
                  :disabled="isSubmitting"
                  class="px-4 py-2 rounded-md bg-[#24338A] hover:bg-[#1B2773] text-white text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  <span v-if="isSubmitting">Menerbitkan Versi...</span>
                  <span v-else>Terbitkan & Simpan Versi</span>
                </button>
                <button 
                  type="button"
                  @click="showNewVersionForm = false"
                  class="px-3 py-2 rounded-md bg-[#FFFFFF] hover:bg-[#EAEFF2] border border-[#D0D7DE] text-[#1F2328] text-xs font-medium transition-colors"
                >
                  Batal
                </button>
              </div>
            </form>
          </div>

          <!-- TABEL DAFTAR RIWAYAT VERSI DOKUMEN (AUDIT TRAIL) -->
          <div class="space-y-3">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2 border-b border-[#D0D7DE]">
              <div>
                <h4 class="text-xs font-bold text-[#1F2328] uppercase tracking-wider flex items-center gap-1.5">
                  <History class="w-3.5 h-3.5 text-[#24338A]" />
                  <span>Jejak Riwayat Perubahan Dokumen (Audit Trail)</span>
                </h4>
                <p class="text-[11px] text-[#656D76] mt-0.5">
                  Detail perubahan pada dokumen SDS untuk bahan kimia ini.
                </p>
              </div>

              <!-- Pilihan Urutan Tampilan Audit Trail -->
              <div class="flex items-center gap-1 bg-[#F6F8FA] p-1 rounded-md border border-[#D0D7DE] self-start sm:self-auto flex-wrap">
                <button 
                  type="button"
                  @click="sortMode = 'lifecycle'"
                  :class="['px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer', sortMode === 'lifecycle' ? 'bg-[#24338A] text-white shadow-xs' : 'text-[#656D76] hover:text-[#1F2328] hover:bg-[#EAEFF2]']"
                  title="Urutkan alur siklus dokumen: Mulai dari Draft, Approved, hingga Dilarang (Prohibited)"
                >
                  Siklus: Draft &rarr; Approved &rarr; Dilarang
                </button>
                <button 
                  type="button"
                  @click="sortMode = 'chronological'"
                  :class="['px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer', sortMode === 'chronological' ? 'bg-[#24338A] text-white shadow-xs' : 'text-[#656D76] hover:text-[#1F2328] hover:bg-[#EAEFF2]']"
                  title="Urutkan kronologis dari tanggal terlama ke terbaru"
                >
                  Waktu (Awal &rarr; Akhir)
                </button>
                <button 
                  type="button"
                  @click="sortMode = 'latest'"
                  :class="['px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer', sortMode === 'latest' ? 'bg-[#24338A] text-white shadow-xs' : 'text-[#656D76] hover:text-[#1F2328] hover:bg-[#EAEFF2]']"
                  title="Urutkan dari versi terbaru di atas"
                >
                  Terbaru di Atas
                </button>
              </div>
            </div>

            <div class="border border-[#D0D7DE] rounded-lg overflow-x-auto bg-[#FFFFFF] min-h-[200px]">
              <div v-if="loading" class="py-8 text-center text-xs text-[#656D76]">
                Memuat riwayat versi dokumen...
              </div>

              <div v-else-if="versions.length === 0" class="py-8 text-center text-xs text-[#656D76] italic">
                Belum ada catatan riwayat versi dokumen.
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
                    <th class="py-2.5 px-3 font-semibold text-center">Dokumen</th>
                    <th v-if="!readOnly" class="py-2.5 px-3 font-semibold text-right">Aksi Kelola</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[#D0D7DE]">
                  <tr 
                    v-for="(ver, idx) in sortedDisplayVersions" 
                    :key="ver.id"
                    class="hover:bg-[#F6F8FA] transition-colors"
                  >
                    <!-- Kolom Tahap / Versi -->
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
                          title="Versi resmi aktif yang sedang disajikan di lantai produksi"
                        >
                          AKTIF
                        </span>
                      </div>
                    </td>

                    <!-- Kolom Status -->
                    <td class="py-3 px-3 whitespace-nowrap">
                      <span 
                        :class="['text-[11px] font-mono px-2 py-0.5 rounded border font-semibold inline-block', getStatusBadgeClass(ver.status)]"
                      >
                        {{ getStatusLabel(ver.status) }}
                      </span>
                    </td>

                    <!-- Kolom Tanggal & Waktu Lengkap -->
                    <td class="py-3 px-3 text-[#1F2328] whitespace-nowrap font-mono text-[11px]">
                      <div class="flex items-center gap-1">
                        <Clock class="w-3 h-3 text-[#656D76] flex-shrink-0" />
                        <span>{{ formatComplianceDateTime(ver.created_at || ver.effective_date) }}</span>
                      </div>
                    </td>

                    <!-- Kolom Petugas (PIC) -->
                    <td class="py-3 px-3 text-[#1F2328] whitespace-nowrap font-medium text-xs">
                      <div class="flex items-center gap-1.5">
                        <UserCheck class="w-3.5 h-3.5 text-[#24338A] flex-shrink-0" />
                        <span>{{ ver.pic || 'Tim EHS PT Adis' }}</span>
                      </div>
                    </td>

                    <!-- Kolom Batas Tinjau / Expiry -->
                    <td class="py-3 px-3 whitespace-nowrap font-mono text-[11px]">
                      <span 
                        :class="[
                          isExpired(ver) ? 'text-rose-600 font-bold' : isNearExpiry(ver) ? 'text-amber-700 font-bold' : 'text-[#656D76]'
                        ]"
                      >
                        {{ formatComplianceDate(ver.expiry_date) }}
                      </span>
                    </td>

                    <!-- Kolom Catatan -->
                    <td class="py-3 px-3 text-[#656D76] max-w-xs truncate text-xs" :title="ver.notes">
                      {{ ver.notes || '-' }}
                    </td>

                    <!-- Kolom Dokumen PDF -->
                    <td class="py-3 px-3 text-center whitespace-nowrap">
                      <button 
                        v-if="ver.pdf_url"
                        type="button"
                        @click="emit('preview-pdf', ver.pdf_url, `${chemical.name} (v${ver.version_number})`)"
                        class="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#24338A] border border-[#D0D7DE] font-mono text-[11px] font-medium transition-colors shadow-2xs"
                        title="Buka dokumen PDF versi ini"
                      >
                        <FileText class="w-3 h-3" />
                        <span>Lihat PDF</span>
                      </button>
                      <span v-else class="text-[10px] text-[#656D76] italic font-mono">-</span>
                    </td>

                    <!-- Kolom Aksi Admin (Kelola) -->
                    <td v-if="!readOnly" class="py-3 px-3 text-right whitespace-nowrap">
                      <div class="flex items-center justify-end gap-1.5">
                        <!-- Dropdown Cepat Ubah Status (Vertikal, No Overflow) -->
                        <div class="relative inline-block text-left">
                          <button 
                            type="button"
                            @click.stop="toggleStatusDropdown(ver.id)"
                            class="px-2 py-1 rounded bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] border border-[#D0D7DE] text-[11px] font-medium transition-colors inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span>Status</span>
                            <ChevronDown 
                              class="w-3 h-3 text-[#656D76] transition-transform duration-150" 
                              :class="{ 'rotate-180': activeDropdownVersionId === ver.id }"
                            />
                          </button>
                          
                          <div 
                            v-if="activeDropdownVersionId === ver.id"
                            :class="[
                              'flex flex-col absolute right-0 w-44 bg-[#FFFFFF] border border-[#D0D7DE] rounded-md shadow-xl z-50 py-1 text-left text-xs whitespace-normal',
                              idx >= 1 && idx === sortedDisplayVersions.length - 1 ? 'bottom-full mb-1' : 'top-full mt-1'
                            ]"
                            @click.stop
                          >
                            <button 
                              v-if="ver.status !== 'approved'"
                              type="button"
                              @click="handleSelectStatus(ver, 'approved')"
                              class="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-emerald-50 text-emerald-700 font-medium transition-colors text-xs whitespace-nowrap cursor-pointer"
                            >
                              <Check class="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                              <span>Set Approved</span>
                            </button>
                            <button 
                              v-if="ver.status !== 'prohibited'"
                              type="button"
                              @click="handleSelectStatus(ver, 'prohibited')"
                              class="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-rose-50 text-rose-700 font-medium transition-colors text-xs whitespace-nowrap cursor-pointer"
                            >
                              <Ban class="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
                              <span>Set Prohibited</span>
                            </button>
                            <button 
                              v-if="ver.status !== 'archived'"
                              type="button"
                              @click="handleSelectStatus(ver, 'archived')"
                              class="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-[#F6F8FA] text-[#656D76] hover:text-[#1F2328] font-medium transition-colors text-xs whitespace-nowrap cursor-pointer"
                            >
                              <Layers class="w-3.5 h-3.5 text-[#656D76] flex-shrink-0" />
                              <span>Set Archived</span>
                            </button>
                          </div>
                        </div>

                        <!-- Hapus Versi -->
                        <button 
                          type="button"
                          @click="promptDeleteVersion(ver)"
                          class="p-1 rounded bg-[#F6F8FA] hover:bg-rose-50 text-[#656D76] hover:text-rose-600 border border-[#D0D7DE] hover:border-rose-300 transition-colors"
                          title="Hapus versi ini"
                        >
                          <Trash2 class="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- 4. FOOTER MODAL -->
        <div class="bg-[#FFFFFF] px-4 sm:px-6 py-3 border-t border-[#D0D7DE] flex items-center justify-between flex-shrink-0 text-xs">
          <span class="text-[#656D76]">
            Seluruh versi perubahan tersimpan disini.
          </span>
          <button 
            type="button"
            @click="emit('close')"
            class="px-4 py-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] border border-[#D0D7DE] text-[#1F2328] font-medium transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>

    <!-- Modal Konfirmasi Larang Versi (Prohibited) -->
    <ConfirmModal 
      :is-open="isProhibitModalOpen"
      title="Konfirmasi Pelarangan Versi Dokumen"
      message="Apakah Anda yakin ingin menetapkan versi dokumen ini sebagai PROHIBITED (Dilarang)? Dokumen ini akan ditandai terlarang untuk digunakan di seluruh lini pabrik."
      :item-name="versionToProhibit ? `Versi ${versionToProhibit.version_number} (${chemical?.name || ''})` : ''"
      confirm-text="Ya, Tetapkan Larangan"
      cancel-text="Batal"
      variant="danger"
      :is-loading="isUpdatingStatus"
      @confirm="confirmProhibitVersion"
      @close="isProhibitModalOpen = false"
    />

    <!-- Modal Konfirmasi Hapus Versi -->
    <ConfirmModal 
      :is-open="isDeleteModalOpen"
      title="Hapus Versi Dokumen"
      message="Apakah Anda yakin ingin menghapus catatan versi dokumen ini? Tindakan ini tidak dapat dibatalkan."
      :item-name="versionToDelete ? `Versi ${versionToDelete.version_number} (${chemical?.name || ''})` : ''"
      confirm-text="Hapus Versi"
      cancel-text="Batal"
      variant="danger"
      :is-loading="isDeletingVersion"
      @confirm="confirmDeleteVersion"
      @close="isDeleteModalOpen = false"
    />
  </Teleport>
</template>
