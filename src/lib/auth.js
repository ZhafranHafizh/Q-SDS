import { ref, computed } from 'vue';
import { supabase, isSupabaseConfigured } from './supabase';

const AUTH_STORAGE_KEY = 'msds_auth_user_v1';

// Reactive state pengguna yang aktif
const currentUser = ref(null);
const authLoading = ref(true);

// Computed roles
export const isAuthenticated = computed(() => !!currentUser.value);
export const isAdmin = computed(() => currentUser.value?.role === 'admin');

/**
 * Inisialisasi status autentikasi dari localStorage saat startup
 */
export function initAuth() {
  try {
    const saved = localStorage.getItem(AUTH_STORAGE_KEY);
    if (saved) {
      currentUser.value = JSON.parse(saved);
    }
  } catch (err) {
    console.warn('Gagal membaca sesi autentikasi dari localStorage:', err);
    currentUser.value = null;
  } finally {
    authLoading.value = false;
  }

  // Jika Supabase aktif, sinkronkan sesi jika tersedia
  if (isSupabaseConfigured()) {
    try {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session?.user) {
          // Asumsikan pengguna terautentikasi adalah admin di sistem internal pabrik
          const userObj = {
            id: session.user.id,
            email: session.user.email,
            role: 'admin',
            name: session.user.user_metadata?.full_name || 'Petugas K3 / Admin'
          };
          currentUser.value = userObj;
          localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(userObj));
        }
      });

      supabase.auth.onAuthStateChange((_event, session) => {
        if (session?.user) {
          const userObj = {
            id: session.user.id,
            email: session.user.email,
            role: 'admin',
            name: session.user.user_metadata?.full_name || 'Petugas K3 / Admin'
          };
          currentUser.value = userObj;
          localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(userObj));
        } else {
          // Hanya hapus jika sesi sebelumnya adalah sesi Supabase
          if (currentUser.value?.id) {
            currentUser.value = null;
            localStorage.removeItem(AUTH_STORAGE_KEY);
          }
        }
      });
    } catch (e) {
      console.warn('Supabase auth listener fallback:', e);
    }
  }
}

/**
 * Layanan login administrator
 * Mendukung kredensial Supabase Auth dan kredensial offline default
 */
export async function loginAdmin(identifier, password) {
  const cleanId = (identifier || '').trim().toLowerCase();
  const cleanPass = (password || '').trim();

  if (!cleanId || !cleanPass) {
    return { success: false, error: 'Email / Username dan Password wajib diisi.' };
  }

  // 1. Coba login melalui Supabase Auth terlebih dahulu jika online & configured
  if (isSupabaseConfigured() && navigator.onLine && cleanId.includes('@')) {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanId,
        password: cleanPass
      });

      if (!error && data?.user) {
        const userObj = {
          id: data.user.id,
          email: data.user.email,
          role: 'admin',
          name: data.user.user_metadata?.full_name || 'Petugas K3 / Admin'
        };
        currentUser.value = userObj;
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(userObj));
        return { success: true, user: userObj };
      }
    } catch (err) {
      console.warn('Supabase signInWithPassword gagal, mencoba fallback akun lokal:', err);
    }
  }

  // 2. Kredensial Administrator Lapangan Terdaftar
  const ADMIN_ACCOUNTS = [
    {
      username: 'zhafranadmin',
      password: 'admin123!',
      user: {
        id: 'admin-zhafran',
        email: 'zhafran@msdsis.com',
        username: 'zhafranAdmin',
        role: 'admin',
        name: 'Zhafran (Admin K3 & Procurement)'
      }
    },
    {
      username: 'farizaadmin',
      password: 'admin123!',
      user: {
        id: 'admin-fariza',
        email: 'fariza@msdsis.com',
        username: 'farizaAdmin',
        role: 'admin',
        name: 'Fariza (Admin K3 & Procurement)'
      }
    }
  ];

  const matchedAccount = ADMIN_ACCOUNTS.find(
    acc => (acc.username.toLowerCase() === cleanId || acc.user.email.toLowerCase() === cleanId) &&
           acc.password === cleanPass
  );

  if (matchedAccount) {
    currentUser.value = matchedAccount.user;
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(matchedAccount.user));
    return { success: true, user: matchedAccount.user };
  }

  return { 
    success: false, 
    error: 'Kredensial tidak valid. Silakan periksa kembali username dan kata sandi admin Anda.' 
  };
}

/**
 * Keluar / Logout
 */
export async function logoutAdmin() {
  currentUser.value = null;
  localStorage.removeItem(AUTH_STORAGE_KEY);

  if (isSupabaseConfigured()) {
    try {
      await supabase.auth.signOut();
    } catch (e) {
      console.warn('Supabase signOut error:', e);
    }
  }
}

export { currentUser, authLoading };
