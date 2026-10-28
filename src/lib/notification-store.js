import { ref, computed } from 'vue';
import { supabase, isSupabaseConfigured, msdsService } from './supabase';

const READ_STORAGE_KEY = 'msds_read_notifications_v1';

function getSavedReadIds() {
  try {
    const raw = localStorage.getItem(READ_STORAGE_KEY);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch (e) {
    return new Set();
  }
}

function saveReadIds(set) {
  try {
    localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(Array.from(set)));
  } catch (e) {
    console.warn('Gagal menyimpan status baca notifikasi:', e);
  }
}

// Reactive Singleton State
export const notifications = ref([]);
export const isLoading = ref(false);
export const isNotificationOpen = ref(false);
export const selectedFilter = ref('all'); // 'all' | 'chemical' | 'line'
export const readNotificationIds = ref(getSavedReadIds());

let isRealtimeSubscribed = false;

// Format Waktu Relatif Bahasa Indonesia
export function formatRelativeTime(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffSec < 60) return 'Baru saja';
  if (diffMin < 60) return `${diffMin} menit yang lalu`;
  if (diffHour < 24) return `${diffHour} jam yang lalu`;
  if (diffDay === 1) return 'Kemarin';
  if (diffDay < 7) return `${diffDay} hari yang lalu`;

  // Format tanggal ringkas (contoh: 27 Sep 2026, 14:30)
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date);
}

// Unread count computed
export const unreadCount = computed(() => {
  return notifications.value.filter(n => !readNotificationIds.value.has(n.id)).length;
});

// Filtered notifications computed
export const filteredNotifications = computed(() => {
  if (selectedFilter.value === 'chemical') {
    return notifications.value.filter(n => 
      n.entity_type === 'chemical' || 
      n.type?.startsWith('chemical_')
    );
  }
  if (selectedFilter.value === 'line') {
    return notifications.value.filter(n => 
      n.entity_type === 'production_line' || 
      n.type?.startsWith('line_')
    );
  }
  if (selectedFilter.value === 'raw_sds') {
    return notifications.value.filter(n => 
      n.entity_type === 'raw_sds' || 
      n.type?.startsWith('raw_sds')
    );
  }
  return notifications.value;
});

// Fetch notifications
export async function loadNotifications() {
  isLoading.value = true;
  try {
    const { data } = await msdsService.getAllNotifications();
    if (data && Array.isArray(data)) {
      notifications.value = data;
    }
  } catch (err) {
    console.error('Gagal mengambil notifikasi:', err);
  } finally {
    isLoading.value = false;
  }
}

// Mark single notification as read
export function markAsRead(id) {
  if (!id) return;
  readNotificationIds.value.add(id);
  // Trigger reactivity
  readNotificationIds.value = new Set(readNotificationIds.value);
  saveReadIds(readNotificationIds.value);
}

// Mark all as read
export function markAllAsRead() {
  notifications.value.forEach(n => {
    readNotificationIds.value.add(n.id);
  });
  // Trigger reactivity
  readNotificationIds.value = new Set(readNotificationIds.value);
  saveReadIds(readNotificationIds.value);
}

// Check if notification is read
export function isNotificationRead(id) {
  return readNotificationIds.value.has(id);
}

// Delete notification
export async function removeNotification(id) {
  try {
    await msdsService.deleteNotification(id);
    notifications.value = notifications.value.filter(n => n.id !== id);
  } catch (err) {
    console.error('Gagal menghapus notifikasi:', err);
  }
}

// Toggle drawer / modal
export function toggleNotificationsPanel(open) {
  if (typeof open === 'boolean') {
    isNotificationOpen.value = open;
  } else {
    isNotificationOpen.value = !isNotificationOpen.value;
  }
  if (isNotificationOpen.value && notifications.value.length === 0) {
    loadNotifications();
  }
}

// Setup Supabase Realtime subscription
export function setupNotificationRealtime() {
  if (isRealtimeSubscribed || !isSupabaseConfigured()) return;
  try {
    const channel = supabase
      .channel('realtime_notifications')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications' },
        (payload) => {
          if (payload.new) {
            // Cek apakah sudah ada di list
            const exists = notifications.value.some(n => n.id === payload.new.id);
            if (!exists) {
              notifications.value.unshift(payload.new);
            }
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'notifications' },
        (payload) => {
          if (payload.old) {
            notifications.value = notifications.value.filter(n => n.id !== payload.old.id);
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          isRealtimeSubscribed = true;
        }
      });

    return channel;
  } catch (err) {
    console.warn('Realtime subscription error:', err);
  }
}

// Initial load
loadNotifications();
setupNotificationRealtime();
