<script setup>
import { ref } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { loginAdmin } from '../lib/auth';
import { Lock, ArrowLeft, ShieldAlert, CheckCircle2, User, KeyRound } from 'lucide-vue-next';

const router = useRouter();
const route = useRoute();

const usernameOrEmail = ref('');
const password = ref('');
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
          class="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F2328] hover:text-[#24338A] bg-[#F6F8FA] hover:bg-[#EAEFF2] px-3 py-1.5 rounded-md border border-[#D0D7DE] hover:border-[#8C959F] transition-colors"
        >
          <ArrowLeft class="w-3.5 h-3.5" />
          <span>Kembali ke Beranda</span>
        </router-link>
      </div>

      <!-- Card Login -->
      <div class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-lg p-6 sm:p-8 space-y-6 text-[#1F2328] shadow-xs">
        <!-- Brand & Title -->
        <div class="space-y-1.5 text-center">
          <div class="w-10 h-10 rounded-md bg-[#F6F8FA] border border-[#D0D7DE] flex items-center justify-center mx-auto text-[#24338A] mb-2">
            <Lock class="w-5 h-5" />
          </div>
          <h1 class="text-xl font-bold text-[#1F2328] tracking-tight">
            Login Administrator
          </h1>
          <p class="text-xs text-[#656D76]">
            Masuk untuk mengelola data bahan kimia, bagian produksi, dan cetak label QR.
          </p>
        </div>

        <!-- Alert Error jika gagal -->
        <div 
          v-if="errorMessage"
          class="bg-[#FFEBE9] border border-[#FF8182]/50 text-[#CF222E] p-3 rounded-md text-xs flex items-start gap-2"
        >
          <ShieldAlert class="w-4 h-4 flex-shrink-0 mt-0.5 text-[#CF222E]" />
          <span>{{ errorMessage }}</span>
        </div>

        <!-- Form Login -->
        <form @submit.prevent="handleLogin" class="space-y-4 text-xs">
          <div>
            <label class="block font-medium text-[#1F2328] mb-1.5">
              Email atau Username
            </label>
            <div class="relative">
              <User class="w-4 h-4 text-[#656D76] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                v-model="usernameOrEmail"
                type="text"
                required
                autocomplete="username"
                placeholder="Masukkan username atau email admin"
                class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md pl-9 pr-3 py-2 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A] focus:ring-1 focus:ring-[#24338A] transition-colors"
              />
            </div>
          </div>

          <div>
            <label class="block font-medium text-[#1F2328] mb-1.5">
              Kata Sandi
            </label>
            <div class="relative">
              <KeyRound class="w-4 h-4 text-[#656D76] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                v-model="password"
                type="password"
                required
                autocomplete="current-password"
                placeholder="••••••••"
                class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md pl-9 pr-3 py-2 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A] focus:ring-1 focus:ring-[#24338A] transition-colors"
              />
            </div>
          </div>

          <button
            type="submit"
            :disabled="isLoading"
            class="w-full py-2.5 rounded-md bg-[#24338A] hover:bg-[#1B2773] text-white font-semibold text-xs transition-colors disabled:opacity-50 flex items-center justify-center gap-2 shadow-xs"
          >
            <span v-if="isLoading">Memverifikasi...</span>
            <span v-else>Masuk ke Panel Admin</span>
          </button>
        </form>

        <!-- Catatan Privasi Operasional -->
        <div class="text-[11px] text-[#656D76] text-center border-t border-[#D0D7DE] pt-3">
          Karyawan umum tidak perlu login untuk melihat lembar data keselamatan atau memindai QR code.
        </div>
      </div>
    </div>
  </div>
</template>
