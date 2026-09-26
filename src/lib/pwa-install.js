import { ref } from 'vue';

export const deferredInstallPrompt = ref(null);
export const isAppInstalled = ref(false);
export const isInstallAvailable = ref(false);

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

  // Dengarkan event beforeinstallprompt (didukung Chromium: Chrome, Edge, Samsung Internet)
  window.addEventListener('beforeinstallprompt', (e) => {
    // Cegah mini-infobar default browser agar bisa dipicu melalui tombol kustom
    e.preventDefault();
    deferredInstallPrompt.value = e;
    isInstallAvailable.value = true;
  });

  // Dengarkan saat aplikasi berhasil diinstal
  window.addEventListener('appinstalled', () => {
    isAppInstalled.value = true;
    isInstallAvailable.value = false;
    deferredInstallPrompt.value = null;
    console.log('MSDSIS PWA berhasil diinstal.');
  });
}

/**
 * Pemicu prompt unduh / instal aplikasi PWA
 */
export async function triggerInstallApp() {
  if (deferredInstallPrompt.value) {
    deferredInstallPrompt.value.prompt();
    const { outcome } = await deferredInstallPrompt.value.userChoice;
    if (outcome === 'accepted') {
      isAppInstalled.value = true;
    }
    deferredInstallPrompt.value = null;
    isInstallAvailable.value = false;
    return outcome;
  }
  return null;
}
