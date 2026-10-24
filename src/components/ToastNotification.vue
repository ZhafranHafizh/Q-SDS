<script setup>
import { toasts, removeToast } from '../lib/toast-service';
import { 
  CheckCircle2, 
  Ban, 
  AlertTriangle, 
  Info, 
  X,
  Bell
} from 'lucide-vue-next';

const getBorderClass = (type) => {
  switch (type) {
    case 'error':
      return 'border-l-4 border-l-rose-600 border-[#D0D7DE]';
    case 'warning':
      return 'border-l-4 border-l-amber-500 border-[#D0D7DE]';
    case 'info':
      return 'border-l-4 border-l-[#24338A] border-[#D0D7DE]';
    case 'success':
    default:
      return 'border-l-4 border-l-emerald-600 border-[#D0D7DE]';
  }
};

const getIconBadgeClass = (type) => {
  switch (type) {
    case 'error':
      return 'bg-rose-50 text-rose-600 border-rose-200';
    case 'warning':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'info':
      return 'bg-blue-50 text-[#24338A] border-blue-200';
    case 'success':
    default:
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
};
</script>

<template>
  <div 
    class="fixed bottom-5 right-5 z-[9999] pointer-events-none flex flex-col gap-2.5 max-w-sm w-full px-4 sm:px-0"
    role="region"
    aria-label="Notifikasi Sistem"
  >
    <TransitionGroup
      enter-active-class="transform ease-out duration-300 transition"
      enter-from-class="translate-y-4 opacity-0 sm:translate-y-0 sm:translate-x-4"
      enter-to-class="translate-y-0 opacity-100 sm:translate-x-0"
      leave-active-class="transition ease-in duration-200"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0 translate-x-4 scale-95"
    >
      <div 
        v-for="toast in toasts" 
        :key="toast.id"
        :class="[
          'pointer-events-auto bg-[#FFFFFF] border rounded-lg p-3.5 shadow-xl flex items-start gap-3 transition-all',
          getBorderClass(toast.type)
        ]"
      >
        <!-- Icon Badge -->
        <div 
          :class="[
            'w-7 h-7 rounded-md border flex items-center justify-center flex-shrink-0 mt-0.5',
            getIconBadgeClass(toast.type)
          ]"
        >
          <Ban v-if="toast.type === 'error'" class="w-4 h-4" />
          <AlertTriangle v-else-if="toast.type === 'warning'" class="w-4 h-4" />
          <Info v-else-if="toast.type === 'info'" class="w-4 h-4" />
          <CheckCircle2 v-else class="w-4 h-4" />
        </div>

        <!-- Content -->
        <div class="flex-1 min-w-0 pr-1">
          <div class="flex items-center justify-between gap-2">
            <h4 class="text-xs font-bold text-[#1F2328] tracking-tight truncate">
              {{ toast.title }}
            </h4>
            <span class="text-[10px] text-[#656D76] font-mono flex-shrink-0">
              {{ toast.timestamp }}
            </span>
          </div>

          <p class="text-xs text-[#656D76] mt-0.5 leading-relaxed break-words">
            {{ toast.message }}
          </p>
        </div>

        <!-- Close Button -->
        <button 
          type="button"
          @click="removeToast(toast.id)"
          class="p-1 rounded-md text-[#656D76] hover:text-[#1F2328] hover:bg-[#F6F8FA] border border-transparent hover:border-[#D0D7DE] transition-colors flex-shrink-0 -mr-1 -mt-1 cursor-pointer"
          title="Tutup Notifikasi"
        >
          <X class="w-3.5 h-3.5" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>
