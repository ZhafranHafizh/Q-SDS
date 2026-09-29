<script setup>
import { computed } from 'vue';
import { getGhsInfo } from '../lib/ghs-data';
import { AlertTriangle, Flame, Skull, HeartPulse, Pipette, Trees } from 'lucide-vue-next';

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

const iconMap = {
  flammable: Flame,
  toxic: Skull,
  health_hazard: HeartPulse,
  corrosive: Pipette,
  irritant: AlertTriangle,
  environmental: Trees
};

const iconComponent = computed(() => iconMap[props.symbolKey] || AlertTriangle);
</script>

<template>
  <div
    class="inline-flex items-center rounded bg-[#1A1A1A] border border-[#262626] text-[#E5E5E5] select-none"
    :class="[
      size === 'small' || size === 'compact' 
        ? 'gap-1 px-1.5 py-0.5 text-[10px]' 
        : size === 'large' 
          ? 'gap-2 px-3 py-1.5 text-sm' 
          : 'gap-1.5 px-2 py-1 text-xs'
    ]"
    :title="`${info.name}: ${info.description}`"
  >
    <!-- Crisp hazard indicator icon without glow -->
    <component 
      :is="iconComponent" 
      class="flex-shrink-0 text-[#E9543B]" 
      :class="size === 'small' || size === 'compact' ? 'w-3 h-3' : 'w-3.5 h-3.5'"
    />
    <span class="font-medium text-[#FFFFFF]">{{ info.name }}</span>
    <span 
      v-if="size !== 'compact'" 
      class="text-[9px] text-[#888888] font-mono hidden sm:inline"
    >
      ({{ info.code }})
    </span>
  </div>
</template>
