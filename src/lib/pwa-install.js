import { ref } from 'vue';

export const deferredInstallPrompt = ref(typeof window !== 'undefined' ? (window.__pwaInstallPrompt || null) : null);
export const isAppInstalled = ref(false);
export const isInstallAvailable = ref(typeof window !== 'undefined' ? !!(window.__pwaInstallPrompt) : false);

/**
 * Deteksi jenis perangkat pengguna (desktop / android / ios)
 */
export function detectDeviceType() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'desktop';

  const ua = navigator.userAgent || '';
  if (/android/i.test(ua)) return 'android';
  if (/iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
  return 'desktop';
}

/**
 * Inisialisasi pendengar event instalasi PWA
 */
export function initPwaInstall() {
  if (typeof window === 'undefined') return;

  // Cek apakah sudah berjalan di mode standalone (sudah terinstal)
  const isStandalone = 
    window.matchMedia('(display-mode: standalone)').matches || 
    window.navigator.standalone === true;

  isAppInstalled.value = isStandalone;

  // Ambil prompt yang mungkin sudah ditangkap oleh script head
  if (window.__pwaInstallPrompt) {
    deferredInstallPrompt.value = window.__pwaInstallPrompt;
    isInstallAvailable.value = true;
  }

  // Dengarkan notifikasi pwa-prompt-ready dari head script
  window.addEventListener('pwa-prompt-ready', () => {
    if (window.__pwaInstallPrompt) {
      deferredInstallPrompt.value = window.__pwaInstallPrompt;
      isInstallAvailable.value = true;
    }
  });

  // Dengarkan event beforeinstallprompt (didukung Chromium: Chrome, Edge, Samsung Internet)
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt.value = e;
    window.__pwaInstallPrompt = e;
    isInstallAvailable.value = true;
  });

  // Dengarkan saat aplikasi berhasil diinstal
  window.addEventListener('appinstalled', () => {
    isAppInstalled.value = true;
    isInstallAvailable.value = false;
    deferredInstallPrompt.value = null;
    window.__pwaInstallPrompt = null;
    console.log('MSDSIS PWA berhasil diinstal.');
  });
}

/**
 * Pemicu prompt unduh / instal aplikasi PWA
 */
export async function triggerInstallApp() {
  const promptEvent = deferredInstallPrompt.value || (typeof window !== 'undefined' ? window.__pwaInstallPrompt : null);
  
  if (promptEvent && typeof promptEvent.prompt === 'function') {
    try {
      await promptEvent.prompt();
      const choiceResult = await promptEvent.userChoice;
      if (choiceResult?.outcome === 'accepted') {
        isAppInstalled.value = true;
      }
      deferredInstallPrompt.value = null;
      if (typeof window !== 'undefined') window.__pwaInstallPrompt = null;
      isInstallAvailable.value = false;
      return choiceResult?.outcome || 'accepted';
    } catch (err) {
      console.warn('Error invoking native PWA install prompt:', err);
    }
  }
  return null;
}
