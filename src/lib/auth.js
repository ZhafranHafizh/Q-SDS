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

  // 2. Autentikasi via Database Supabase (Tabel users via RPC login_user aman dengan bcrypt)
  if (isSupabaseConfigured() && navigator.onLine) {
    try {
      const { data, error } = await supabase.rpc('login_user', {
        p_identifier: cleanId,
        p_password: cleanPass
      });

      if (error) {
        console.error('Error saat verifikasi login_user:', error);
        return { success: false, error: 'Terjadi kesalahan sistem saat verifikasi akun.' };
      }

      if (data) {
        currentUser.value = data;
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(data));
        return { success: true, user: data };
      }
    } catch (rpcErr) {
      console.error('Gagal memanggil RPC login_user:', rpcErr);
      return { success: false, error: 'Gagal terhubung ke basis data untuk autentikasi.' };
    }
  }

  // 3. Fallback jika sedang offline dan pengguna sebelumnya sudah pernah login di perangkat ini
  if (!navigator.onLine) {
    const cached = localStorage.getItem(AUTH_STORAGE_KEY);
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (
          (parsed.username && parsed.username.toLowerCase() === cleanId) ||
          (parsed.email && parsed.email.toLowerCase() === cleanId)
        ) {
          currentUser.value = parsed;
          return { success: true, user: parsed };
        }
      } catch (e) {
        // Abaikan parse error
      }
    }
    return {
      success: false,
      error: 'Perangkat sedang offline. Hanya akun yang sudah pernah login sebelumnya yang dapat diakses.'
    };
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
