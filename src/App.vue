<script setup>
import { ref, onMounted } from 'vue';
import AppHeader from './components/AppHeader.vue';
import BottomNav from './components/BottomNav.vue';
import ToastNotification from './components/ToastNotification.vue';
import { RefreshCw, AlertTriangle } from 'lucide-vue-next';

import { triggerSeamlessSync } from './lib/background-sync';

// Deteksi pembaruan Service Worker
const updateAvailable = ref(false);

const reloadApp = () => {
  window.location.reload();
};

onMounted(() => {
  window.addEventListener('swUpdated', () => {
    updateAvailable.value = true;
  });

  // Seamless background sync otomatis saat app dibuka & ada koneksi internet (hanya jika auto-sync aktif)
  if (typeof navigator !== 'undefined' && navigator.onLine) {
    setTimeout(() => {
      triggerSeamlessSync({ force: false });
    }, 800);
  }

  window.addEventListener('online', () => {
    triggerSeamlessSync({ force: false });
  });
});
</script>

<template>
  <div class="min-h-screen bg-[#F6F8FA] text-[#1F2328] flex flex-col font-sans app-container selection:bg-[#24338A] selection:text-white">
    <!-- Running Text Demo Notice di Bagian Paling Atas Halaman -->
    <div class="bg-[#FFF8C5] border-b border-[#D4A72C] text-[#594214] text-[11px] sm:text-xs py-1 overflow-hidden flex items-center select-none no-print relative z-40">
      <div class="flex items-center gap-1.5 px-2.5 sm:px-3 bg-[#FFF8C5] z-10 flex-shrink-0 border-r border-[#D4A72C] text-[#9A6700] font-mono font-bold tracking-wider uppercase text-[10px]">
        <AlertTriangle class="w-3.5 h-3.5 flex-shrink-0 text-[#9A6700]" />
        <span>DEMO</span>
      </div>
      <div class="overflow-hidden flex-1 relative whitespace-nowrap">
        <div class="animate-marquee-infinite">
          <span class="mx-6 text-[#594214] font-mono text-[11px] tracking-wide inline-flex items-center gap-2">
            <span>This is a demo version; please contact the developer to proceed with the development of the actual system. This version may be discontinued at any time; do not use it in a production environment.</span>
            <span class="text-[#9A6700]">&bull;</span>
          </span>
          <span class="mx-6 text-[#594214] font-mono text-[11px] tracking-wide inline-flex items-center gap-2">
            <span>This is a demo version; please contact the developer to proceed with the development of the actual system. This version may be discontinued at any time; do not use it in a production environment.</span>
            <span class="text-[#9A6700]">&bull;</span>
          </span>
        </div>
      </div>
    </div>

    <!-- Header Q-SDS -->
    <AppHeader />

    <!-- Notifikasi Pembaruan Flat -->
    <div 
      v-if="updateAvailable" 
      class="bg-[#FFFFFF] border-b border-[#D0D7DE] text-[#1F2328] text-xs px-4 py-2 flex items-center justify-between no-print"
    >
      <div class="flex items-center gap-2">
        <RefreshCw class="w-3.5 h-3.5 text-[#24338A] animate-spin" />
        <span class="text-[#656D76]">Pembaruan data keselamatan tersedia.</span>
      </div>
      <button 
        @click="reloadApp" 
        class="px-2.5 py-1 bg-[#24338A] hover:bg-[#1B2773] text-white rounded text-xs font-semibold transition-colors"
      >
        Muat Ulang
      </button>
    </div>

    <!-- Konten Utama (Diberi padding-bottom di mobile agar tidak tertutup BottomNav, normal di desktop) -->
    <main class="flex-1 pb-24 md:pb-8">
      <router-view v-slot="{ Component }">
        <keep-alive include="HomeView">
          <component :is="Component" />
        </keep-alive>
      </router-view>
    </main>

    <!-- Footer Fungsional & Flat Khas GitHub Light (Diberi margin-bottom di mobile untuk ruang BottomNav, normal di desktop) -->
    <footer class="bg-[#FFFFFF] border-t border-[#D0D7DE] py-5 px-4 mb-16 md:mb-0 text-[#656D76] text-xs no-print">
      <div class="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
        <div class="flex items-center gap-2">
          <span class="font-bold text-[#1F2328]">Q-SDS</span>
          <span>&bull;</span>
          <span class="text-[#656D76]">Sistem Informasi Keselamatan Bahan Kimia</span>
        </div>

        <div class="flex items-center gap-4 text-[11px] text-[#656D76]">
          <router-link to="/" class="hover:text-[#1F2328] transition-colors">Beranda</router-link>
          <span>&bull;</span>
          <router-link to="/dashboard" class="hover:text-[#1F2328] transition-colors">Dashboard</router-link>
          <span>&bull;</span>
          <router-link to="/scanner" class="hover:text-[#1F2328] transition-colors">Scan QR</router-link>
          <span>&bull;</span>
          <router-link to="/admin" class="hover:text-[#1F2328] transition-colors">Panel Admin</router-link>
        </div>
      </div>
    </footer>

    <!-- NAVBAR DI BAWAH (BOTTOM NAVIGATION BAR DENGAN TOMBOL BULAT BESAR SCAN QR) -->
    <BottomNav />

    <!-- FLOATING PUSH TOAST NOTIFICATIONS (POPUP INTERAKTIF EHS) -->
    <ToastNotification />
  </div>
</template>
