<script setup>
import { ref, onMounted } from 'vue';
import AppHeader from './components/AppHeader.vue';
import BottomNav from './components/BottomNav.vue';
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
  <div class="min-h-screen bg-[#000000] text-[#E5E5E5] flex flex-col font-sans app-container selection:bg-[#E9543B] selection:text-white">
    <!-- Running Text Demo Notice di Bagian Paling Atas Halaman -->
    <div class="bg-[#0e0e0e] border-b border-[#262626] text-[#E5E5E5] text-[11px] sm:text-xs py-1.5 overflow-hidden flex items-center select-none no-print relative z-40">
      <div class="flex items-center gap-1.5 px-2.5 sm:px-3 bg-[#0e0e0e] z-10 flex-shrink-0 border-r border-[#262626] text-[#E9543B] font-mono font-bold tracking-wider uppercase text-[10px] shadow-[3px_0_8px_rgba(0,0,0,0.6)]">
        <AlertTriangle class="w-3.5 h-3.5 flex-shrink-0 text-[#E9543B]" />
        <span>DEMO</span>
      </div>
      <div class="overflow-hidden flex-1 relative whitespace-nowrap">
        <div class="animate-marquee-infinite">
          <span class="mx-6 text-neutral-300 font-mono text-[11px] tracking-wide inline-flex items-center gap-2">
            <span>This is a demo version; please contact the developer to proceed with the development of the actual system. This version may be discontinued at any time; do not use it in a production environment.</span>
            <span class="text-[#E9543B]">&bull;</span>
          </span>
          <span class="mx-6 text-neutral-300 font-mono text-[11px] tracking-wide inline-flex items-center gap-2">
            <span>This is a demo version; please contact the developer to proceed with the development of the actual system. This version may be discontinued at any time; do not use it in a production environment.</span>
            <span class="text-[#E9543B]">&bull;</span>
          </span>
        </div>
      </div>
    </div>

    <!-- Header MSDSIS -->
    <AppHeader />

    <!-- Notifikasi Pembaruan Flat -->
    <div 
      v-if="updateAvailable" 
      class="bg-[#111111] border-b border-[#E9543B] text-white text-xs px-4 py-2 flex items-center justify-between no-print"
    >
      <div class="flex items-center gap-2">
        <RefreshCw class="w-3.5 h-3.5 text-[#E9543B] animate-spin" />
        <span class="text-[#E5E5E5]">Pembaruan data keselamatan tersedia.</span>
      </div>
      <button 
        @click="reloadApp" 
        class="px-2.5 py-1 bg-[#E9543B] hover:bg-[#D8432A] text-white rounded text-xs font-semibold transition-colors"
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

    <!-- Footer Fungsional & Flat Khas GitHub Dark (Diberi margin-bottom di mobile untuk ruang BottomNav, normal di desktop) -->
    <footer class="bg-[#000000] border-t border-[#262626] py-5 px-4 mb-16 md:mb-0 text-[#888888] text-xs no-print">
      <div class="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
        <div class="flex items-center gap-2">
          <span class="font-bold text-white">MSDSIS</span>
          <span>&bull;</span>
          <span class="text-[#E5E5E5]">ADIS Q-SDS Information System</span>
        </div>

        <div class="flex items-center gap-4 text-[11px] text-[#888888]">
          <router-link to="/" class="hover:text-white transition-colors">Beranda</router-link>
          <span>&bull;</span>
          <router-link to="/dashboard" class="hover:text-white transition-colors">Dashboard</router-link>
          <span>&bull;</span>
          <router-link to="/scanner" class="hover:text-white transition-colors">Scan QR</router-link>
          <span>&bull;</span>
          <router-link to="/admin" class="hover:text-white transition-colors">Panel Admin</router-link>
        </div>
      </div>
    </footer>

    <!-- NAVBAR DI BAWAH (BOTTOM NAVIGATION BAR DENGAN TOMBOL BULAT BESAR SCAN QR) -->
    <BottomNav />
  </div>
</template>
