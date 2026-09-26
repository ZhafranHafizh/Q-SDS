import { createApp } from 'vue';
import App from './App.vue';
import router from './router';
import './assets/main.css';
import { initAuth } from './lib/auth';
import { initPwaInstall } from './lib/pwa-install';

// PWA Service Worker Registration
import { registerSW } from 'virtual:pwa-register';

const updateSW = registerSW({
  onNeedRefresh() {
    window.dispatchEvent(new CustomEvent('swUpdated'));
  },
  onOfflineReady() {
    console.log('MSDS PWA Offline-First siap digunakan.');
  },
});

// Inisialisasi autentikasi dan PWA installation prompt
initAuth();
initPwaInstall();

const app = createApp(App);
app.use(router);
app.mount('#app');
