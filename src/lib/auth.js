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
          const userObj = {
            id: session.user.id,
            email: session.user.email,
            role: 'admin',
            username: session.user.user_metadata?.username,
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
            username: session.user.user_metadata?.username,
            name: session.user.user_metadata?.full_name || 'Petugas K3 / Admin'
          };
          currentUser.value = userObj;
          localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(userObj));
        } else {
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
 * Menggunakan Supabase Auth murni untuk menghasilkan JWT Bearer token terotentikasi
 */
export async function loginAdmin(identifier, password) {
  const cleanId = (identifier || '').trim().toLowerCase();
  const cleanPass = (password || '').trim();

  if (!cleanId || !cleanPass) {
    return { success: false, error: 'Email / Username dan Password wajib diisi.' };
  }

  // 1. Jalur Utama: Supabase Auth (Online)
  if (isSupabaseConfigured() && navigator.onLine) {
    let targetEmail = cleanId;

    // Jika identifier berupa username (tanpa @), cari email terkait via RPC helper get_login_email
    if (!cleanId.includes('@')) {
      try {
        const { data: emailData, error: emailErr } = await supabase.rpc('get_login_email', {
          p_identifier: cleanId
        });
        if (emailErr || !emailData) {
          return { 
            success: false, 
            error: 'Username tidak ditemukan atau akun sedang dinonaktifkan.' 
          };
        }
        targetEmail = emailData;
      } catch (err) {
        console.warn('Gagal mencari email dari username:', err);
        return { 
          success: false, 
          error: 'Gagal memverifikasi identitas pengguna ke database.' 
        };
      }
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: targetEmail,
        password: cleanPass
      });

      if (error) {
        console.warn('Supabase auth signInWithPassword error:', error.message);
        return { 
          success: false, 
          error: 'Kredensial tidak valid. Silakan periksa kembali username/email dan kata sandi Anda.' 
        };
      }

      if (data?.user) {
        const userObj = {
          id: data.user.id,
          email: data.user.email,
          role: 'admin',
          username: data.user.user_metadata?.username || cleanId,
          name: data.user.user_metadata?.full_name || 'Petugas K3 / Admin'
        };
        currentUser.value = userObj;
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(userObj));
        return { success: true, user: userObj };
      }
    } catch (err) {
      console.error('Error saat menghubungi Supabase Auth:', err);
      return { 
        success: false, 
        error: 'Terjadi gangguan jaringan saat menghubungi server autentikasi.' 
      };
    }
  }

  // 2. Jalur Cadangan Luring (Offline PWA)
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
