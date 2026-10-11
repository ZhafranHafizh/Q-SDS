<script setup>
import { computed } from 'vue';
import { getGhsInfo } from '../lib/ghs-data';

const props = defineProps({
  symbolKey: {
    type: String,
    required: true
  },
  size: {
    type: String,
    default: 'normal' // 'small', 'compact', 'normal', 'large'
  }
});

const info = computed(() => getGhsInfo(props.symbolKey));
</script>

<template>
  <div
    v-if="info"
    class="inline-flex items-center rounded bg-[#FFFFFF] border border-[#D0D7DE] text-[#1F2328] select-none shadow-xs"
    :class="[
      size === 'small' || size === 'compact' 
        ? 'gap-1 px-1.5 py-0.5 text-[10px]' 
        : size === 'large' 
          ? 'gap-2 px-3 py-1.5 text-sm' 
          : 'gap-1.5 px-2 py-1 text-xs'
    ]"
    :title="`${info.name} (${info.code}): ${info.description}`"
  >
    <!-- Piktogram GHS Belah Ketupat Merah Resmi -->
    <img 
      v-if="info.svg"
      :src="info.svg" 
      :alt="info.name"
      class="flex-shrink-0 object-contain drop-shadow-xs"
      :class="[
        size === 'small' || size === 'compact' 
          ? 'w-3.5 h-3.5' 
          : size === 'large' 
            ? 'w-5 h-5' 
            : 'w-4 h-4'
      ]"
      loading="lazy"
    />
    <span class="font-medium text-[#1F2328]">{{ info.name }}</span>
    <span 
      v-if="info.code && size !== 'compact'" 
      class="text-[9px] text-[#656D76] font-mono hidden sm:inline"
    >
      ({{ info.code }})
    </span>
  </div>
</template>
