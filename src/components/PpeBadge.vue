<script setup>
import { computed } from 'vue';
import { getPpeInfo } from '../lib/ppe-data';
import { 
  ShieldAlert, 
  Shield, 
  Hand, 
  Glasses, 
  Eye, 
  Shirt, 
  ShieldCheck, 
  Footprints 
} from 'lucide-vue-next';

const props = defineProps({
  ppeKey: {
    type: String,
    required: true
  },
  size: {
    type: String,
    default: 'normal' // 'small', 'compact', 'normal'
  }
});

const info = computed(() => getPpeInfo(props.ppeKey));

const iconMap = {
  respirator_organic_vapor: ShieldAlert,
  respirator_full_face: Shield,
  chemical_res_gloves: Hand,
  butyl_gloves: Hand,
  safety_goggles: Glasses,
  face_shield: Eye,
  protective_apron: Shirt,
  chemical_suit: ShieldCheck,
  antistatic_shoes: Footprints
};

const iconComponent = computed(() => iconMap[props.ppeKey] || Shield);
</script>

<template>
  <div 
    class="inline-flex items-center rounded bg-[#F6F8FA] border border-[#D0D7DE] select-none"
    :class="[
      size === 'small' || size === 'compact' 
        ? 'gap-1 px-1.5 py-0.5 text-[10px]' 
        : 'gap-1.5 px-2 py-1 text-xs'
    ]"
    :title="`${info.name} (${info.standard})`"
  >
    <component 
      :is="iconComponent" 
      class="flex-shrink-0 text-[#24338A]" 
      :class="size === 'small' || size === 'compact' ? 'w-3 h-3' : 'w-3.5 h-3.5'"
    />
    <span 
      class="text-[#1F2328] font-medium truncate"
      :class="size === 'small' || size === 'compact' ? 'max-w-[130px] sm:max-w-[160px]' : 'max-w-[180px]'"
    >
      {{ info.name }}
    </span>
  </div>
</template>
