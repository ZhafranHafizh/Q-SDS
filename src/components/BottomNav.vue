<script setup>
import { ref, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { 
  Home, 
  Layers, 
  QrCode, 
  Settings, 
  Lock, 
  ShieldCheck
} from 'lucide-vue-next';
import { isAdmin, logoutAdmin } from '../lib/auth';
import { unreadCount } from '../lib/notification-store';
import SettingsModal from './SettingsModal.vue';

const route = useRoute();
const router = useRouter();

const isSettingsOpen = ref(false);

const handleLogout = async () => {
  await logoutAdmin();
  router.replace('/');
};
</script>

<template>
  <nav 
    class="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FFFFFF] border-t border-[#D0D7DE] no-print"
    aria-label="Navigasi Bawah"
  >
    <div class="max-w-lg mx-auto px-4 h-16 flex items-center justify-between relative">
      <!-- Item 1: Beranda -->
      <router-link
        to="/"
        class="flex-1 flex flex-col items-center justify-center py-1 text-center transition-colors group"
        :class="route.path === '/' ? 'text-[#24338A]' : 'text-[#656D76] hover:text-[#1F2328]'"
      >
        <Home class="w-5 h-5 mb-0.5 transition-transform group-hover:scale-105" />
        <span class="text-[10px] font-medium tracking-tight">Beranda</span>
      </router-link>

      <!-- Item 2: Dashboard Lini -->
      <router-link
        to="/dashboard"
        class="flex-1 flex flex-col items-center justify-center py-1 text-center transition-colors group"
        :class="route.path === '/dashboard' || route.path.startsWith('/line/') ? 'text-[#24338A]' : 'text-[#656D76] hover:text-[#1F2328]'"
      >
        <Layers class="w-5 h-5 mb-0.5 transition-transform group-hover:scale-105" />
        <span class="text-[10px] font-medium tracking-tight">Dashboard</span>
      </router-link>

      <!-- TOMBOL BULAT BESAR: SCAN QR (CENTER ACTION) -->
      <div class="flex-1 flex flex-col items-center justify-center -translate-y-4">
        <router-link
          to="/scanner"
          class="w-14 h-14 rounded-full bg-[#24338A] hover:bg-[#1B2773] active:scale-95 text-white flex items-center justify-center shadow-lg border-4 border-[#FFFFFF] transition-all"
          :class="{ 'ring-2 ring-[#24338A] ring-offset-2 ring-offset-white': route.path === '/scanner' }"
          title="Buka Kamera Scan QR"
        >
          <QrCode class="w-6 h-6 stroke-[2.2]" />
        </router-link>
        <span 
          class="text-[10px] font-bold tracking-tight mt-1"
          :class="route.path === '/scanner' ? 'text-[#24338A]' : 'text-[#1F2328]'"
        >
          Scan QR
        </span>
      </div>

      <!-- Item 4: Menu Setting (Tersedia untuk Semua Pengguna) -->
      <button
        type="button"
        @click="isSettingsOpen = true"
        class="flex-1 flex flex-col items-center justify-center py-1 text-center transition-colors group relative"
        :class="isSettingsOpen ? 'text-[#24338A]' : 'text-[#656D76] hover:text-[#1F2328]'"
        title="Pengaturan Aplikasi"
      >
        <div class="relative">
          <Settings class="w-5 h-5 mb-0.5 transition-transform group-hover:scale-105" />
          <span
            v-if="unreadCount > 0"
            class="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-[#24338A] ring-2 ring-[#FFFFFF]"
          />
        </div>
        <span class="text-[10px] font-medium tracking-tight">Setting</span>
      </button>

      <!-- Item 5: Login (Pengunjung) atau Panel Admin (Jika Login) -->
      <router-link
        v-if="isAdmin"
        to="/admin"
        class="flex-1 flex flex-col items-center justify-center py-1 text-center transition-colors group"
        :class="route.path === '/admin' ? 'text-[#24338A]' : 'text-[#656D76] hover:text-[#1F2328]'"
        title="Panel Administrator"
      >
        <ShieldCheck class="w-5 h-5 mb-0.5 transition-transform group-hover:scale-105" />
        <span class="text-[10px] font-medium tracking-tight">Admin</span>
      </router-link>

      <router-link
        v-else
        to="/login"
        class="flex-1 flex flex-col items-center justify-center py-1 text-center transition-colors group"
        :class="route.path === '/login' ? 'text-[#24338A]' : 'text-[#656D76] hover:text-[#1F2328]'"
        title="Login Administrator"
      >
        <Lock class="w-5 h-5 mb-0.5 transition-transform group-hover:scale-105" />
        <span class="text-[10px] font-medium tracking-tight">Login</span>
      </router-link>
    </div>

    <!-- Modal Pengaturan Aplikasi -->
    <SettingsModal :is-open="isSettingsOpen" @close="isSettingsOpen = false" />
  </nav>
</template>
