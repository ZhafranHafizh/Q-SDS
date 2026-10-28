<script setup>
import { ref, watch, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { 
  X, 
  Bell, 
  BellOff, 
  CheckCheck, 
  FlaskConical, 
  Layers, 
  RefreshCw,
  ExternalLink,
  ChevronRight,
  Clock,
  Sparkles,
  FileUp
} from 'lucide-vue-next';
import { 
  notifications, 
  filteredNotifications, 
  unreadCount, 
  selectedFilter, 
  isLoading, 
  isNotificationOpen, 
  markAsRead, 
  markAllAsRead, 
  isNotificationRead, 
  loadNotifications,
  formatRelativeTime 
} from '../lib/notification-store';
import { isAdmin } from '../lib/auth';

const router = useRouter();

const emit = defineEmits(['close']);

// Keyboard ESC listener
const handleKeyDown = (e) => {
  if (e.key === 'Escape' && isNotificationOpen.value) {
    closePanel();
  }
};

const closePanel = () => {
  isNotificationOpen.value = false;
  emit('close');
};

const isRawSdsNotif = (notif) => {
  return notif.entity_type === 'raw_sds' || notif.type?.startsWith('raw_sds');
};

const canOpenNotif = (notif) => {
  if (isRawSdsNotif(notif)) {
    return isAdmin.value;
  }
  return true;
};

const handleItemClick = (notif) => {
  markAsRead(notif.id);

  // Jika SDS Raw dari vendor
  if (isRawSdsNotif(notif)) {
    // Jika bukan admin, hanya bisa melihat notifikasi, tidak ada akses untuk "buka"
    if (!isAdmin.value) {
      return;
    }
    closePanel();
    router.push({
      path: '/admin',
      query: {
        tab: 'raw-sds',
        q: notif.metadata?.title || ''
      }
    });
    return;
  }

  closePanel();

  // 1. Notifikasi Bahan Kimia -> Redirect langsung ke Halaman Detail Bahan Kimia
  if (notif.entity_type === 'chemical' || notif.type?.startsWith('chemical_')) {
    const chemId = notif.entity_id || notif.metadata?.id || notif.metadata?.code || notif.metadata?.name;
    if (chemId) {
      router.push(`/chemical/${chemId}`);
    } else {
      router.push('/search');
    }
    return;
  }

  // 2. Notifikasi Lini Produksi -> Redirect ke Lini Produksi
  if (notif.entity_type === 'production_line' || notif.type?.startsWith('line_')) {
    const slug = notif.metadata?.slug || notif.metadata?.line_slug;
    if (slug) {
      router.push(`/line/${slug}`);
    } else {
      router.push('/dashboard');
    }
  }
};

watch(() => isNotificationOpen.value, (newVal) => {
  if (newVal) {
    window.addEventListener('keydown', handleKeyDown);
    loadNotifications();
  } else {
    window.removeEventListener('keydown', handleKeyDown);
  }
});
</script>

<template>
  <Teleport to="body">
    <Transition name="notif-backdrop">
      <div
        v-if="isNotificationOpen"
        class="fixed inset-0 z-50 overflow-hidden bg-black/40 flex justify-end items-end sm:items-stretch"
        @click.self="closePanel"
      >
        <Transition name="notif-slide">
          <div
            v-if="isNotificationOpen"
            class="notif-card bg-[#FFFFFF] border-t sm:border-t-0 sm:border-l border-[#D0D7DE] w-full sm:max-w-md h-[88vh] sm:h-full flex flex-col text-[#1F2328] shadow-xl overflow-hidden rounded-t-xl sm:rounded-none"
            @click.stop
          >
            <!-- Header Notifikasi -->
            <div class="px-4 py-3.5 border-b border-[#D0D7DE] flex items-center justify-between bg-[#FFFFFF] flex-shrink-0">
              <div class="flex items-center gap-2.5">
                <div class="relative w-8 h-8 rounded-lg bg-[#F6F8FA] border border-[#D0D7DE] flex items-center justify-center text-[#24338A]">
                  <Bell class="w-4 h-4" />
                  <span 
                    v-if="unreadCount > 0"
                    class="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-600 rounded-full border-2 border-white"
                  />
                </div>
                <div>
                  <div class="flex items-center gap-2">
                    <h3 class="font-bold text-sm text-[#1F2328] tracking-tight">
                      Notifikasi
                    </h3>
                    <span 
                      v-if="unreadCount > 0"
                      class="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-200 font-semibold"
                    >
                      {{ unreadCount }} baru
                    </span>
                  </div>
                  <p class="text-[11px] text-[#656D76]">
                    Bahan kimia baru & pembaruan bagian kerja
                  </p>
                </div>
              </div>

              <div class="flex items-center gap-1.5">
                <!-- Tombol Refresh -->
                <button
                  type="button"
                  @click="loadNotifications"
                  :disabled="isLoading"
                  class="p-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#656D76] hover:text-[#1F2328] border border-[#D0D7DE] transition-colors disabled:opacity-50"
                  title="Segarkan notifikasi"
                >
                  <RefreshCw class="w-3.5 h-3.5" :class="{ 'animate-spin': isLoading }" />
                </button>

                <!-- Tombol Tutup -->
                <button
                  type="button"
                  @click="closePanel"
                  class="p-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#656D76] hover:text-[#1F2328] border border-[#D0D7DE] transition-colors"
                  title="Tutup Notifikasi"
                >
                  <X class="w-4 h-4" />
                </button>
              </div>
            </div>

            <!-- Filter Tabs & Aksi Mark All as Read -->
            <div class="px-4 py-2.5 border-b border-[#D0D7DE] bg-[#F6F8FA] flex items-center justify-between gap-2 flex-shrink-0">
              <!-- Filter Tabs -->
              <div class="flex items-center gap-1 bg-[#FFFFFF] p-0.5 rounded-lg border border-[#D0D7DE] text-xs">
                <button
                  type="button"
                  @click="selectedFilter = 'all'"
                  class="px-2 py-1 rounded text-[11px] font-medium transition-colors"
                  :class="selectedFilter === 'all' ? 'bg-[#24338A] text-white font-semibold' : 'text-[#656D76] hover:text-[#1F2328]'"
                >
                  Semua
                </button>
                <button
                  type="button"
                  @click="selectedFilter = 'chemical'"
                  class="px-2 py-1 rounded text-[11px] font-medium transition-colors flex items-center gap-1"
                  :class="selectedFilter === 'chemical' ? 'bg-[#24338A] text-white font-semibold' : 'text-[#656D76] hover:text-[#1F2328]'"
                >
                  <FlaskConical class="w-3 h-3" :class="selectedFilter === 'chemical' ? 'text-white' : 'text-amber-600'" />
                  <span>Bahan</span>
                </button>
                <button
                  type="button"
                  @click="selectedFilter = 'line'"
                  class="px-2 py-1 rounded text-[11px] font-medium transition-colors flex items-center gap-1"
                  :class="selectedFilter === 'line' ? 'bg-[#24338A] text-white font-semibold' : 'text-[#656D76] hover:text-[#1F2328]'"
                >
                  <Layers class="w-3 h-3" :class="selectedFilter === 'line' ? 'text-white' : 'text-sky-600'" />
                  <span>Bagian</span>
                </button>
                <button
                  type="button"
                  @click="selectedFilter = 'raw_sds'"
                  class="px-2 py-1 rounded text-[11px] font-medium transition-colors flex items-center gap-1"
                  :class="selectedFilter === 'raw_sds' ? 'bg-[#24338A] text-white font-semibold' : 'text-[#656D76] hover:text-[#1F2328]'"
                >
                  <FileUp class="w-3 h-3" :class="selectedFilter === 'raw_sds' ? 'text-white' : 'text-purple-600'" />
                  <span>SDS Raw</span>
                </button>
              </div>

              <!-- Tombol Tandai Semua Sudah Dibaca -->
              <button
                v-if="unreadCount > 0"
                type="button"
                @click="markAllAsRead"
                class="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#FFFFFF] hover:bg-[#EAEFF2] border border-[#D0D7DE] text-[11px] text-[#1F2328] transition-colors flex-shrink-0"
                title="Tandai semua notifikasi sudah dibaca"
              >
                <CheckCheck class="w-3.5 h-3.5 text-emerald-600" />
                <span>Baca Semua</span>
              </button>
            </div>

            <!-- List Notifikasi -->
            <div class="flex-1 overflow-y-auto divide-y divide-[#D0D7DE] p-2 space-y-1.5">
              <!-- Loading State -->
              <div v-if="isLoading && notifications.length === 0" class="py-12 text-center text-xs text-[#656D76] space-y-2">
                <RefreshCw class="w-5 h-5 mx-auto animate-spin text-[#24338A]" />
                <p>Memuat notifikasi terbaru...</p>
              </div>

              <!-- Empty State -->
              <div 
                v-else-if="filteredNotifications.length === 0" 
                class="py-16 px-4 text-center space-y-3"
              >
                <div class="w-12 h-12 rounded-full bg-[#F6F8FA] border border-[#D0D7DE] flex items-center justify-center mx-auto text-[#656D76]">
                  <BellOff class="w-6 h-6" />
                </div>
                <div class="space-y-1">
                  <h4 class="text-sm font-semibold text-[#1F2328]">Tidak ada notifikasi</h4>
                  <p class="text-xs text-[#656D76] max-w-xs mx-auto leading-relaxed">
                    Pemberitahuan bahan kimia baru atau pembaruan bagian kerja pabrik akan otomatis muncul di sini.
                  </p>
                </div>
              </div>

              <!-- Daftar Item Notifikasi -->
              <div
                v-for="notif in filteredNotifications"
                :key="notif.id"
                @click="handleItemClick(notif)"
                class="group relative p-3 rounded-lg border transition-all select-none"
                :class="[
                  canOpenNotif(notif) ? 'cursor-pointer' : 'cursor-default',
                  !isNotificationRead(notif.id) 
                    ? (canOpenNotif(notif) ? 'bg-[#FFFFFF] border-[#D0D7DE] hover:border-[#24338A] shadow-xs' : 'bg-[#FFFFFF] border-[#D0D7DE] shadow-xs')
                    : (canOpenNotif(notif) ? 'bg-[#F6F8FA] border-[#D0D7DE] hover:border-[#8C959F] opacity-80 hover:opacity-100' : 'bg-[#F6F8FA] border-[#D0D7DE] opacity-80')
                ]"
              >
                <div class="flex items-start gap-3">
                  <!-- Icon Badge Kategori -->
                  <div 
                    class="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 border"
                    :class="[
                      isRawSdsNotif(notif)
                        ? 'bg-purple-50 text-purple-700 border-purple-200'
                        : (notif.entity_type === 'chemical' || notif.type?.startsWith('chemical_')
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : 'bg-sky-50 text-[#24338A] border-sky-200')
                    ]"
                  >
                    <FileUp 
                      v-if="isRawSdsNotif(notif)" 
                      class="w-4 h-4" 
                    />
                    <FlaskConical 
                      v-else-if="notif.entity_type === 'chemical' || notif.type?.startsWith('chemical_')" 
                      class="w-4 h-4" 
                    />
                    <Layers 
                      v-else 
                      class="w-4 h-4" 
                    />
                  </div>

                  <!-- Konten Teks -->
                  <div class="flex-1 min-w-0 space-y-1">
                    <div class="flex items-center justify-between gap-2">
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <span 
                          class="text-[10px] font-mono px-1.5 py-0.2 rounded border"
                          :class="[
                            isRawSdsNotif(notif)
                              ? 'bg-purple-50 text-purple-800 border-purple-200'
                              : (notif.entity_type === 'chemical' || notif.type?.startsWith('chemical_')
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-blue-50 text-[#24338A] border-blue-200')
                          ]"
                        >
                          {{ 
                            isRawSdsNotif(notif) 
                              ? (notif.type === 'raw_sds_deleted' ? 'SDS Raw Dihapus' : (notif.type === 'raw_sds_updated' ? 'Pembaruan SDS Raw' : 'SDS Raw Baru'))
                              : (notif.entity_type === 'chemical' ? 'Bahan Kimia Baru' : 'Pembaruan Bagian') 
                          }}
                        </span>

                        <span 
                          v-if="!isNotificationRead(notif.id)"
                          class="w-1.5 h-1.5 rounded-full bg-red-600 inline-block animate-pulse"
                          title="Belum dibaca"
                        />
                      </div>

                      <!-- Waktu Relatif -->
                      <span class="text-[10px] text-[#656D76] font-mono flex items-center gap-1 flex-shrink-0">
                        <Clock class="w-2.5 h-2.5" />
                        {{ formatRelativeTime(notif.created_at) }}
                      </span>
                    </div>

                    <!-- Judul Notifikasi -->
                    <h4 
                      class="text-xs font-semibold tracking-tight transition-colors line-clamp-1"
                      :class="!isNotificationRead(notif.id) ? (canOpenNotif(notif) ? 'text-[#1F2328] group-hover:text-[#24338A]' : 'text-[#1F2328]') : 'text-[#656D76]'"
                    >
                      {{ notif.title }}
                    </h4>

                    <!-- Isi Pesan -->
                    <p class="text-[11px] text-[#656D76] leading-relaxed line-clamp-2">
                      {{ notif.message }}
                    </p>

                    <!-- Baris Aksi Pintas Bawah -->
                    <div class="pt-1 flex items-center justify-between text-[11px]">
                      <span 
                        v-if="notif.metadata?.supplier_name || notif.metadata?.name || notif.metadata?.line_name"
                        class="text-[10px] font-mono text-[#656D76] truncate max-w-[200px]"
                      >
                        {{ notif.metadata?.supplier_name ? `Vendor: ${notif.metadata.supplier_name}` : (notif.metadata?.name || notif.metadata?.line_name) }}
                      </span>
                      <span v-else></span>

                      <span 
                        v-if="canOpenNotif(notif)"
                        class="text-[10px] font-medium text-[#24338A] flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform"
                      >
                        <span>Buka</span>
                        <ChevronRight class="w-3 h-3 text-[#24338A]" />
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Footer / Info Bawah -->
            <div class="px-4 py-2.5 border-t border-[#D0D7DE] bg-[#F6F8FA] flex items-center justify-between text-[11px] text-[#656D76] flex-shrink-0">
              <span class="font-mono text-[10px]">
                {{ notifications.length }} catatan sistem tersimpan
              </span>
              <router-link
                to="/notifications"
                @click="closePanel"
                class="text-[#24338A] hover:underline transition-colors flex items-center gap-1"
              >
                <span>Halaman Penuh</span>
                <ExternalLink class="w-3 h-3" />
              </router-link>
            </div>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
/* Backdrop Fade */
.notif-backdrop-enter-active,
.notif-backdrop-leave-active {
  transition: opacity 0.25s ease-out;
}
.notif-backdrop-enter-from,
.notif-backdrop-leave-to {
  opacity: 0;
}

/* Slide-over Drawer Transition */
.notif-slide-enter-active,
.notif-slide-leave-active {
  transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
  will-change: transform;
}

/* Responsive Slide Directions */
@media (min-width: 640px) {
  .notif-slide-enter-from,
  .notif-slide-leave-to {
    transform: translateX(100%);
  }
  .notif-slide-enter-to,
  .notif-slide-leave-from {
    transform: translateX(0);
  }
}

@media (max-width: 639px) {
  .notif-slide-enter-from,
  .notif-slide-leave-to {
    transform: translateY(100%);
  }
  .notif-slide-enter-to,
  .notif-slide-leave-from {
    transform: translateY(0);
  }
}
</style>
