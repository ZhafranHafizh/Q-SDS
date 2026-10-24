<script setup>
import { X } from 'lucide-vue-next';

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false
  },
  title: {
    type: String,
    default: 'Formulir'
  },
  subtitle: {
    type: String,
    default: ''
  },
  icon: {
    type: Object,
    default: null
  },
  maxWidth: {
    type: String,
    default: 'max-w-lg' // 'max-w-sm' | 'max-w-md' | 'max-w-lg' | 'max-w-xl' | 'max-w-2xl' | 'max-w-3xl' | 'max-w-4xl' | 'max-w-5xl'
  }
});

const emit = defineEmits(['close']);

// Modal hanya bisa ditutup via klik tombol X di kanan atas atau tombol Tutup di bawah
// (Tidak bisa ditutup via klik di luar modal maupun Escape key agar input form aman)
</script>

<template>
  <Teleport to="body">
    <div 
      v-if="isOpen" 
      class="fixed inset-0 z-50 overflow-y-auto bg-black/40 flex items-start justify-center p-3 sm:p-6 pt-[5vh] sm:pt-[8vh]"
    >
      <!-- Tidak ada @click.self di backdrop agar klik di luar TIDAK menutup modal -->
      <div 
        :class="['bg-[#FFFFFF] border border-[#D0D7DE] rounded-lg w-full overflow-hidden text-[#1F2328] shadow-lg flex flex-col max-h-[88vh]', maxWidth]"
        role="dialog"
        aria-modal="true"
      >
        <!-- Header Modal -->
        <div class="bg-[#FFFFFF] px-4 py-3 border-b border-[#D0D7DE] flex items-center justify-between flex-shrink-0">
          <div class="flex items-center gap-2 min-w-0">
            <div 
              v-if="icon"
              class="w-7 h-7 rounded-md bg-[#F6F8FA] border border-[#D0D7DE] flex items-center justify-center text-[#24338A] flex-shrink-0"
            >
              <component :is="icon" class="w-3.5 h-3.5" />
            </div>
            <div class="min-w-0">
              <h3 class="font-bold text-sm text-[#1F2328] tracking-tight truncate">
                {{ title }}
              </h3>
              <p v-if="subtitle" class="text-[10px] text-[#656D76] truncate mt-0.5">
                {{ subtitle }}
              </p>
            </div>
          </div>

          <button 
            type="button"
            @click="emit('close')"
            class="p-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#656D76] hover:text-[#1F2328] border border-[#D0D7DE] transition-colors flex-shrink-0 ml-3"
            aria-label="Tutup"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <!-- Body Modal (scrollable) -->
        <div class="overflow-y-auto flex-1 p-4 bg-[#FFFFFF]">
          <slot />
        </div>

        <!-- Footer Modal (opsional, slot) -->
        <div v-if="$slots.footer" class="bg-[#FFFFFF] px-4 py-3 border-t border-[#D0D7DE] flex-shrink-0">
          <slot name="footer" />
        </div>
      </div>
    </div>
  </Teleport>
</template>
