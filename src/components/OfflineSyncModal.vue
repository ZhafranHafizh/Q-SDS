<script setup>
import { ref, onMounted } from 'vue';
import { 
  CloudDownload, 
  CheckCircle2, 
  Wifi, 
  HardDrive, 
  AlertCircle, 
  ArrowRight, 
  X,
  RefreshCw,
  FileText
} from 'lucide-vue-next';
import { syncAllAppData } from '../lib/pdf-cache';

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false
  },
  autoStart: {
    type: Boolean,
    default: true
  }
});

const emit = defineEmits(['close', 'completed']);

const isSyncing = ref(false);
const isCompleted = ref(false);
const progressPercent = ref(0);
const progressMessage = ref('Menyiapkan sinkronisasi data offline...');
const syncSummary = ref(null);
const syncError = ref(null);

const startSync = async () => {
  if (isSyncing.value) return;

  isSyncing.value = true;
  isCompleted.value = false;
  syncError.value = null;
  progressPercent.value = 5;

  try {
    const result = await syncAllAppData((p) => {
      progressPercent.value = p.percent || 0;
      progressMessage.value = p.message || 'Mengunduh data...';
      if (p.stage === 'done') {
        syncSummary.value = p;
      }
    });

    syncSummary.value = result;
    isCompleted.value = true;
    emit('completed', result);
  } catch (err) {
    console.error('Sync failed:', err);
    syncError.value = err.message || 'Gagal menyinkronkan beberapa berkas.';
  } finally {
    isSyncing.value = false;
  }
};

onMounted(() => {
  if (props.isOpen && props.autoStart && navigator.onLine) {
    startSync();
  }
});

const handleClose = () => {
  emit('close');
};
</script>

