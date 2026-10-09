<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { QrCode, Settings, LogOut, Lock, Layers, RefreshCw, CheckCircle2, Search, Bell } from 'lucide-vue-next';
import { isAdmin, currentUser, logoutAdmin } from '../lib/auth';
import { isSyncing, syncStatus, syncMessage, triggerSeamlessSync } from '../lib/background-sync';
import { unreadCount, toggleNotificationsPanel } from '../lib/notification-store';
import NotificationsModal from './NotificationsModal.vue';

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
      <div class="flex items-center justify-between h-14 gap-3">
        <!-- Brand Sisi Kiri: MSDSIS + Subtitle + Navigasi Web App -->
        <div class="flex items-center gap-3 sm:gap-4">
          <router-link to="/" class="flex items-center flex-shrink-0">
            <span class="text-base font-bold text-[#FFFFFF] tracking-tight">
              Q-SDS
            </span>
            <span class="text-xs text-[#E5E5E5] font-normal hidden md:inline ml-2.5 pl-2.5 border-l border-[#262626]">
              ADIS Q-SDS Information System
            </span>
          </router-link>

          <!-- Tautan Cepat Cari Bahan -->
          <router-link
            to="/search"
            class="text-xs font-medium text-[#E5E5E5] hover:text-white px-2.5 py-1 rounded hover:bg-[#111111] transition-colors flex items-center gap-1.5 flex-shrink-0"
            active-class="text-white bg-[#111111] border border-[#262626]"
          >
            <Search class="w-3.5 h-3.5 text-[#888888]" />
            <span class="hidden xs:inline">Cari Bahan</span>
          </router-link>

          <!-- Tautan Cepat Dashboard Karyawan (Hanya tampil di Desktop/Tablet, di mobile sudah ada di navigasi bawah) -->
          <router-link
            to="/dashboard"
            class="text-xs font-medium text-[#E5E5E5] hover:text-white px-2.5 py-1 rounded hover:bg-[#111111] transition-colors hidden md:flex items-center gap-1.5 flex-shrink-0"
            active-class="text-white bg-[#111111] border border-[#262626]"
          >
            <Layers class="w-3.5 h-3.5 text-[#888888]" />
            <span>Dashboard</span>
          </router-link>
        </div>

        <!-- Sisi Kanan: Notifikasi, Status Minimalis, Scan QR, & Auth Controls -->
        <div class="flex items-center gap-2 sm:gap-2.5 flex-shrink-0">
          <!-- Tombol Menu Notifikasi Sistem -->
          <button
            type="button"
            @click="toggleNotificationsPanel()"
            class="relative p-2 rounded-md bg-[#111111] hover:bg-[#222222] border border-[#262626] text-[#E5E5E5] hover:text-white transition-colors"
            :class="{ 'border-[#E9543B]/60 text-white bg-[#1a1412]': unreadCount > 0 }"
            title="Menu Notifikasi Sistem"
          >
            <Bell class="w-3.5 h-3.5" :class="{ 'text-[#E9543B]': unreadCount > 0 }" />
            <!-- Badge Jumlah Belum Dibaca -->
            <span
              v-if="unreadCount > 0"
              class="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 bg-[#E9543B] text-white text-[9px] font-bold rounded-full flex items-center justify-center border-2 border-[#000000] font-mono leading-none"
            >
              {{ unreadCount > 99 ? '99+' : unreadCount }}
            </span>
          </button>

          <!-- Indikator Status Jaringan & Sinkronisasi Offline Minimalis -->
          <div 
            class="flex items-center gap-2 px-2.5 py-1 rounded border border-[#262626] bg-[#111111] transition-all cursor-pointer select-none"
            :title="isSyncing ? syncMessage : (isOnline ? 'Terhubung. Klik untuk menyinkronkan ulang data offline.' : 'Status: Offline (Mode Offline Aktif)')"
            @click="isOnline && triggerSeamlessSync({ force: true })"
          >
            <!-- Sedang Sinkronisasi Latar Belakang -->
            <template v-if="isSyncing">
              <RefreshCw class="w-3 h-3 text-[#E9543B] animate-spin flex-shrink-0" />
              <span class="text-[10px] text-white font-mono hidden sm:inline truncate max-w-[130px]">
                {{ syncMessage }}
              </span>
            </template>

            <!-- Baru Saja Selesai Sinkronisasi -->
            <template v-else-if="syncStatus === 'completed'">
              <CheckCircle2 class="w-3 h-3 text-emerald-400 flex-shrink-0" />
              <span class="text-[10px] text-emerald-400 font-mono hidden sm:inline">
                Siap Offline
              </span>
            </template>

            <!-- Status Normal Online / Offline -->
            <template v-else>
              <span 
                class="w-2 h-2 rounded-full flex-shrink-0"
                :class="isOnline ? 'bg-emerald-500' : 'bg-neutral-500'"
              ></span>
              <span class="text-[11px] text-[#E5E5E5] font-mono hidden xs:inline">
                {{ isOnline ? 'Online' : 'Offline' }}
              </span>
            </template>
          </div>

          <!-- Tombol Aksi Utama: Scan QR (Hanya Tampil di Layar Sedang/Besar, di Mobile Sudah Ada di Navigasi Bawah) -->
          <router-link 
            to="/scanner" 
            class="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-[#FFFFFF] bg-[#E9543B] hover:bg-[#D8432A] transition-colors"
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

    <!-- Panel Drawer Menu Notifikasi -->
    <NotificationsModal />
  </header>
</template>
