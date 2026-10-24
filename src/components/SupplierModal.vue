<script setup>
import { ref, reactive, watch } from 'vue';
import { msdsService } from '../lib/supabase';
import { X, Building2, Check, AlertCircle } from 'lucide-vue-next';

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false
  },
  supplierToEdit: {
    type: Object,
    default: null
  }
});

const emit = defineEmits(['close', 'saved']);

const form = reactive({
  name: '',
  code: '',
  contact_info: ''
});

const isSubmitting = ref(false);
const errorMessage = ref(null);

watch(() => props.isOpen, (newVal) => {
  if (newVal) {
    errorMessage.value = null;
    if (props.supplierToEdit) {
      form.name = props.supplierToEdit.name || '';
      form.code = props.supplierToEdit.code || '';
      form.contact_info = props.supplierToEdit.contact_info || '';
    } else {
      form.name = '';
      form.code = '';
      form.contact_info = '';
    }
  }
});

const submitSupplier = async () => {
  if (!form.name.trim()) {
    alert('Nama vendor/pemasok wajib diisi.');
    return;
  }

  isSubmitting.value = true;
  errorMessage.value = null;

  try {
    const payload = {
      name: form.name.trim(),
      code: form.code.trim().toUpperCase() || null,
      contact_info: form.contact_info.trim() || ''
    };

    let result;
    if (props.supplierToEdit?.id) {
      result = await msdsService.updateSupplier(props.supplierToEdit.id, payload);
    } else {
      result = await msdsService.createSupplier(payload);
    }

    if (result.error) throw result.error;

    emit('saved', result.data);
    emit('close');
  } catch (err) {
    console.error('Error saving supplier:', err);
    errorMessage.value = err.message || 'Gagal menyimpan data pemasok.';
  } finally {
    isSubmitting.value = false;
  }
};
</script>

<template>
  <Teleport to="body">
    <div 
      v-if="isOpen" 
      class="fixed inset-0 z-50 overflow-y-auto bg-black/40 flex items-start justify-center p-3 sm:p-6 pt-[8vh]"
    >
      <div 
        class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-lg w-full max-w-md overflow-hidden text-[#1F2328] shadow-lg flex flex-col"
        role="dialog"
        aria-modal="true"
      >
        <!-- Header Modal -->
        <div class="bg-[#FFFFFF] px-4 py-3 border-b border-[#D0D7DE] flex items-center justify-between">
          <div class="flex items-center gap-2">
            <div class="w-7 h-7 rounded-md bg-[#F6F8FA] border border-[#D0D7DE] flex items-center justify-center text-[#24338A]">
              <Building2 class="w-3.5 h-3.5" />
            </div>
            <div>
              <h3 class="font-bold text-sm text-[#1F2328] tracking-tight">
                {{ supplierToEdit ? 'Edit Pemasok / Vendor' : 'Tambah Pemasok Baru' }}
              </h3>
              <p class="text-[10px] text-[#656D76]">
                Katalog produsen resmi & nomor kontak darurat
              </p>
            </div>
          </div>

          <button 
            type="button"
            @click="emit('close')"
            class="p-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#656D76] hover:text-[#1F2328] border border-[#D0D7DE] transition-colors"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <!-- Body Form -->
        <form @submit.prevent="submitSupplier" class="p-4 space-y-3.5 text-xs bg-[#FFFFFF]">
          <div v-if="errorMessage" class="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle class="w-4 h-4 flex-shrink-0" />
            <span>{{ errorMessage }}</span>
          </div>

          <!-- Nama Vendor -->
          <div>
            <label class="block font-semibold text-[#1F2328] mb-1">
              Nama Resmi Vendor / Pemasok <span class="text-[#24338A]">*</span>
            </label>
            <input 
              v-model="form.name"
              type="text"
              required
              placeholder="misal: PT Dong Jin Indonesia"
              class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-2 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A]"
            />
          </div>

          <!-- Kode Vendor -->
          <div>
            <label class="block font-semibold text-[#1F2328] mb-1">
              Kode Unik Vendor (Opsional)
            </label>
            <input 
              v-model="form.code"
              type="text"
              placeholder="misal: SUP-DJI"
              class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-2 text-xs font-mono uppercase text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A]"
            />
          </div>

          <!-- Kontak Darurat & Info Teknis -->
          <div>
            <label class="block font-semibold text-[#1F2328] mb-1">
              Kontak Teknis & Telepon Darurat Vendor
            </label>
            <textarea 
              v-model="form.contact_info"
              rows="2"
              placeholder="misal: Hotline EHS: +62 21 8934567 | emergency@vendor.com"
              class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-2 text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A]"
            ></textarea>
            <p class="text-[10px] text-[#656D76] mt-0.5">
              Diperlukan untuk referensi darurat penanganan insiden bahan kimia.
            </p>
          </div>

          <!-- Tombol Aksi -->
          <div class="flex items-center gap-2 pt-2 border-t border-[#D0D7DE]">
            <button 
              type="submit"
              :disabled="isSubmitting"
              class="flex-1 py-2 rounded-md bg-[#24338A] hover:bg-[#1B2773] text-white text-xs font-semibold transition-colors disabled:opacity-50"
            >
              <span v-if="isSubmitting">Menyimpan...</span>
              <span v-else>{{ supplierToEdit ? 'Simpan Perubahan' : 'Simpan Pemasok' }}</span>
            </button>
            <button 
              type="button"
              @click="emit('close')"
              class="px-3 py-2 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] border border-[#D0D7DE] text-[#1F2328] text-xs font-medium transition-colors"
            >
              Batal
            </button>
          </div>
        </form>
      </div>
    </div>
  </Teleport>
</template>