<template>
  <div 
    v-if="isOpen" 
    class="fixed inset-0 z-50 overflow-y-auto bg-black/40 flex items-center justify-center p-3 sm:p-4 no-print"
  >
    <div class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-md w-full max-w-md overflow-hidden text-[#1F2328] shadow-lg flex flex-col">
      <!-- Header Modal (Flat GitHub Light) -->
      <div class="bg-[#FFFFFF] px-5 py-4 border-b border-[#D0D7DE] flex items-center justify-between">
        <div class="flex items-center gap-2.5">
          <div class="w-8 h-8 rounded bg-[#F6F8FA] border border-[#D0D7DE] flex items-center justify-center text-[#24338A]">
            <CloudDownload class="w-4 h-4" />
          </div>
          <div>
            <h3 class="font-bold text-sm text-[#1F2328]">Sinkronisasi Data Dokumen Offline</h3>
            <p class="text-[11px] text-[#656D76] font-mono">Persiapan Akses Deadzone Pabrik</p>
          </div>
        </div>

        <button 
          v-if="!isSyncing"
          @click="handleClose"
          class="p-1 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#656D76] hover:text-[#1F2328] border border-[#D0D7DE] transition-colors"
          title="Tutup Modal"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      <!-- Body Konten -->
      <div class="p-5 sm:p-6 space-y-5 text-xs">
        <!-- 1. Kondisi Sedang Berjalan (Syncing) -->
        <div v-if="isSyncing" class="space-y-4 text-center py-2">
          <div class="relative w-16 h-16 mx-auto flex items-center justify-center">
            <div class="absolute inset-0 rounded-full border-2 border-[#D0D7DE]"></div>
            <div 
              class="absolute inset-0 rounded-full border-2 border-[#24338A] border-t-transparent animate-spin"
            ></div>
            <span class="font-mono font-bold text-sm text-[#1F2328]">{{ progressPercent }}%</span>
          </div>

          <div class="space-y-1">
            <div class="font-bold text-sm text-[#1F2328]">Menyimpan Berkas ke Ponsel...</div>
            <p class="text-xs text-[#656D76] px-2 truncate">
              {{ progressMessage }}
            </p>
          </div>

          <!-- Progress Bar Garis -->
          <div class="w-full bg-[#F6F8FA] border border-[#D0D7DE] h-2 rounded-full overflow-hidden">
            <div 
              class="bg-[#24338A] h-full transition-all duration-300"
              :style="{ width: `${progressPercent}%` }"
            ></div>
          </div>

          <p class="text-[11px] text-[#656D76]">
            Mohon jangan tutup peramban saat proses pengunduhan berlangsung.
          </p>
        </div>

        <!-- 2. Kondisi Selesai (Completed) -->
        <div v-else-if="isCompleted" class="space-y-4 text-center py-2">
          <div class="w-14 h-14 rounded-full bg-emerald-50 border-2 border-emerald-300 flex items-center justify-center mx-auto text-emerald-600">
            <CheckCircle2 class="w-8 h-8" />
          </div>

          <div class="space-y-1.5">
            <h4 class="font-bold text-base text-[#1F2328]">Siap Diakses di Deadzone!</h4>
            <p class="text-xs text-[#656D76] leading-relaxed">
              Seluruh master bagian produksi, data bahan kimia, dan dokumen PDF keselamatan resmi vendor telah tersimpan di memori lokal ponsel Anda.
            </p>
          </div>

          <!-- Ringkasan Hasil Sinkronisasi -->
          <div class="bg-[#F6F8FA] border border-[#D0D7DE] rounded-md p-3 text-left space-y-1.5 font-mono text-[11px]">
            <div class="flex items-center justify-between text-[#656D76]">
              <span>Master Bagian:</span>
              <span class="text-[#1F2328] font-bold">{{ syncSummary?.totalLines || 0 }} Stasiun Kerja</span>
            </div>
            <div class="flex items-center justify-between text-[#656D76]">
              <span>Master Bahan Kimia:</span>
              <span class="text-[#1F2328] font-bold">{{ syncSummary?.totalChemicals || 0 }} Material</span>
            </div>
            <div class="flex items-center justify-between text-[#656D76]">
              <span>Dokumen PDF Tersimpan:</span>
              <span class="text-emerald-700 font-bold">{{ syncSummary?.downloadedPdfs || 0 }} Berkas</span>
            </div>
          </div>
        </div>

        <!-- 3. Kondisi Error -->
        <div v-else-if="syncError" class="space-y-3 text-center py-2">
          <div class="w-12 h-12 rounded-full bg-red-50 border border-red-200 flex items-center justify-center mx-auto text-red-600">
            <AlertCircle class="w-6 h-6" />
          </div>
          <div>
            <h4 class="font-bold text-sm text-[#1F2328] mb-1">Gagal Menyimpan Data</h4>
            <p class="text-xs text-red-600">{{ syncError }}</p>
          </div>
        </div>

        <!-- 4. Kondisi Awal (Belum Mulai) -->
        <div v-else class="space-y-4">
          <p class="text-xs text-[#1F2328] leading-relaxed">
            Lantai pabrik memiliki titik area tanpa sinyal (*deadzone*). Untuk memastikan pekerja dapat langsung membaca lembar keselamatan (ADIS Q-SDS) dan instruksi P3K darurat saat terjadi insiden, silakan unduh seluruh dokumen sekarang saat masih terhubung ke jaringan internet.
          </p>

          <div class="bg-[#F6F8FA] border border-[#D0D7DE] rounded-md p-3 space-y-2">
            <div class="flex items-start gap-2 text-xs">
              <HardDrive class="w-4 h-4 text-[#24338A] flex-shrink-0 mt-0.5" />
              <div>
                <strong class="text-[#1F2328]">Penyimpanan Cache Lokal Ponsel:</strong>
                <p class="text-[#656D76] text-[11px] mt-0.5">
                  Dokumen disimpan di memori peramban dan tidak memerlukan ruang penyimpanan file eksternal yang besar.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Footer Modal Aksi -->
      <div class="bg-[#FFFFFF] px-5 py-3.5 border-t border-[#D0D7DE] flex items-center justify-between">
        <template v-if="isCompleted">
          <div class="text-[11px] text-emerald-700 font-mono flex items-center gap-1 font-semibold">
            <CheckCircle2 class="w-3.5 h-3.5 text-emerald-600" />
            <span>Mode Offline Aktif</span>
          </div>
          <button
            @click="handleClose"
            class="px-4 py-2 bg-[#24338A] hover:bg-[#1B2773] text-white rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <span>Masuk ke Aplikasi</span>
            <ArrowRight class="w-3.5 h-3.5" />
          </button>
        </template>

        <template v-else-if="isSyncing">
          <span class="text-[11px] text-[#656D76] font-mono">Sinkronisasi berjalan...</span>
          <span class="text-[11px] text-[#1F2328] font-mono font-bold">{{ progressPercent }}%</span>
        </template>

        <template v-else>
          <button
            @click="handleClose"
            class="px-3 py-1.5 bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] rounded-md text-xs font-medium border border-[#D0D7DE] transition-colors"
          >
            Nanti Saja
          </button>

          <button
            @click="startSync"
            class="px-4 py-2 bg-[#24338A] hover:bg-[#1B2773] text-white rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-xs"
          >
            <CloudDownload class="w-3.5 h-3.5" />
            <span>{{ syncError ? 'Coba Sinkron Ulang' : 'Mulai Sinkronisasi Sekarang' }}</span>
          </button>
        </template>
      </div>
    </div>
  </div>
</template>
