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
  <header class="sticky top-0 z-40 bg-[#FFFFFF] border-b border-[#D0D7DE]">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div class="flex items-center justify-between h-14 gap-3">
        <!-- Brand Sisi Kiri: Logo ADF + Q-SDS + Navigasi Web App -->
        <div class="flex items-center gap-3 sm:gap-4">
          <router-link to="/" class="flex items-center gap-2 flex-shrink-0">
            <img src="/ADFlogo.png" alt="ADF" class="h-6 w-auto object-contain" />
            <span class="text-base font-bold text-[#1F2328] tracking-tight">
              Q-SDS
            </span>
          </router-link>

          <!-- Tautan Cepat Cari Bahan -->
          <router-link
            to="/search"
            class="text-xs font-medium text-[#656D76] hover:text-[#1F2328] px-2.5 py-1 rounded-md hover:bg-[#F6F8FA] transition-colors flex items-center gap-1.5 flex-shrink-0 border border-transparent"
            active-class="text-[#1F2328] bg-[#F6F8FA] border-[#D0D7DE]"
          >
            <Search class="w-3.5 h-3.5 text-[#656D76]" />
            <span class="hidden xs:inline">Cari Bahan</span>
          </router-link>

          <!-- Tautan Cepat Dashboard Karyawan -->
          <router-link
            to="/dashboard"
            class="text-xs font-medium text-[#656D76] hover:text-[#1F2328] px-2.5 py-1 rounded-md hover:bg-[#F6F8FA] transition-colors hidden md:flex items-center gap-1.5 flex-shrink-0 border border-transparent"
            active-class="text-[#1F2328] bg-[#F6F8FA] border-[#D0D7DE]"
          >
            <Layers class="w-3.5 h-3.5 text-[#656D76]" />
            <span>Dashboard</span>
          </router-link>
        </div>

        <!-- Sisi Kanan: Notifikasi, Status Minimalis, Scan QR, & Auth Controls -->
        <div class="flex items-center gap-2 sm:gap-2.5 flex-shrink-0">
          <!-- Tombol Menu Notifikasi Sistem -->
          <button
            type="button"
            @click="toggleNotificationsPanel()"
            class="relative p-2 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] border border-[#D0D7DE] text-[#1F2328] transition-colors"
            :class="{ 'border-[#24338A] bg-[#EEF2FF] text-[#24338A]': unreadCount > 0 }"
            title="Menu Notifikasi Sistem"
          >
            <Bell class="w-3.5 h-3.5" :class="{ 'text-[#24338A]': unreadCount > 0 }" />
            <!-- Badge Jumlah Belum Dibaca -->
            <span
              v-if="unreadCount > 0"
              class="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 bg-[#24338A] text-white text-[9px] font-bold rounded-full flex items-center justify-center border-2 border-[#FFFFFF] font-mono leading-none"
            >
              {{ unreadCount > 99 ? '99+' : unreadCount }}
            </span>
          </button>

          <!-- Indikator Status Jaringan & Sinkronisasi Offline Minimalis -->
          <div 
            class="flex items-center gap-2 px-2.5 py-1 rounded-md border border-[#D0D7DE] bg-[#F6F8FA] hover:bg-[#EAEFF2] transition-all cursor-pointer select-none text-[#1F2328]"
            :title="isSyncing ? syncMessage : (isOnline ? 'Terhubung. Klik untuk menyinkronkan ulang data offline.' : 'Status: Offline (Mode Offline Aktif)')"
            @click="isOnline && triggerSeamlessSync({ force: true })"
          >
            <!-- Sedang Sinkronisasi Latar Belakang -->
            <template v-if="isSyncing">
              <RefreshCw class="w-3 h-3 text-[#24338A] animate-spin flex-shrink-0" />
              <span class="text-[10px] text-[#1F2328] font-mono hidden sm:inline truncate max-w-[130px]">
                {{ syncMessage }}
              </span>
            </template>

            <!-- Baru Saja Selesai Sinkronisasi -->
            <template v-else-if="syncStatus === 'completed'">
              <CheckCircle2 class="w-3 h-3 text-emerald-600 flex-shrink-0" />
              <span class="text-[10px] text-emerald-700 font-mono hidden sm:inline">
                Siap Offline
              </span>
            </template>

            <!-- Status Normal Online / Offline -->
            <template v-else>
              <span 
                class="w-2 h-2 rounded-full flex-shrink-0"
                :class="isOnline ? 'bg-emerald-500' : 'bg-neutral-400'"
              ></span>
              <span class="text-[11px] text-[#1F2328] font-mono hidden xs:inline">
                {{ isOnline ? 'Online' : 'Offline' }}
              </span>
            </template>
          </div>

          <!-- Tombol Aksi Utama: Scan QR (ADF Blue) -->
          <router-link 
            to="/scanner" 
            class="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-white bg-[#24338A] hover:bg-[#1B2773] transition-colors"
          >
            <QrCode class="w-3.5 h-3.5" />
            <span>Scan QR</span>
          </router-link>

          <!-- KONDISI JIKA ADMIN LOGIN -->
          <template v-if="isAdmin">
            <router-link 
              to="/admin" 
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-[#1F2328] bg-[#F6F8FA] hover:bg-[#EAEFF2] border border-[#D0D7DE] transition-colors"
              title="Panel Administrator"
            >
              <Settings class="w-3.5 h-3.5 text-[#24338A]" />
              <span class="hidden sm:inline">Admin</span>
            </router-link>

            <button
              @click="handleLogout"
              class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-[#656D76] hover:text-[#1F2328] bg-[#F6F8FA] hover:bg-[#EAEFF2] border border-[#D0D7DE] transition-colors"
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
              class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-[#656D76] hover:text-[#1F2328] bg-[#F6F8FA] hover:bg-[#EAEFF2] border border-[#D0D7DE] transition-colors"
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
