<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { 
  Bell, 
  BellOff, 
  FlaskConical, 
  Layers, 
  CheckCheck, 
  RefreshCw, 
  ArrowLeft, 
  Clock, 
  ChevronRight,
  ExternalLink,
  FileText,
  FileUp
} from 'lucide-vue-next';
import { 
  notifications, 
  filteredNotifications, 
  unreadCount, 
  selectedFilter, 
  isLoading, 
  markAsRead, 
  markAllAsRead, 
  isNotificationRead, 
  loadNotifications,
  formatRelativeTime 
} from '../lib/notification-store';
import { isAdmin } from '../lib/auth';
import InlinePdfViewer from '../components/InlinePdfViewer.vue';

const router = useRouter();

// State PDF Modal jika user ingin membaca dokumen MSDS dari notifikasi bahan
const selectedPdfChemical = ref(null);
const isPdfOpen = ref(false);

const openMsdsModal = (chemInfo) => {
  selectedPdfChemical.value = chemInfo;
  isPdfOpen.value = true;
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

const handleNotifClick = (notif) => {
  markAsRead(notif.id);

  if (isRawSdsNotif(notif)) {
    // Non-admin hanya bisa membaca notifikasi, tidak bisa membuka
    if (!isAdmin.value) return;
    router.push({
      path: '/admin',
      query: {
        tab: 'raw-sds',
        q: notif.metadata?.title || ''
      }
    });
    return;
  }

  if (notif.entity_type === 'chemical' || notif.type?.startsWith('chemical_')) {
    const chemId = notif.entity_id || notif.metadata?.id || notif.metadata?.code || notif.metadata?.name;
    if (chemId) {
      router.push(`/chemical/${chemId}`);
    } else {
      router.push('/search');
    }
  } else if (notif.entity_type === 'production_line' || notif.type?.startsWith('line_')) {
    const slug = notif.metadata?.slug || notif.metadata?.line_slug;
    if (slug) {
      router.push(`/line/${slug}`);
    } else {
      router.push('/dashboard');
    }
  }
};

onMounted(() => {
  loadNotifications();
});
</script>

<template>
  <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
    <!-- Header Halaman Notifikasi -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[#D0D7DE]">
      <div class="space-y-1">
        <div class="flex items-center gap-2">
          <router-link
            to="/dashboard"
            class="p-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] border border-[#D0D7DE] text-[#656D76] hover:text-[#1F2328] transition-colors inline-flex sm:hidden"
            title="Kembali ke Dashboard"
          >
            <ArrowLeft class="w-4 h-4" />
          </router-link>
          <h1 class="text-xl sm:text-2xl font-bold text-[#1F2328] tracking-tight flex items-center gap-2.5">
            <span class="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-[#24338A]">
              <Bell class="w-4 h-4" />
            </span>
            <span>Menu Notifikasi</span>
          </h1>
        </div>
        <p class="text-xs sm:text-sm text-[#656D76]">
          Informasi real-time bahan kimia baru yang ditambahkan dan pembaruan bagian kerja pabrik.
        </p>
      </div>

      <!-- Action Buttons -->
      <div class="flex items-center gap-2 self-start sm:self-auto">
        <button
          type="button"
          @click="loadNotifications"
          :disabled="isLoading"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] border border-[#D0D7DE] hover:border-[#8C959F] text-xs font-medium text-[#1F2328] transition-colors disabled:opacity-50"
        >
          <RefreshCw class="w-3.5 h-3.5 text-[#656D76]" :class="{ 'animate-spin': isLoading }" />
          <span>Segarkan</span>
        </button>

        <button
          v-if="unreadCount > 0"
          type="button"
          @click="markAllAsRead"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] border border-[#D0D7DE] hover:border-[#8C959F] text-xs font-medium text-[#1F2328] transition-colors"
        >
          <CheckCheck class="w-3.5 h-3.5 text-emerald-600" />
          <span>Tandai Sudah Dibaca</span>
        </button>
      </div>
    </div>

    <!-- Filter Bar -->
    <div class="flex items-center justify-between gap-3 flex-wrap bg-[#FFFFFF] border border-[#D0D7DE] p-2 rounded-lg shadow-sm">
      <div class="flex items-center gap-1.5">
        <button
          type="button"
          @click="selectedFilter = 'all'"
          class="px-3 py-1.5 rounded-md text-xs font-medium transition-colors"
          :class="selectedFilter === 'all' ? 'bg-[#24338A] text-white font-semibold' : 'text-[#656D76] hover:bg-[#F6F8FA] hover:text-[#1F2328]'"
        >
          Semua ({{ notifications.length }})
        </button>
        <button
          type="button"
          @click="selectedFilter = 'chemical'"
          class="px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5"
          :class="selectedFilter === 'chemical' ? 'bg-[#24338A] text-white font-semibold' : 'text-[#656D76] hover:bg-[#F6F8FA] hover:text-[#1F2328]'"
        >
          <FlaskConical class="w-3.5 h-3.5" :class="selectedFilter === 'chemical' ? 'text-white' : 'text-amber-600'" />
          <span>Bahan Kimia Baru</span>
        </button>
        <button
          type="button"
          @click="selectedFilter = 'line'"
          class="px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5"
          :class="selectedFilter === 'line' ? 'bg-[#24338A] text-white font-semibold' : 'text-[#656D76] hover:bg-[#F6F8FA] hover:text-[#1F2328]'"
        >
          <Layers class="w-3.5 h-3.5" :class="selectedFilter === 'line' ? 'text-white' : 'text-[#24338A]'" />
          <span>Perubahan Bagian</span>
        </button>
        <button
          type="button"
          @click="selectedFilter = 'raw_sds'"
          class="px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5"
          :class="selectedFilter === 'raw_sds' ? 'bg-[#24338A] text-white font-semibold' : 'text-[#656D76] hover:bg-[#F6F8FA] hover:text-[#1F2328]'"
        >
          <FileUp class="w-3.5 h-3.5" :class="selectedFilter === 'raw_sds' ? 'text-white' : 'text-purple-600'" />
          <span>SDS Raw Vendor</span>
        </button>
      </div>

      <div v-if="unreadCount > 0" class="text-[11px] font-mono text-[#24338A] px-2 py-0.5 rounded bg-blue-50 border border-blue-200 font-semibold">
        {{ unreadCount }} notifikasi belum dibaca
      </div>
    </div>

    <!-- Loading Skeleton -->
    <div v-if="isLoading && notifications.length === 0" class="py-16 text-center text-xs text-[#656D76] space-y-3">
      <RefreshCw class="w-6 h-6 mx-auto animate-spin text-[#24338A]" />
      <p>Memuat notifikasi keselamatan...</p>
    </div>

    <!-- Empty State -->
    <div 
      v-else-if="filteredNotifications.length === 0" 
      class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-lg p-12 text-center space-y-3 shadow-sm"
    >
      <div class="w-12 h-12 rounded-full bg-[#F6F8FA] border border-[#D0D7DE] flex items-center justify-center mx-auto text-[#656D76]">
        <BellOff class="w-6 h-6" />
      </div>
      <div class="space-y-1">
        <h3 class="text-sm font-semibold text-[#1F2328]">Belum Ada Notifikasi</h3>
        <p class="text-xs text-[#656D76] max-w-sm mx-auto leading-relaxed">
          Semua catatan pembaruan bahan kimia dan alokasi bagian produksi pabrik akan secara instan tercatat di sini.
        </p>
      </div>
    </div>

    <!-- Daftar Kartu Notifikasi -->
    <div v-else class="space-y-2.5">
      <div
        v-for="notif in filteredNotifications"
        :key="notif.id"
        @click="handleNotifClick(notif)"
        class="group relative p-4 rounded-lg border transition-all select-none"
        :class="[
          canOpenNotif(notif) ? 'cursor-pointer' : 'cursor-default',
          !isNotificationRead(notif.id) 
            ? 'bg-[#FFFFFF] border-[#24338A]/50 shadow-sm' 
            : 'bg-[#F6F8FA] border-[#D0D7DE] hover:border-[#8C959F]'
        ]"
      >
        <div class="flex items-start gap-3.5">
          <!-- Icon Badge Kategori -->
          <div 
            class="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 border"
            :class="[
              isRawSdsNotif(notif)
                ? 'bg-purple-50 text-purple-700 border-purple-200'
                : (notif.entity_type === 'chemical' || notif.type?.startsWith('chemical_')
                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                  : 'bg-blue-50 text-[#24338A] border-blue-200')
            ]"
          >
            <FileUp 
              v-if="isRawSdsNotif(notif)" 
              class="w-5 h-5" 
            />
            <FlaskConical 
              v-else-if="notif.entity_type === 'chemical' || notif.type?.startsWith('chemical_')" 
              class="w-5 h-5" 
            />
            <Layers 
              v-else 
              class="w-5 h-5" 
            />
          </div>

          <!-- Konten Teks -->
          <div class="flex-1 min-w-0 space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2 flex-wrap">
                <span 
                  class="text-[10px] font-mono px-2 py-0.5 rounded border font-medium"
                  :class="[
                    isRawSdsNotif(notif)
                      ? 'bg-purple-50 text-purple-700 border-purple-200'
                      : (notif.entity_type === 'chemical' || notif.type?.startsWith('chemical_')
                        ? 'bg-amber-50 text-amber-700 border-amber-200'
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
                  class="w-2 h-2 rounded-full bg-[#24338A] inline-block animate-pulse"
                  title="Belum dibaca"
                />
              </div>

              <!-- Timestamp -->
              <span class="text-xs text-[#656D76] font-mono flex items-center gap-1 flex-shrink-0">
                <Clock class="w-3 h-3" />
                {{ formatRelativeTime(notif.created_at) }}
              </span>
            </div>

            <!-- Judul -->
            <h3 
              class="text-sm font-semibold tracking-tight transition-colors text-[#1F2328]"
              :class="!isNotificationRead(notif.id) ? (canOpenNotif(notif) ? 'font-bold group-hover:text-[#24338A]' : 'font-bold') : 'text-[#1F2328]'"
            >
              {{ notif.title }}
            </h3>

            <!-- Pesan / Keterangan -->
            <p class="text-xs text-[#656D76] leading-relaxed">
              {{ notif.message }}
            </p>

            <!-- Metadata info & Button Action -->
            <div class="pt-2 flex items-center justify-between gap-2 border-t border-[#D0D7DE]">
              <div class="flex items-center gap-2 text-xs text-[#656D76] font-mono truncate">
                <span v-if="notif.metadata?.supplier_name" class="px-1.5 py-0.5 rounded bg-[#FFFFFF] border border-[#D0D7DE]">
                  Vendor: {{ notif.metadata.supplier_name }}
                </span>
                <span v-if="notif.metadata?.category" class="px-1.5 py-0.5 rounded bg-[#FFFFFF] border border-[#D0D7DE]">
                  {{ notif.metadata.category }}
                </span>
                <span v-if="notif.metadata?.location" class="px-1.5 py-0.5 rounded bg-[#FFFFFF] border border-[#D0D7DE]">
                  {{ notif.metadata.location }}
                </span>
              </div>

              <div class="flex items-center gap-1.5">
                <!-- Jika SDS Raw -->
                <template v-if="isRawSdsNotif(notif)">
                  <button
                    v-if="canOpenNotif(notif)"
                    type="button"
                    class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#F6F8FA] group-hover:bg-[#EAEFF2] border border-[#D0D7DE] text-xs font-medium text-[#1F2328] transition-colors"
                  >
                    <FileUp class="w-3.5 h-3.5 text-[#24338A]" />
                    <span>Buka Panel SDS Raw</span>
                    <ChevronRight class="w-3 h-3 text-[#656D76] group-hover:translate-x-0.5 transition-transform" />
                  </button>
                </template>

                <!-- Jika Bahan atau Bagian Produksi -->
                <template v-else>
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#F6F8FA] group-hover:bg-[#EAEFF2] border border-[#D0D7DE] text-xs font-medium text-[#1F2328] transition-colors"
                  >
                    <FileText 
                      v-if="notif.entity_type === 'chemical' || notif.type?.startsWith('chemical_')" 
                      class="w-3 h-3 text-[#24338A]" 
                    />
                    <Layers v-else class="w-3 h-3 text-[#24338A]" />
                    <span>{{ notif.entity_type === 'chemical' ? 'Lihat ADIS Q-SDS' : 'Buka Bagian' }}</span>
                    <ChevronRight class="w-3 h-3 text-[#656D76] group-hover:translate-x-0.5 transition-transform" />
                  </button>
                </template>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal Inline PDF Viewer -->
    <InlinePdfViewer
      v-if="isPdfOpen"
      :chemical="selectedPdfChemical"
      @close="isPdfOpen = false"
    />
  </div>
</template>
