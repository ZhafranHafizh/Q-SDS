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
    default: 'normal' // 'small', 'normal', 'large'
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
    class="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-[#1A1A1A] border border-[#262626] text-[#E5E5E5] text-xs select-none"
    :class="[
      size === 'small' ? 'text-[10px] px-1.5 py-0.5' : '',
      size === 'large' ? 'text-sm px-3 py-1.5' : ''
    ]"
    :title="`${info.name}: ${info.description}`"
  >
    <!-- Crisp hazard indicator icon without glow -->
    <component 
      :is="iconComponent" 
      class="w-3.5 h-3.5 flex-shrink-0 text-[#E9543B]" 
    />
    <span class="font-medium text-[#FFFFFF]">{{ info.name }}</span>
    <span class="text-[10px] text-[#888888] font-mono">({{ info.code }})</span>
  </div>
</template>
