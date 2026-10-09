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
    class="fixed inset-0 z-50 overflow-y-auto bg-black/85 flex items-center justify-center p-3 sm:p-4 no-print"
  >
    <div class="bg-[#111111] border border-[#262626] rounded-md w-full max-w-md overflow-hidden text-[#E5E5E5] shadow-2xl flex flex-col">
      <!-- Header Modal (Flat GitHub Dark) -->
      <div class="bg-[#111111] px-5 py-4 border-b border-[#262626] flex items-center justify-between">
        <div class="flex items-center gap-2.5">
          <div class="w-8 h-8 rounded bg-[#1A1A1A] border border-[#262626] flex items-center justify-center text-[#E9543B]">
            <CloudDownload class="w-4 h-4" />
          </div>
          <div>
            <h3 class="font-bold text-sm text-[#FFFFFF]">Sinkronisasi Data Dokumen Offline</h3>
            <p class="text-[11px] text-[#888888] font-mono">Persiapan Akses Deadzone Pabrik</p>
          </div>
        </div>

        <button 
          v-if="!isSyncing"
          @click="handleClose"
          class="p-1 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#888888] hover:text-[#FFFFFF] border border-[#262626] transition-colors"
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
            <div class="absolute inset-0 rounded-full border-2 border-[#262626]"></div>
            <div 
              class="absolute inset-0 rounded-full border-2 border-[#E9543B] border-t-transparent animate-spin"
            ></div>
            <span class="font-mono font-bold text-sm text-white">{{ progressPercent }}%</span>
          </div>

          <div class="space-y-1">
            <div class="font-bold text-sm text-white">Menyimpan Berkas ke Ponsel...</div>
            <p class="text-xs text-[#888888] px-2 truncate">
              {{ progressMessage }}
            </p>
          </div>

          <!-- Progress Bar Garis -->
          <div class="w-full bg-[#1A1A1A] border border-[#262626] h-2 rounded-full overflow-hidden">
            <div 
              class="bg-[#E9543B] h-full transition-all duration-300"
              :style="{ width: `${progressPercent}%` }"
            ></div>
          </div>

          <p class="text-[11px] text-[#888888]">
            Mohon jangan tutup peramban saat proses pengunduhan berlangsung.
          </p>
        </div>

        <!-- 2. Kondisi Selesai (Completed) -->
        <div v-else-if="isCompleted" class="space-y-4 text-center py-2">
          <div class="w-14 h-14 rounded-full bg-[#1A1A1A] border-2 border-emerald-500/50 flex items-center justify-center mx-auto text-emerald-400">
            <CheckCircle2 class="w-8 h-8" />
          </div>

          <div class="space-y-1.5">
            <h4 class="font-bold text-base text-white">Siap Diakses di Deadzone!</h4>
            <p class="text-xs text-[#E5E5E5] leading-relaxed">
              Seluruh master bagian produksi, data bahan kimia, dan dokumen PDF keselamatan resmi vendor telah tersimpan di memori lokal ponsel Anda.
            </p>
          </div>

          <!-- Ringkasan Hasil Sinkronisasi -->
          <div class="bg-[#000000] border border-[#262626] rounded-md p-3 text-left space-y-1.5 font-mono text-[11px]">
            <div class="flex items-center justify-between text-[#888888]">
              <span>Master Bagian:</span>
              <span class="text-white font-bold">{{ syncSummary?.totalLines || 0 }} Stasiun Kerja</span>
            </div>
            <div class="flex items-center justify-between text-[#888888]">
              <span>Master Bahan Kimia:</span>
              <span class="text-white font-bold">{{ syncSummary?.totalChemicals || 0 }} Material</span>
            </div>
            <div class="flex items-center justify-between text-[#888888]">
              <span>Dokumen PDF Tersimpan:</span>
              <span class="text-emerald-400 font-bold">{{ syncSummary?.downloadedPdfs || 0 }} Berkas</span>
            </div>
          </div>
        </div>

        <!-- 3. Kondisi Error -->
        <div v-else-if="syncError" class="space-y-3 text-center py-2">
          <div class="w-12 h-12 rounded-full bg-[#1A1A1A] border border-red-900 flex items-center justify-center mx-auto text-[#E9543B]">
            <AlertCircle class="w-6 h-6" />
          </div>
          <div>
            <h4 class="font-bold text-sm text-white mb-1">Gagal Menyimpan Data</h4>
            <p class="text-xs text-neutral-400">{{ syncError }}</p>
          </div>
        </div>

        <!-- 4. Kondisi Awal (Belum Mulai) -->
        <div v-else class="space-y-4">
          <p class="text-xs text-[#E5E5E5] leading-relaxed">
            Lantai pabrik memiliki titik area tanpa sinyal (*deadzone*). Untuk memastikan pekerja dapat langsung membaca lembar keselamatan (ADIS Q-SDS) dan instruksi P3K darurat saat terjadi insiden, silakan unduh seluruh dokumen sekarang saat masih terhubung ke jaringan internet.
          </p>

          <div class="bg-[#000000] border border-[#262626] rounded-md p-3 space-y-2">
            <div class="flex items-start gap-2 text-xs">
              <HardDrive class="w-4 h-4 text-[#E9543B] flex-shrink-0 mt-0.5" />
              <div>
                <strong class="text-white">Penyimpanan Cache Lokal Ponsel:</strong>
                <p class="text-[#888888] text-[11px] mt-0.5">
                  Dokumen disimpan di memori peramban dan tidak memerlukan ruang penyimpanan file eksternal yang besar.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Footer Modal Aksi -->
      <div class="bg-[#111111] px-5 py-3.5 border-t border-[#262626] flex items-center justify-between">
        <template v-if="isCompleted">
          <div class="text-[11px] text-emerald-400 font-mono flex items-center gap-1">
            <CheckCircle2 class="w-3.5 h-3.5" />
            <span>Mode Offline Aktif</span>
          </div>
          <button
            @click="handleClose"
            class="px-4 py-2 bg-[#E9543B] hover:bg-[#D8432A] text-white rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <span>Masuk ke Aplikasi</span>
            <ArrowRight class="w-3.5 h-3.5" />
          </button>
        </template>

        <template v-else-if="isSyncing">
          <span class="text-[11px] text-[#888888] font-mono">Sinkronisasi berjalan...</span>
          <span class="text-[11px] text-white font-mono font-bold">{{ progressPercent }}%</span>
        </template>

        <template v-else>
          <button
            @click="handleClose"
            class="px-3 py-1.5 bg-[#1A1A1A] hover:bg-[#222222] text-[#888888] hover:text-[#E5E5E5] rounded-md text-xs font-medium border border-[#262626] transition-colors"
          >
            Nanti Saja
          </button>

          <button
            @click="startSync"
            class="px-4 py-2 bg-[#E9543B] hover:bg-[#D8432A] text-white rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm"
          >
            <CloudDownload class="w-3.5 h-3.5" />
            <span>{{ syncError ? 'Coba Sinkron Ulang' : 'Mulai Sinkronisasi Sekarang' }}</span>
          </button>
        </template>
      </div>
    </div>
  </div>
</template>
