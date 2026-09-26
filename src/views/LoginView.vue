<script setup>
import { ref } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { loginAdmin } from '../lib/auth';
import { Lock, ArrowLeft, ShieldAlert, CheckCircle2, User, KeyRound } from 'lucide-vue-next';

const router = useRouter();
const route = useRoute();

const usernameOrEmail = ref('admin');
const password = ref('admin123');
const isLoading = ref(false);
const errorMessage = ref(null);

const handleLogin = async () => {
  errorMessage.value = null;
  isLoading.value = true;

  try {
    const result = await loginAdmin(usernameOrEmail.value, password.value);
    if (!result.success) {
      errorMessage.value = result.error || 'Autentikasi gagal. Periksa kembali kredensial Anda.';
      return;
    }

    // Arahkan ke rute redirect jika ada, atau ke /admin
    const target = route.query.redirect || '/admin';
    router.replace(target);
  } catch (err) {
    console.error('Login error:', err);
    errorMessage.value = err.message || 'Terjadi kesalahan sistem saat mencoba login.';
  } finally {
    isLoading.value = false;
  }
};
</script>

<template>
  <div class="min-h-[80vh] flex items-center justify-center px-4 sm:px-6 lg:px-8 py-10">
    <div class="w-full max-w-md space-y-6">
      <!-- Tombol Kembali -->
      <div>
        <router-link 
          to="/" 
          class="inline-flex items-center gap-1.5 text-xs font-medium text-[#E5E5E5] hover:text-[#FFFFFF] bg-[#111111] hover:bg-[#222222] px-3 py-1.5 rounded-md border border-[#262626] transition-colors"
        >
          <ArrowLeft class="w-3.5 h-3.5" />
          <span>Kembali ke Beranda</span>
        </router-link>
      </div>

      <!-- Card Login -->
      <div class="bg-[#111111] border border-[#262626] rounded-lg p-6 sm:p-8 space-y-6 text-[#E5E5E5]">
        <!-- Brand & Title -->
        <div class="space-y-1.5 text-center">
          <div class="w-10 h-10 rounded-md bg-[#000000] border border-[#262626] flex items-center justify-center mx-auto text-[#E9543B] mb-2">
            <Lock class="w-5 h-5" />
          </div>
          <h1 class="text-xl font-bold text-[#FFFFFF] tracking-tight">
            Login Administrator
          </h1>
          <p class="text-xs text-[#888888]">
            Masuk untuk mengelola data bahan kimia, lini produksi, dan cetak label QR.
          </p>
        </div>

        <!-- Alert Error jika gagal -->
        <div 
          v-if="errorMessage"
          class="bg-[#1A1A1A] border border-red-900/60 text-red-400 p-3 rounded-md text-xs flex items-start gap-2"
        >
          <ShieldAlert class="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{{ errorMessage }}</span>
        </div>

        <!-- Form Login -->
        <form @submit.prevent="handleLogin" class="space-y-4 text-xs">
          <div>
            <label class="block font-medium text-[#FFFFFF] mb-1.5">
              Email atau Username
            </label>
            <div class="relative">
              <User class="w-4 h-4 text-[#888888] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                v-model="usernameOrEmail"
                type="text"
                required
                autocomplete="username"
                placeholder="misal: admin atau admin@msdsis.com"
                class="w-full bg-[#000000] border border-[#262626] rounded-md pl-9 pr-3 py-2 text-xs text-white placeholder-[#888888] focus:outline-none focus:border-[#E9543B] transition-colors"
              />
            </div>
          </div>

          <div>
            <label class="block font-medium text-[#FFFFFF] mb-1.5">
              Kata Sandi
            </label>
            <div class="relative">
              <KeyRound class="w-4 h-4 text-[#888888] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                v-model="password"
                type="password"
                required
                autocomplete="current-password"
                placeholder="Masukkan kata sandi..."
                class="w-full bg-[#000000] border border-[#262626] rounded-md pl-9 pr-3 py-2 text-xs text-white placeholder-[#888888] focus:outline-none focus:border-[#E9543B] transition-colors"
              />
            </div>
          </div>

          <!-- Petunjuk Akun Default -->
          <div class="p-2.5 bg-[#000000] border border-[#262626] rounded-md text-[11px] text-[#888888] space-y-1">
            <div class="font-semibold text-[#E5E5E5]">Akun Admin Standar:</div>
            <div>Username: <code class="text-white font-mono">admin</code> atau <code class="text-white font-mono">admin@msdsis.com</code></div>
            <div>Password: <code class="text-white font-mono">admin123</code></div>
          </div>

          <button
            type="submit"
            :disabled="isLoading"
            class="w-full py-2.5 rounded-md bg-[#E9543B] hover:bg-[#D8432A] text-white font-semibold text-xs transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <span v-if="isLoading">Memverifikasi...</span>
            <span v-else>Masuk ke Panel Admin</span>
          </button>
        </form>

        <!-- Catatan Privasi Operasional -->
        <div class="text-[11px] text-[#888888] text-center border-t border-[#262626] pt-3">
          Karyawan umum tidak perlu login untuk melihat lembar data keselamatan atau memindai QR code.
        </div>
      </div>
    </div>
  </div>
</template>
