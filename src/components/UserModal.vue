<script setup>
import { ref, reactive, watch, computed } from 'vue';
import { msdsService } from '../lib/supabase';
import { showToast } from '../lib/toast-service';
import FormModal from './FormModal.vue';
import { 
  UserCheck, 
  UserPlus, 
  KeyRound, 
  ShieldCheck, 
  Mail, 
  User, 
  Check, 
  AlertCircle,
  Eye,
  EyeOff
} from 'lucide-vue-next';

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false
  },
  userToEdit: {
    type: Object,
    default: null
  },
  currentUserId: {
    type: String,
    default: ''
  }
});

const emit = defineEmits(['close', 'saved']);

const isEditing = computed(() => Boolean(props.userToEdit?.id));
const isSelf = computed(() => isEditing.value && props.userToEdit?.id === props.currentUserId);

const form = reactive({
  username: '',
  name: '',
  email: '',
  password: '',
  confirmPassword: '',
  is_active: true,
  changePasswordMode: false,
  newPassword: '',
  confirmNewPassword: ''
});

const showPassword = ref(false);
const showNewPassword = ref(false);
const isSubmitting = ref(false);
const errorMessage = ref(null);

watch(() => props.isOpen, (newVal) => {
  if (newVal) {
    errorMessage.value = null;
    showPassword.value = false;
    showNewPassword.value = false;
    if (props.userToEdit) {
      form.username = props.userToEdit.username || '';
      form.name = props.userToEdit.name || '';
      form.email = props.userToEdit.email || '';
      form.is_active = props.userToEdit.is_active !== false;
      form.password = '';
      form.confirmPassword = '';
      form.changePasswordMode = false;
      form.newPassword = '';
      form.confirmNewPassword = '';
    } else {
      form.username = '';
      form.name = '';
      form.email = '';
      form.password = '';
      form.confirmPassword = '';
      form.is_active = true;
      form.changePasswordMode = false;
      form.newPassword = '';
      form.confirmNewPassword = '';
    }
  }
});

const submitUser = async () => {
  errorMessage.value = null;

  // Validasi Tambah Akun Baru
  if (!isEditing.value) {
    const cleanUser = form.username.trim().toLowerCase();
    if (!cleanUser || cleanUser.length < 3) {
      errorMessage.value = 'Username minimal 3 karakter tanpa spasi.';
      return;
    }
    if (!/^[a-z0-9_.-]+$/.test(cleanUser)) {
      errorMessage.value = 'Username hanya boleh berisi huruf kecil, angka, titik, atau garis bawah.';
      return;
    }
    if (!form.name.trim() || form.name.trim().length < 2) {
      errorMessage.value = 'Nama lengkap akun admin wajib diisi.';
      return;
    }
    if (!form.password || form.password.length < 6) {
      errorMessage.value = 'Kata sandi minimal 6 karakter.';
      return;
    }
    if (form.password !== form.confirmPassword) {
      errorMessage.value = 'Konfirmasi kata sandi tidak cocok.';
      return;
    }

    isSubmitting.value = true;
    try {
      const { data, error } = await msdsService.createAdminUser({
        username: cleanUser,
        name: form.name.trim(),
        email: form.email.trim() || null,
        password: form.password,
        is_active: form.is_active
      });

      if (error) throw error;

      showToast({
        type: 'success',
        title: 'Akun Admin Ditambahkan',
        message: `Akun "${cleanUser}" (${form.name.trim()}) berhasil dibuat.`
      });

      emit('saved', data);
      emit('close');
    } catch (err) {
      console.error('Error create admin user:', err);
      errorMessage.value = err.message || 'Gagal menambahkan akun admin baru.';
    } finally {
      isSubmitting.value = false;
    }
    return;
  }

  // Validasi Edit Akun Eksisting
  if (!form.name.trim() || form.name.trim().length < 2) {
    errorMessage.value = 'Nama lengkap akun admin wajib diisi.';
    return;
  }

  if (form.changePasswordMode) {
    if (!form.newPassword || form.newPassword.length < 6) {
      errorMessage.value = 'Kata sandi baru minimal 6 karakter.';
      return;
    }
    if (form.newPassword !== form.confirmNewPassword) {
      errorMessage.value = 'Konfirmasi kata sandi baru tidak cocok.';
      return;
    }
  }

  isSubmitting.value = true;
  try {
    const { data, error } = await msdsService.updateAdminUser(props.userToEdit.id, {
      name: form.name.trim(),
      email: form.email.trim() || null,
      is_active: isSelf.value ? true : form.is_active
    });

    if (error) throw error;

    // Jika ganti password diaktifkan
    if (form.changePasswordMode && form.newPassword) {
      const { error: passErr } = await msdsService.resetAdminPassword(props.userToEdit.id, form.newPassword);
      if (passErr) throw passErr;
    }

    showToast({
      type: 'success',
      title: 'Akun Diperbarui',
      message: `Data akun "${props.userToEdit.username}" berhasil diperbarui.`
    });

    emit('saved', data || props.userToEdit);
    emit('close');
  } catch (err) {
    console.error('Error update admin user:', err);
    errorMessage.value = err.message || 'Gagal memperbarui data akun.';
  } finally {
    isSubmitting.value = false;
  }
};
</script>

