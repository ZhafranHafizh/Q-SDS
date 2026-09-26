<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { QrCode, Settings } from 'lucide-vue-next';

const router = useRouter();
const isOnline = ref(typeof navigator !== 'undefined' ? navigator.onLine : true);

const updateOnlineStatus = () => {
  isOnline.value = navigator.onLine;
};

onMounted(() => {
  window.addEventListener('online', updateOnlineStatus);
  window.addEventListener('offline', updateOnlineStatus);
});

onUnmounted(() => {
  window.removeEventListener('online', updateOnlineStatus);
  window.removeEventListener('offline', updateOnlineStatus);
});
</script>

<template>
  <header class="sticky top-0 z-40 bg-[#000000] border-b border-[#262626]">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div class="flex items-center justify-between h-14">
        <!-- Brand Sisi Kiri: MSDSIS (White) + MSDS Information System (Mercury) -->
        <router-link to="/" class="flex items-center">
          <span class="text-base font-bold text-[#FFFFFF] tracking-tight">
            MSDSIS
          </span>
          <span class="text-xs text-[#E5E5E5] font-normal hidden sm:inline ml-2.5 pl-2.5 border-l border-[#262626]">
            MSDS Information System
          </span>
        </router-link>

        <!-- Sisi Kanan: Status Minimalis & Tombol Datar -->
        <div class="flex items-center gap-2 sm:gap-3">
          <!-- Indikator Status Jaringan Minimalis (Hanya Titik Bulat Bersih) -->
          <div 
            class="flex items-center gap-2 px-2.5 py-1 rounded border border-[#262626] bg-[#111111]"
            :title="isOnline ? 'Status: Online' : 'Status: Offline (Luring)'"
          >
            <span 
              class="w-2 h-2 rounded-full flex-shrink-0"
              :class="isOnline ? 'bg-emerald-500' : 'bg-neutral-500'"
            ></span>
            <span class="text-[11px] text-[#E5E5E5] font-mono">
              {{ isOnline ? 'Online' : 'Offline' }}
            </span>
          </div>

          <!-- Tombol Navigasi Sekunder (Admin) -->
          <router-link 
            to="/admin" 
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-[#E5E5E5] hover:text-[#FFFFFF] bg-[#111111] hover:bg-[#222222] border border-[#262626] transition-colors"
          >
            <Settings class="w-3.5 h-3.5" />
            <span class="hidden sm:inline">Admin</span>
          </router-link>

          <!-- Tombol Aksi Utama (Scan QR) -->
          <router-link 
            to="/scanner" 
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-[#FFFFFF] bg-[#E9543B] hover:bg-[#D8432A] transition-colors"
          >
            <QrCode class="w-3.5 h-3.5" />
            <span>Scan QR</span>
          </router-link>
        </div>
      </div>
    </div>
  </header>
</template>
