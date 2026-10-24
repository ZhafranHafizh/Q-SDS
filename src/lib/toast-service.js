import { ref } from 'vue';

export const toasts = ref([]);

/**
 * Menampilkan floating push notification toast di layar dan browser notification
 * @param {Object} options
 * @param {'success'|'error'|'warning'|'info'} options.type
 * @param {string} options.title
 * @param {string} options.message
 * @param {number} [options.duration=4500]
 */
export function showToast({
  type = 'success',
  title = '',
  message = '',
  duration = 4500
}) {
  const id = Date.now() + Math.random().toString(36).substring(2, 9);
  
  const toastItem = {
    id,
    type,
    title: title || (type === 'error' ? 'Pemberitahuan EHS' : 'Berhasil'),
    message: message || '',
    timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  };

  toasts.value.unshift(toastItem);

  // Batasi maksimal 4 toast yang aktif bersamaan agar tidak menumpuk layar
  if (toasts.value.length > 4) {
    toasts.value = toasts.value.slice(0, 4);
  }

  // Auto-dismiss setelah durasi tertentu
  if (duration > 0) {
    setTimeout(() => {
      removeToast(id);
    }, duration);
  }

  // Kirim Web Notification jika izin browser telah diberikan
  try {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') {
        new Notification(toastItem.title, {
          body: message,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: 'q-sds-status-update'
        });
      } else if (Notification.permission === 'default') {
        Notification.requestPermission().then(permission => {
          if (permission === 'granted') {
            new Notification(toastItem.title, {
              body: message,
              icon: '/pwa-192x192.png'
            });
          }
        });
      }
    }
  } catch (err) {
    // Abaikan jika browser membatasi Web Notification
  }

  return id;
}

export function removeToast(id) {
  toasts.value = toasts.value.filter(t => t.id !== id);
}

export function clearAllToasts() {
  toasts.value = [];
}