<template>
  <FormModal
    :is-open="isOpen"
    :title="isEditing ? 'Edit Akun Administrator' : 'Tambah Akun Administrator Baru'"
    :subtitle="isEditing ? `Kelola informasi profil dan akses akun ${userToEdit?.username || ''}` : 'Daftarkan akun admin baru untuk mengelola master data dan dokumen keselamatan'"
    :icon="isEditing ? UserCheck : UserPlus"
    max-width="max-w-xl"
    @close="emit('close')"
  >
    <form @submit.prevent="submitUser" class="space-y-4 text-xs">
      <!-- Pesan Error Feedback -->
      <div 
        v-if="errorMessage" 
        class="p-2.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2"
      >
        <AlertCircle class="w-4 h-4 flex-shrink-0" />
        <span>{{ errorMessage }}</span>
      </div>

      <!-- Username & Status -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="block font-medium text-[#1F2328] mb-1">
            Username <span class="text-rose-600">*</span>
          </label>
          <input 
            v-model="form.username" 
            type="text" 
            :disabled="isEditing"
            required 
            placeholder="misal: ahmad_k3"
            class="w-full bg-[#FFFFFF] border rounded-md px-3 py-2 text-xs font-mono text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A] transition-colors disabled:bg-[#F6F8FA] disabled:text-[#656D76] disabled:border-[#D0D7DE]"
            :class="isEditing ? 'cursor-not-allowed' : 'border-[#D0D7DE]'"
          />
          <p v-if="!isEditing" class="text-[10px] text-[#656D76] mt-0.5">
            Huruf kecil, angka, titik atau underscore (tanpa spasi).
          </p>
          <p v-else class="text-[10px] text-[#656D76] mt-0.5">
            Username bersifat permanen dan tidak dapat diubah.
          </p>
        </div>

        <div>
          <label class="block font-medium text-[#1F2328] mb-1">
            Status Akun
          </label>
          <select 
            v-model="form.is_active"
            :disabled="isSelf"
            class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-2 text-xs text-[#1F2328] focus:outline-none focus:border-[#24338A] transition-colors disabled:bg-[#F6F8FA] disabled:text-[#656D76] disabled:cursor-not-allowed"
          >
            <option :value="true">Aktif (Dapat Login)</option>
            <option :value="false">Nonaktif (Akses Dikunci)</option>
          </select>
          <p v-if="isSelf" class="text-[10px] text-amber-700 mt-0.5 font-medium">
            Anda tidak dapat menonaktifkan akun Anda sendiri.
          </p>
          <p v-else class="text-[10px] text-[#656D76] mt-0.5">
            Akun nonaktif tidak akan dapat masuk ke sistem.
          </p>
        </div>
      </div>

      <!-- Nama Lengkap & Email -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="block font-medium text-[#1F2328] mb-1">
            Nama Lengkap <span class="text-rose-600">*</span>
          </label>
          <input 
            v-model="form.name" 
            type="text" 
            required 
            placeholder="misal: Ahmad Fauzi (Spv K3)"
            class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-2 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A] transition-colors"
          />
        </div>

        <div>
          <label class="block font-medium text-[#1F2328] mb-1">
            Alamat Email (Opsional)
          </label>
          <input 
            v-model="form.email" 
            type="email" 
            placeholder="ahmad@pabriksepatu.com"
            class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-2 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A] transition-colors"
          />
        </div>
      </div>

      <!-- KATA SANDI BARU (Saat Mode Tambah Akun) -->
      <div v-if="!isEditing" class="space-y-3 pt-2 border-t border-[#D0D7DE]">
        <div class="flex items-center gap-1.5 text-xs font-semibold text-[#1F2328]">
          <KeyRound class="w-3.5 h-3.5 text-[#24338A]" />
          <span>Kata Sandi Akun</span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block font-medium text-[#1F2328] mb-1">
              Kata Sandi <span class="text-rose-600">*</span>
            </label>
            <div class="relative">
              <input 
                v-model="form.password" 
                :type="showPassword ? 'text' : 'password'" 
                required 
                placeholder="Minimal 6 karakter"
                class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-2 pr-9 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A] transition-colors"
              />
              <button 
                type="button" 
                @click="showPassword = !showPassword"
                class="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#656D76] hover:text-[#1F2328] cursor-pointer"
              >
                <EyeOff v-if="showPassword" class="w-3.5 h-3.5" />
                <Eye v-else class="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div>
            <label class="block font-medium text-[#1F2328] mb-1">
              Konfirmasi Kata Sandi <span class="text-rose-600">*</span>
            </label>
            <input 
              v-model="form.confirmPassword" 
              :type="showPassword ? 'text' : 'password'" 
              required 
              placeholder="Ulangi kata sandi"
              class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-2 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A] transition-colors"
            />
          </div>
        </div>
      </div>

      <!-- GANTI KATA SANDI (Saat Mode Edit Akun) -->
      <div v-else class="pt-2 border-t border-[#D0D7DE] space-y-3">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-1.5 text-xs font-semibold text-[#1F2328]">
            <KeyRound class="w-3.5 h-3.5 text-[#24338A]" />
            <span>Reset Kata Sandi</span>
          </div>
          <button 
            type="button"
            @click="form.changePasswordMode = !form.changePasswordMode"
            class="text-[11px] text-[#24338A] hover:underline font-medium cursor-pointer"
          >
            {{ form.changePasswordMode ? 'Batal Ganti Password' : '+ Ubah Kata Sandi Akun' }}
          </button>
        </div>

        <div v-if="form.changePasswordMode" class="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-[#F6F8FA] rounded-md border border-[#D0D7DE]">
          <div>
            <label class="block font-medium text-[#1F2328] mb-1">
              Kata Sandi Baru <span class="text-rose-600">*</span>
            </label>
            <div class="relative">
              <input 
                v-model="form.newPassword" 
                :type="showNewPassword ? 'text' : 'password'" 
                placeholder="Minimal 6 karakter"
                class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-2 pr-9 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A] transition-colors"
              />
              <button 
                type="button" 
                @click="showNewPassword = !showNewPassword"
                class="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#656D76] hover:text-[#1F2328] cursor-pointer"
              >
                <EyeOff v-if="showNewPassword" class="w-3.5 h-3.5" />
                <Eye v-else class="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div>
            <label class="block font-medium text-[#1F2328] mb-1">
              Ulangi Kata Sandi Baru <span class="text-rose-600">*</span>
            </label>
            <input 
              v-model="form.confirmNewPassword" 
              :type="showNewPassword ? 'text' : 'password'" 
              placeholder="Konfirmasi password baru"
              class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-2 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A] transition-colors"
            />
          </div>
        </div>
      </div>

      <!-- Tombol Aksi Simpan & Batal -->
      <div class="flex items-center gap-2 pt-3 border-t border-[#D0D7DE]">
        <button
          type="submit"
          :disabled="isSubmitting"
          class="flex-1 py-2 bg-[#24338A] hover:bg-[#1B2773] text-white font-semibold text-xs rounded-md transition-colors disabled:opacity-50 shadow-xs cursor-pointer inline-flex items-center justify-center gap-1.5"
        >
          <Check class="w-3.5 h-3.5" />
          <span v-if="isSubmitting">Menyimpan...</span>
          <span v-else>{{ isEditing ? 'Simpan Perubahan Akun' : 'Daftarkan Akun Admin' }}</span>
        </button>
        <button
          type="button"
          @click="emit('close')"
          class="px-4 py-2 bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] text-xs font-medium rounded-md border border-[#D0D7DE] transition-colors cursor-pointer"
        >
          Batal
        </button>
      </div>
    </form>
  </FormModal>
</template>
