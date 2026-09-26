<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { QrCode, Settings, LogOut, Lock, Layers } from 'lucide-vue-next';
import { isAdmin, currentUser, logoutAdmin } from '../lib/auth';

const router = useRouter();
const isOnline = ref(typeof navigator !== 'undefined' ? navigator.onLine : true);

const updateOnlineStatus = () => {
  isOnline.value = navigator.onLine;
};

const handleLogout = async () => {
  await logoutAdmin();
  router.replace('/');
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
        <!-- Brand Sisi Kiri: MSDSIS + Subtitle + Navigasi Web App -->
        <div class="flex items-center gap-4">
          <router-link to="/" class="flex items-center">
            <span class="text-base font-bold text-[#FFFFFF] tracking-tight">
              MSDSIS
            </span>
            <span class="text-xs text-[#E5E5E5] font-normal hidden md:inline ml-2.5 pl-2.5 border-l border-[#262626]">
              MSDS Information System
            </span>
          </router-link>

          <!-- Tautan Cepat Dashboard Karyawan -->
          <router-link
            to="/dashboard"
            class="text-xs font-medium text-[#E5E5E5] hover:text-white px-2.5 py-1 rounded hover:bg-[#111111] transition-colors flex items-center gap-1.5"
            active-class="text-white bg-[#111111] border border-[#262626]"
          >
            <Layers class="w-3.5 h-3.5 text-[#888888]" />
            <span>Dashboard</span>
          </router-link>
        </div>

        <!-- Sisi Kanan: Status Minimalis, Scan QR, & Auth Controls -->
        <div class="flex items-center gap-2 sm:gap-2.5">
          <!-- Indikator Status Jaringan Minimalis -->
          <div 
            class="flex items-center gap-2 px-2.5 py-1 rounded border border-[#262626] bg-[#111111]"
            :title="isOnline ? 'Status: Online' : 'Status: Offline (Luring)'"
          >
            <span 
              class="w-2 h-2 rounded-full flex-shrink-0"
              :class="isOnline ? 'bg-emerald-500' : 'bg-neutral-500'"
            ></span>
            <span class="text-[11px] text-[#E5E5E5] font-mono hidden xs:inline">
              {{ isOnline ? 'Online' : 'Offline' }}
            </span>
          </div>

          <!-- Tombol Aksi Utama: Scan QR (Selalu Tersedia untuk Karyawan & Admin) -->
          <router-link 
            to="/scanner" 
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-[#FFFFFF] bg-[#E9543B] hover:bg-[#D8432A] transition-colors"
          >
            <QrCode class="w-3.5 h-3.5" />
            <span>Scan QR</span>
          </router-link>

          <!-- KONDISI JIKA ADMIN LOGIN -->
          <template v-if="isAdmin">
            <router-link 
              to="/admin" 
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-[#E5E5E5] hover:text-[#FFFFFF] bg-[#111111] hover:bg-[#222222] border border-[#262626] transition-colors"
              title="Panel Administrator"
            >
              <Settings class="w-3.5 h-3.5 text-[#E9543B]" />
              <span class="hidden sm:inline">Admin</span>
            </router-link>

            <button
              @click="handleLogout"
              class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-neutral-400 hover:text-white bg-[#111111] hover:bg-[#222222] border border-[#262626] transition-colors"
              title="Keluar dari sesi admin"
            >
              <LogOut class="w-3.5 h-3.5" />
              <span class="hidden md:inline">Keluar</span>
            </button>
          </template>

          <!-- KONDISI JIKA BELUM LOGIN (Karyawan Biasa / Tamu) -->
          <template v-else>
            <router-link 
              to="/login" 
              class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-[#888888] hover:text-[#FFFFFF] bg-[#111111] hover:bg-[#222222] border border-[#262626] transition-colors"
              title="Login Administrator"
            >
              <Lock class="w-3.5 h-3.5" />
              <span class="hidden sm:inline">Login Admin</span>
            </router-link>
          </template>
        </div>
      </div>
    </div>
  </header>
</template>
