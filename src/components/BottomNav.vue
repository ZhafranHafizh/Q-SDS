<script setup>
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { 
  Home, 
  Layers, 
  QrCode, 
  Settings, 
  Lock, 
  LogOut,
  Download
} from 'lucide-vue-next';
import { isAdmin, logoutAdmin } from '../lib/auth';
import { isInstallAvailable, triggerInstallApp } from '../lib/pwa-install';

const route = useRoute();
const router = useRouter();

const handleLogout = async () => {
  await logoutAdmin();
  router.replace('/');
};

const handleDownloadClick = async () => {
  if (isInstallAvailable.value) {
    await triggerInstallApp();
  } else {
    router.push('/');
  }
};
</script>

<template>
  <nav 
    class="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#111111] border-t border-[#262626] no-print"
    aria-label="Navigasi Bawah"
  >
    <div class="max-w-lg mx-auto px-4 h-16 flex items-center justify-between relative">
      <!-- Item 1: Beranda -->
      <router-link
        to="/"
        class="flex-1 flex flex-col items-center justify-center py-1 text-center transition-colors group"
        :class="route.path === '/' ? 'text-white' : 'text-[#888888] hover:text-[#E5E5E5]'"
      >
        <Home class="w-5 h-5 mb-0.5 transition-transform group-hover:scale-105" />
        <span class="text-[10px] font-medium tracking-tight">Beranda</span>
      </router-link>

      <!-- Item 2: Dashboard Lini -->
      <router-link
        to="/dashboard"
        class="flex-1 flex flex-col items-center justify-center py-1 text-center transition-colors group"
        :class="route.path === '/dashboard' || route.path.startsWith('/line/') ? 'text-white' : 'text-[#888888] hover:text-[#E5E5E5]'"
      >
        <Layers class="w-5 h-5 mb-0.5 transition-transform group-hover:scale-105" />
        <span class="text-[10px] font-medium tracking-tight">Dashboard</span>
      </router-link>

      <!-- TOMBOL BULAT BESAR: SCAN QR (CENTER ACTION) -->
      <div class="flex-1 flex flex-col items-center justify-center -translate-y-4">
        <router-link
          to="/scanner"
          class="w-14 h-14 rounded-full bg-[#E9543B] hover:bg-[#D8432A] active:scale-95 text-white flex items-center justify-center shadow-lg border-4 border-[#000000] transition-all"
          :class="{ 'ring-2 ring-[#E9543B] ring-offset-2 ring-offset-black': route.path === '/scanner' }"
          title="Buka Kamera Scan QR"
        >
          <QrCode class="w-6 h-6 stroke-[2.2]" />
        </router-link>
        <span 
          class="text-[10px] font-bold tracking-tight mt-1"
          :class="route.path === '/scanner' ? 'text-[#E9543B]' : 'text-white'"
        >
          Scan QR
        </span>
      </div>

      <!-- KONDISI JIKA ADMIN LOGIN -->
      <template v-if="isAdmin">
        <!-- Item 3 (Admin): Panel Admin -->
        <router-link
          to="/admin"
          class="flex-1 flex flex-col items-center justify-center py-1 text-center transition-colors group"
          :class="route.path === '/admin' ? 'text-[#E9543B]' : 'text-[#888888] hover:text-[#E5E5E5]'"
        >
          <Settings class="w-5 h-5 mb-0.5 transition-transform group-hover:scale-105" />
          <span class="text-[10px] font-medium tracking-tight">Admin</span>
        </router-link>

        <!-- Item 4 (Admin): Logout -->
        <button
          type="button"
          @click="handleLogout"
          class="flex-1 flex flex-col items-center justify-center py-1 text-center text-[#888888] hover:text-red-400 transition-colors group"
          title="Keluar dari akun admin"
        >
          <LogOut class="w-5 h-5 mb-0.5 transition-transform group-hover:scale-105" />
          <span class="text-[10px] font-medium tracking-tight">Keluar</span>
        </button>
      </template>

      <!-- KONDISI JIKA KARYAWAN BIASA / BELUM LOGIN -->
      <template v-else>
        <!-- Item 3 (Karyawan): Download / Panduan PWA -->
        <button
          type="button"
          @click="handleDownloadClick"
          class="flex-1 flex flex-col items-center justify-center py-1 text-center text-[#888888] hover:text-white transition-colors group"
          title="Pasang Web App"
        >
          <Download class="w-5 h-5 mb-0.5 transition-transform group-hover:scale-105" />
          <span class="text-[10px] font-medium tracking-tight">Pasang App</span>
        </button>

        <!-- Item 4 (Karyawan): Login Admin -->
        <router-link
          to="/login"
          class="flex-1 flex flex-col items-center justify-center py-1 text-center transition-colors group"
          :class="route.path === '/login' ? 'text-white' : 'text-[#888888] hover:text-[#E5E5E5]'"
        >
          <Lock class="w-5 h-5 mb-0.5 transition-transform group-hover:scale-105" />
          <span class="text-[10px] font-medium tracking-tight">Login</span>
        </router-link>
      </template>
    </div>
  </nav>
</template>
