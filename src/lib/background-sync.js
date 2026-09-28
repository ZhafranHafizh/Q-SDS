import { ref } from 'vue';
import { syncAllAppData } from './pdf-cache';

/**
 * Pengelola status sinkronisasi data offline di latar belakang (Seamless Background Sync)
 */
export const isSyncing = ref(false);
export const syncStatus = ref('idle'); // 'idle' | 'syncing' | 'completed' | 'error'
export const syncMessage = ref('');
export const lastSyncTime = ref(null);
export const syncStats = ref(null);
export const isAutoSyncEnabled = ref(true);

export function initAutoSyncSetting() {
  if (typeof localStorage !== 'undefined') {
    const val = localStorage.getItem('msds_auto_sync_enabled');
    if (val !== null) {
      isAutoSyncEnabled.value = val === 'true';
    }
  }
}

export function setAutoSyncEnabled(enabled) {
  isAutoSyncEnabled.value = enabled;
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('msds_auto_sync_enabled', String(enabled));
  }
}

export function initSyncStatus() {
  initAutoSyncSetting();
  if (typeof localStorage !== 'undefined') {
    const stored = localStorage.getItem('msds_last_full_sync');
    if (stored) {
      lastSyncTime.value = new Date(stored);
    }
    const statsStored = localStorage.getItem('msds_sync_stats');
    if (statsStored) {
      try {
        syncStats.value = JSON.parse(statsStored);
      } catch (e) {}
    }
  }
}

let syncTimeout = null;

/**
 * Menjalankan sinkronisasi senyap di latar belakang tanpa memblokir layar pengguna
 * @param {Object} options
 * @param {boolean} options.force - Jalankan paksa tanpa mempedulikan jeda waktu
 */
export async function triggerSeamlessSync({ force = false } = {}) {
  if (typeof window === 'undefined') return;
  if (!navigator.onLine) {
    syncStatus.value = 'idle';
    return;
  }

  // Jika auto-sync dinonaktifkan oleh pengguna di menu Setting dan bukan force (manual), batalkan
  if (!force && !isAutoSyncEnabled.value) {
    return;
  }

  // Jika sedang berjalan, hindari eksekusi ganda
  if (isSyncing.value) return;

  initSyncStatus();

  // Jika tidak dipaksa, hindari eksekusi dobel jika baru saja sinkron < 20 detik lalu
  if (!force && lastSyncTime.value) {
    const elapsedSeconds = (Date.now() - lastSyncTime.value.getTime()) / 1000;
    if (elapsedSeconds < 20) {
      return;
    }
  }

  isSyncing.value = true;
  syncStatus.value = 'syncing';
  syncMessage.value = 'Menyinkronkan data...';

  try {
    const result = await syncAllAppData((p) => {
      if (p.stage === 'pdf') {
        syncMessage.value = `Menyimpan PDF (${p.current}/${p.total})...`;
      } else if (p.stage === 'data') {
        syncMessage.value = 'Memperbarui master data...';
      }
    });

    initSyncStatus();
    syncStatus.value = 'completed';
    syncMessage.value = 'Data offline siap!';

    if (syncTimeout) clearTimeout(syncTimeout);
    syncTimeout = setTimeout(() => {
      syncStatus.value = 'idle';
      syncMessage.value = '';
    }, 4000);

    return result;
  } catch (err) {
    console.warn('Seamless background sync error:', err);
    syncStatus.value = 'error';
    syncMessage.value = 'Gagal sinkron';
    setTimeout(() => {
      syncStatus.value = 'idle';
    }, 3000);
  } finally {
    isSyncing.value = false;
  }
}
