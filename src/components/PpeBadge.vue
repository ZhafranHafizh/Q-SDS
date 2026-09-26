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
    class="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-[#1A1A1A] border border-[#262626] text-xs select-none"
    :title="`${info.name} (${info.standard})`"
  >
    <component :is="iconComponent" class="w-3.5 h-3.5 flex-shrink-0 text-[#888888]" />
    <span class="text-[#E5E5E5] font-medium truncate max-w-[180px]">{{ info.name }}</span>
  </div>
</template>
