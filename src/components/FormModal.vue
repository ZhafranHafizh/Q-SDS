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
    default: 'max-w-lg' // 'max-w-sm' | 'max-w-md' | 'max-w-lg' | 'max-w-xl' | 'max-w-2xl'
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
      class="fixed inset-0 z-50 overflow-y-auto bg-black/85 flex items-start justify-center p-3 sm:p-6 pt-[5vh] sm:pt-[8vh]"
    >
      <!-- Tidak ada @click.self di backdrop agar klik di luar TIDAK menutup modal -->
      <div 
        :class="['bg-[#111111] border border-[#262626] rounded-lg w-full overflow-hidden text-[#E5E5E5] shadow-2xl flex flex-col max-h-[88vh]', maxWidth]"
        role="dialog"
        aria-modal="true"
      >
        <!-- Header Modal -->
        <div class="bg-[#111111] px-4 py-3 border-b border-[#262626] flex items-center justify-between flex-shrink-0">
          <div class="flex items-center gap-2 min-w-0">
            <div 
              v-if="icon"
              class="w-7 h-7 rounded-md bg-[#1A1A1A] border border-[#262626] flex items-center justify-center text-[#E9543B] flex-shrink-0"
            >
              <component :is="icon" class="w-3.5 h-3.5" />
            </div>
            <div class="min-w-0">
              <h3 class="font-bold text-sm text-[#FFFFFF] tracking-tight truncate">
                {{ title }}
              </h3>
              <p v-if="subtitle" class="text-[10px] text-[#888888] truncate mt-0.5">
                {{ subtitle }}
              </p>
            </div>
          </div>

          <button 
            type="button"
            @click="emit('close')"
            class="p-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#888888] hover:text-[#FFFFFF] border border-[#262626] transition-colors flex-shrink-0 ml-3"
            aria-label="Tutup"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <!-- Body Modal (scrollable) -->
        <div class="overflow-y-auto flex-1 p-4">
          <slot />
        </div>

        <!-- Footer Modal (opsional, slot) -->
        <div v-if="$slots.footer" class="bg-[#111111] px-4 py-3 border-t border-[#262626] flex-shrink-0">
          <slot name="footer" />
        </div>
      </div>
    </div>
  </Teleport>
</template>
