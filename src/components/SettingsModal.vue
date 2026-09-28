<script setup>
import { ref, watch, onMounted } from 'vue';
import { 
  X, 
  Settings, 
  RefreshCw, 
  HardDrive, 
  CheckCircle2, 
  Layers, 
  FileText, 
  Wifi, 
  WifiOff,
  CloudDownload,
  Info
} from 'lucide-vue-next';
import { 
  isAutoSyncEnabled, 
  setAutoSyncEnabled, 
  isSyncing, 
  syncStatus, 
  syncMessage, 
  lastSyncTime, 
  syncStats, 
  triggerSeamlessSync 
} from '../lib/background-sync';

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false
  }
});

const emit = defineEmits(['close']);

const isOnline = ref(typeof navigator !== 'undefined' ? navigator.onLine : true);

const handleToggleAutoSync = () => {
  const nextVal = !isAutoSyncEnabled.value;
  setAutoSyncEnabled(nextVal);

  // Jika baru saja diaktifkan dan sedang online, jalankan sync otomatis
  if (nextVal && isOnline.value) {
    triggerSeamlessSync({ force: false });
  }
};

const handleManualSync = async () => {
  await triggerSeamlessSync({ force: true });
};

// Keyboard ESC listener
const handleKeyDown = (e) => {
  if (e.key === 'Escape' && props.isOpen) {
    emit('close');
  }
};

watch(() => props.isOpen, (newVal) => {
  if (newVal) {
    window.addEventListener('keydown', handleKeyDown);
    if (typeof navigator !== 'undefined') {
      isOnline.value = navigator.onLine;
    }
  } else {
    window.removeEventListener('keydown', handleKeyDown);
  }
});

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => isOnline.value = true);
    window.addEventListener('offline', () => isOnline.value = false);
  }
});
</script>

