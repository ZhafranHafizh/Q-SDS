<script setup>
import { onMounted, onUnmounted } from 'vue';
import { AlertTriangle, Trash2, X } from 'lucide-vue-next';

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false
  },
  title: {
    type: String,
    default: 'Konfirmasi Tindakan'
  },
  message: {
    type: String,
    default: 'Apakah Anda yakin ingin melanjutkan tindakan ini?'
  },
  itemName: {
    type: String,
    default: ''
  },
  confirmText: {
    type: String,
    default: 'Ya, Lanjutkan'
  },
  cancelText: {
    type: String,
    default: 'Batal'
  },
  variant: {
    type: String,
    default: 'danger', // 'danger' | 'warning' | 'primary'
    validator: (v) => ['danger', 'warning', 'primary'].includes(v)
  },
  isLoading: {
    type: Boolean,
    default: false
  }
});

const emit = defineEmits(['confirm', 'close']);

const handleKeyDown = (e) => {
  if (props.isOpen && e.key === 'Escape' && !props.isLoading) {
    emit('close');
  }
};

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeyDown);
});
</script>

<template>
  <Teleport to="body">
    <div 
      v-if="isOpen" 
      class="fixed inset-0 z-[80] overflow-y-auto bg-black/50 flex items-center justify-center p-3 sm:p-4 no-print"
      @click.self="!isLoading && emit('close')"
    >
      <div 
        class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-md w-full max-w-md overflow-hidden text-[#1F2328] shadow-lg flex flex-col"
        role="dialog"
        aria-modal="true"
      >
        <!-- Header Modal -->
        <div class="bg-[#FFFFFF] px-4 py-3 border-b border-[#D0D7DE] flex items-center justify-between">
          <div class="flex items-center gap-2">
            <div 
              class="w-6 h-6 rounded flex items-center justify-center border"
              :class="variant === 'danger' 
                ? 'bg-red-50 border-red-200 text-red-600' 
                : 'bg-[#F6F8FA] border-[#D0D7DE] text-[#24338A]'"
            >
              <Trash2 v-if="variant === 'danger'" class="w-3.5 h-3.5" />
              <AlertTriangle v-else class="w-3.5 h-3.5" />
            </div>
            <h3 class="font-bold text-sm text-[#1F2328] tracking-tight">
              {{ title }}
            </h3>
          </div>

          <button 
            v-if="!isLoading"
            @click="emit('close')"
            class="p-1 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#656D76] hover:text-[#1F2328] border border-[#D0D7DE] transition-colors"
            aria-label="Tutup"
          >
            <X class="w-3.5 h-3.5" />
          </button>
        </div>

        <!-- Body Modal -->
        <div class="p-4 space-y-3 text-xs">
          <p class="text-[#1F2328] leading-relaxed">
            {{ message }}
          </p>

          <!-- Badge Highlight Nama Item (jika ada) -->
          <div 
            v-if="itemName" 
            class="bg-[#F6F8FA] border border-[#D0D7DE] rounded-md px-3 py-2 flex items-center justify-between"
          >
            <span class="text-[#656D76] font-mono text-[11px]">Objek Terpilih:</span>
            <span class="font-bold text-[#1F2328] text-xs font-mono truncate max-w-[240px]">
              {{ itemName }}
            </span>
          </div>
        </div>

        <!-- Footer Aksi -->
        <div class="bg-[#FFFFFF] px-4 py-3 border-t border-[#D0D7DE] flex items-center justify-end gap-2">
          <button 
            type="button"
            :disabled="isLoading"
            @click="emit('close')"
            class="px-3 py-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] text-xs font-medium border border-[#D0D7DE] transition-colors disabled:opacity-50"
          >
            {{ cancelText }}
          </button>

          <button 
            type="button"
            :disabled="isLoading"
            @click="emit('confirm')"
            class="px-3.5 py-1.5 rounded-md text-white text-xs font-semibold transition-colors disabled:opacity-50 flex items-center gap-1.5"
            :class="variant === 'danger' 
              ? 'bg-[#CF222E] hover:bg-[#A40E26]' 
              : 'bg-[#24338A] hover:bg-[#1B2773]'"
          >
            <span v-if="isLoading">Memproses...</span>
            <span v-else>{{ confirmText }}</span>
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
