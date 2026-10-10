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
  Info,
  Bell,
  ChevronRight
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
import { unreadCount, toggleNotificationsPanel } from '../lib/notification-store';

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false
  }
});

const emit = defineEmits(['close']);

const openNotificationsFromSettings = () => {
  emit('close');
  setTimeout(() => {
    toggleNotificationsPanel(true);
  }, 150);
};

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
  <Teleport to="body">
    <Transition name="settings-slide-up">
      <div
        v-if="isOpen"
        class="fixed inset-0 z-50 overflow-y-auto bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        @click.self="emit('close')"
      >
        <div
          class="settings-modal-card bg-[#FFFFFF] border border-[#D0D7DE] rounded-t-xl sm:rounded-lg w-full max-w-md overflow-hidden text-[#1F2328] shadow-lg flex flex-col max-h-[90vh]"
          @click.stop
        >
          <!-- Header Modal -->
          <div class="px-4 py-3.5 border-b border-[#D0D7DE] flex items-center justify-between bg-[#FFFFFF] flex-shrink-0">
            <div class="flex items-center gap-2">
              <div class="w-7 h-7 rounded bg-[#F6F8FA] border border-[#D0D7DE] flex items-center justify-center text-[#24338A]">
                <Settings class="w-4 h-4" />
              </div>
              <div>
                <h3 class="font-bold text-sm text-[#1F2328] tracking-tight">
                  Pengaturan
                </h3>
                <p class="text-[11px] text-[#656D76]">
                  Konfigurasi sinkronisasi & data offline
                </p>
              </div>
            </div>

            <button
              @click="emit('close')"
              class="p-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#656D76] hover:text-[#1F2328] border border-[#D0D7DE] transition-colors"
              title="Tutup"
            >
              <X class="w-4 h-4" />
            </button>
          </div>

          <!-- Isi Pengaturan -->
          <div class="p-4 sm:p-5 pb-8 sm:pb-6 space-y-5 overflow-y-auto flex-1">
            <!-- PINTASAN MENU NOTIFIKASI -->
            <button
              type="button"
              @click="openNotificationsFromSettings"
              class="w-full p-3.5 rounded-lg bg-[#FFFFFF] hover:bg-[#F6F8FA] border border-[#D0D7DE] hover:border-[#8C959F] transition-colors flex items-center justify-between text-left group shadow-xs"
            >
              <div class="flex items-center gap-3">
                <div class="w-8 h-8 rounded-md bg-[#F6F8FA] border border-[#D0D7DE] flex items-center justify-center text-[#24338A]">
                  <Bell class="w-4 h-4" />
                </div>
                <div>
                  <div class="flex items-center gap-2">
                    <span class="text-xs font-semibold text-[#1F2328] group-hover:text-[#24338A] transition-colors">
                      Menu Notifikasi
                    </span>
                    <span
                      v-if="unreadCount > 0"
                      class="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded-full bg-red-50 text-red-600 border border-red-200"
                    >
                      {{ unreadCount }} Baru
                    </span>
                  </div>
                  <p class="text-[11px] text-[#656D76]">
                    Bahan kimia baru & pembaruan bagian produksi
                  </p>
                </div>
              </div>

              <ChevronRight class="w-4 h-4 text-[#656D76] group-hover:text-[#1F2328] group-hover:translate-x-0.5 transition-all" />
            </button>

            <!-- ITEM 1: TOGGLE SINKRONISASI OTOMATIS -->
            <div class="p-3.5 rounded-lg bg-[#F6F8FA] border border-[#D0D7DE] space-y-3">
              <div class="flex items-center justify-between gap-3">
                <div class="space-y-0.5">
                  <div class="flex items-center gap-2">
                    <span class="text-xs font-semibold text-[#1F2328]">Sinkronisasi Otomatis</span>
                    <span
                      class="text-[9px] font-mono px-1.5 py-0.2 rounded border"
                      :class="isAutoSyncEnabled ? 'bg-emerald-50 text-emerald-700 border-emerald-200 font-semibold' : 'bg-neutral-100 text-neutral-600 border-neutral-200'"
                    >
                      {{ isAutoSyncEnabled ? 'Aktif' : 'Nonaktif' }}
                    </span>
                  </div>
                  <p class="text-[11px] text-[#656D76] leading-relaxed">
                    Simpan data ke perangkat secara otomatis.
                  </p>
                </div>

                <!-- Toggle Switch -->
                <button
                  type="button"
                  role="switch"
                  :aria-checked="isAutoSyncEnabled"
                  @click="handleToggleAutoSync"
                  class="relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none"
                  :class="isAutoSyncEnabled ? 'bg-[#24338A]' : 'bg-[#D0D7DE]'"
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
            <div class="p-3.5 rounded-lg bg-[#F6F8FA] border border-[#D0D7DE] space-y-3">
              <div class="flex items-center justify-between text-xs">
                <span class="text-[#656D76] font-mono uppercase text-[10px]">Data Offline di Perangkat</span>
                <div class="flex items-center gap-1.5 text-[11px]">
                  <span class="w-2 h-2 rounded-full" :class="isOnline ? 'bg-emerald-500' : 'bg-neutral-400'"></span>
                  <span class="text-[#1F2328] font-mono font-medium">{{ isOnline ? 'Online' : 'Offline' }}</span>
                </div>
              </div>

              <div class="grid grid-cols-3 gap-2 text-center">
                <div class="bg-[#FFFFFF] border border-[#D0D7DE] rounded p-2 shadow-xs">
                  <div class="text-[10px] text-[#656D76] font-mono">Bagian</div>
                  <div class="text-sm font-bold text-[#1F2328] mt-0.5">{{ syncStats?.totalLines ?? '-' }}</div>
                </div>
                <div class="bg-[#FFFFFF] border border-[#D0D7DE] rounded p-2 shadow-xs">
                  <div class="text-[10px] text-[#656D76] font-mono">Bahan</div>
                  <div class="text-sm font-bold text-[#1F2328] mt-0.5">{{ syncStats?.totalChemicals ?? '-' }}</div>
                </div>
                <div class="bg-[#FFFFFF] border border-[#D0D7DE] rounded p-2 shadow-xs">
                  <div class="text-[10px] text-[#656D76] font-mono">ADIS Q-SDS</div>
                  <div class="text-sm font-bold text-[#1F2328] mt-0.5">{{ syncStats?.downloadedPdfs ?? '-' }}</div>
                </div>
              </div>

              <!-- Tombol Manual Sync jika Auto Sync dinonaktifkan atau user ingin sync paksa -->
              <button
                type="button"
                @click="handleManualSync"
                :disabled="isSyncing || !isOnline"
                class="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-md bg-[#FFFFFF] hover:bg-[#EAEFF2] border border-[#D0D7DE] text-xs font-semibold text-[#1F2328] transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-xs"
              >
                <RefreshCw v-if="isSyncing" class="w-3.5 h-3.5 text-[#24338A] animate-spin" />
                <CloudDownload v-else class="w-3.5 h-3.5 text-[#24338A]" />
                <span>{{ isSyncing ? 'Sedang Menyinkronkan...' : 'Sinkronkan Manual Sekarang' }}</span>
              </button>
            </div>

            <!-- INFO TAMBAHAN -->
            <div class="flex items-start gap-2 text-[11px] text-[#656D76] bg-[#FFFFFF] p-2.5 rounded border border-[#D0D7DE]">
              <Info class="w-3.5 h-3.5 text-[#656D76] flex-shrink-0 mt-0.5" />
              <p class="leading-relaxed">
                Jika dimatikan, dokumen baru hanya akan diunduh saat Anda menekan tombol sinkronisasi secara manual.
              </p>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
/* Transisi Latar Belakang (Backdrop Fade) */
.settings-slide-up-enter-active,
.settings-slide-up-leave-active {
  transition: opacity 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}

.settings-slide-up-enter-from,
.settings-slide-up-leave-to {
  opacity: 0;
}

/* Transisi Kartu Modal: Slide Dari Bawah ke Atas */
.settings-slide-up-enter-active .settings-modal-card {
  transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1);
  will-change: transform;
}

.settings-slide-up-leave-active .settings-modal-card {
  transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  will-change: transform;
}

/* Saat Dibuka: Muncul meluncur dari bawah (100%) ke posisi semula (0) */
.settings-slide-up-enter-from .settings-modal-card {
  transform: translateY(100%);
}

.settings-slide-up-enter-to .settings-modal-card {
  transform: translateY(0);
}

/* Saat Ditutup: Meluncur turun kembali ke bawah */
.settings-slide-up-leave-from .settings-modal-card {
  transform: translateY(0);
}

.settings-slide-up-leave-to .settings-modal-card {
  transform: translateY(100%);
}
</style>
