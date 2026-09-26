import { createApp } from 'vue';
import App from './App.vue';
import router from './router';
import './assets/main.css';

// PWA Service Worker Registration
import { registerSW } from 'virtual:pwa-register';

const updateSW = registerSW({
  onNeedRefresh() {
    window.dispatchEvent(new CustomEvent('swUpdated'));
  },
  onOfflineReady() {
    console.log('MSDS PWA Offline-First siap digunakan di area deadzone pabrik.');
  },
});

const app = createApp(App);
app.use(router);
app.mount('#app');