<template>
  <div
    v-if="isOpen"
    class="fixed inset-0 z-50 overflow-y-auto bg-black/80 flex items-end sm:items-center justify-center p-0 sm:p-4 transition-all"
    @click.self="emit('close')"
  >
    <div
      class="bg-[#111111] border border-[#262626] rounded-t-xl sm:rounded-lg w-full max-w-md overflow-hidden text-[#E5E5E5] shadow-2xl animate-in fade-in zoom-in-95 duration-150"
    >
      <!-- Header Modal -->
      <div class="px-4 py-3.5 border-b border-[#262626] flex items-center justify-between bg-[#111111]">
        <div class="flex items-center gap-2">
          <div class="w-7 h-7 rounded bg-[#1A1A1A] border border-[#262626] flex items-center justify-center text-[#E9543B]">
            <Settings class="w-4 h-4" />
          </div>
          <div>
            <h3 class="font-bold text-sm text-[#FFFFFF] tracking-tight">
              Pengaturan
            </h3>
            <p class="text-[11px] text-[#888888]">
              Konfigurasi sinkronisasi & data offline
            </p>
          </div>
        </div>

        <button
          @click="emit('close')"
          class="p-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#888888] hover:text-[#FFFFFF] border border-[#262626] transition-colors"
          title="Tutup"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      <!-- Isi Pengaturan -->
      <div class="p-4 sm:p-5 space-y-5">
        <!-- ITEM 1: TOGGLE SINKRONISASI OTOMATIS -->
        <div class="p-3.5 rounded-lg bg-[#000000] border border-[#262626] space-y-3">
          <div class="flex items-center justify-between gap-3">
            <div class="space-y-0.5">
              <div class="flex items-center gap-2">
                <span class="text-xs font-semibold text-[#FFFFFF]">Sinkronisasi Otomatis</span>
                <span
                  class="text-[9px] font-mono px-1.5 py-0.2 rounded border"
                  :class="isAutoSyncEnabled ? 'bg-emerald-950/60 text-emerald-400 border-emerald-900/60' : 'bg-neutral-900 text-neutral-400 border-neutral-800'"
                >
                  {{ isAutoSyncEnabled ? 'Aktif' : 'Nonaktif' }}
                </span>
              </div>
              <p class="text-[11px] text-[#888888] leading-relaxed">
                Unduh master lini dan berkas PDF keselamatan otomatis saat online.
              </p>
            </div>

            <!-- Toggle Switch (Nike Orange when active) -->
            <button
              type="button"
              role="switch"
              :aria-checked="isAutoSyncEnabled"
              @click="handleToggleAutoSync"
              class="relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none"
              :class="isAutoSyncEnabled ? 'bg-[#E9543B]' : 'bg-[#262626]'"
            >
              <span
                aria-hidden="true"
                class="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out"
                :class="isAutoSyncEnabled ? 'translate-x-5' : 'translate-x-0'"
              />
            </button>
          </div>
        </div>

        <!-- ITEM 2: STATUS DATA OFFLINE & MANUAL SYNC -->
        <div class="p-3.5 rounded-lg bg-[#161616] border border-[#262626] space-y-3">
          <div class="flex items-center justify-between text-xs">
            <span class="text-[#888888] font-mono uppercase text-[10px]">Data Offline di Perangkat</span>
            <div class="flex items-center gap-1.5 text-[11px]">
              <span class="w-2 h-2 rounded-full" :class="isOnline ? 'bg-emerald-400' : 'bg-neutral-500'"></span>
              <span class="text-[#E5E5E5] font-mono">{{ isOnline ? 'Online' : 'Offline' }}</span>
            </div>
          </div>

          <div class="grid grid-cols-3 gap-2 text-center">
            <div class="bg-[#111111] border border-[#262626] rounded p-2">
              <div class="text-[10px] text-[#888888] font-mono">Lini</div>
              <div class="text-sm font-bold text-white mt-0.5">{{ syncStats?.totalLines ?? '-' }}</div>
            </div>
            <div class="bg-[#111111] border border-[#262626] rounded p-2">
              <div class="text-[10px] text-[#888888] font-mono">Bahan</div>
              <div class="text-sm font-bold text-white mt-0.5">{{ syncStats?.totalChemicals ?? '-' }}</div>
            </div>
            <div class="bg-[#111111] border border-[#262626] rounded p-2">
              <div class="text-[10px] text-[#888888] font-mono">PDF MSDS</div>
              <div class="text-sm font-bold text-white mt-0.5">{{ syncStats?.downloadedPdfs ?? '-' }}</div>
            </div>
          </div>

          <!-- Tombol Manual Sync jika Auto Sync dinonaktifkan atau user ingin sync paksa -->
          <button
            type="button"
            @click="handleManualSync"
            :disabled="isSyncing || !isOnline"
            class="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-md bg-[#111111] hover:bg-[#222222] border border-[#262626] hover:border-[#404040] text-xs font-semibold text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw v-if="isSyncing" class="w-3.5 h-3.5 text-[#E9543B] animate-spin" />
            <CloudDownload v-else class="w-3.5 h-3.5 text-[#E9543B]" />
            <span>{{ isSyncing ? 'Sedang Menyinkronkan...' : 'Sinkronkan Manual Sekarang' }}</span>
          </button>
        </div>

        <!-- INFO TAMBAHAN -->
        <div class="flex items-start gap-2 text-[11px] text-[#888888] bg-[#0c0c0c] p-2.5 rounded border border-[#262626]">
          <Info class="w-3.5 h-3.5 text-[#888888] flex-shrink-0 mt-0.5" />
          <p class="leading-relaxed">
            Jika dimatikan, dokumen baru hanya akan diunduh saat Anda menekan tombol sinkronisasi secara manual.
          </p>
        </div>
      </div>

      <!-- Footer Modal -->
      <div class="px-4 py-3 border-t border-[#262626] bg-[#111111] flex items-center justify-between text-xs">
        <span class="text-[10px] font-mono text-[#888888]">MSDSIS v1.0.0 &bull; Offline-First PWA</span>
        <button
          type="button"
          @click="emit('close')"
          class="px-3.5 py-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] hover:text-white text-xs font-medium border border-[#262626] transition-colors"
        >
          Tutup
        </button>
      </div>
    </div>
  </div>
</template>
