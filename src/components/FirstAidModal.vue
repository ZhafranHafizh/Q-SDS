<script setup>
import { ref } from 'vue';
import { 
  X, 
  AlertOctagon, 
  Wind, 
  Hand, 
  Eye, 
  UtensilsCrossed, 
  PhoneCall, 
  CheckCircle2, 
  AlertTriangle 
} from 'lucide-vue-next';

const props = defineProps({
  chemical: {
    type: Object,
    required: true
  },
  isOpen: {
    type: Boolean,
    default: false
  }
});

const emit = defineEmits(['close']);

const activeTab = ref('inhalation');

const tabs = [
  { id: 'inhalation', label: 'Inhalasi', icon: Wind },
  { id: 'skin', label: 'Kontak Kulit', icon: Hand },
  { id: 'eyes', label: 'Kontak Mata', icon: Eye },
  { id: 'ingestion', label: 'Tertelan', icon: UtensilsCrossed },
];
</script>

<template>
  <div 
    v-if="isOpen" 
    class="fixed inset-0 z-50 overflow-y-auto bg-black/85 flex items-center justify-center p-3 sm:p-4"
    @click.self="emit('close')"
  >
    <div 
      class="bg-[#111111] border border-[#262626] rounded-md w-full max-w-2xl overflow-hidden text-[#E5E5E5] flex flex-col max-h-[90vh]"
    >
      <!-- Header Modal (Flat, Solid Border-Driven) -->
      <div class="bg-[#111111] p-4 sm:p-5 border-b border-[#262626] flex items-start justify-between">
        <div>
          <div class="flex items-center gap-2 mb-1">
            <span class="text-[10px] font-mono text-[#E9543B] bg-[#1A1A1A] border border-[#262626] px-1.5 py-0.5 rounded font-bold uppercase">
              Tindakan Darurat (P3K)
            </span>
            <span class="text-xs font-mono text-[#888888]">{{ chemical.code }}</span>
          </div>
          <!-- Judul Utama Solid White -->
          <h2 class="text-lg sm:text-xl font-bold text-[#FFFFFF] tracking-tight">
            {{ chemical.name }}
          </h2>
        </div>

        <button 
          @click="emit('close')"
          class="p-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#888888] hover:text-[#FFFFFF] border border-[#262626] transition-colors"
          title="Tutup"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      <!-- Action Tabs (Flat) -->
      <div class="grid grid-cols-2 sm:grid-cols-4 bg-[#000000] border-b border-[#262626] p-1 gap-1">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          @click="activeTab = tab.id"
          class="flex items-center justify-center gap-1.5 py-2 px-2 rounded text-xs font-medium transition-colors"
          :class="activeTab === tab.id 
            ? 'bg-[#111111] text-[#FFFFFF] border border-[#262626]' 
            : 'text-[#888888] hover:text-[#E5E5E5] hover:bg-[#111111]'"
        >
          <component :is="tab.icon" class="w-3.5 h-3.5" :class="activeTab === tab.id ? 'text-[#E9543B]' : 'text-[#888888]'" />
          <span>{{ tab.label }}</span>
        </button>
      </div>

      <!-- Tab Content Area -->
      <div class="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 text-xs">
        <!-- Selected Exposure Route Instruction Card -->
        <div class="bg-[#000000] rounded-md p-4 border border-[#262626]">
          <div class="text-[11px] font-mono uppercase text-[#888888] mb-2 flex items-center gap-1.5">
            <span class="w-1.5 h-1.5 rounded-full bg-[#E9543B]"></span>
            <span>Instruksi Penanganan:</span>
          </div>

          <div class="text-sm font-medium leading-relaxed text-[#FFFFFF]">
            <p v-if="activeTab === 'inhalation'">
              {{ chemical.first_aid?.inhalation || 'Pindahkan korban ke udara segar. Berikan bantuan pernapasan jika tidak bernapas. Segera cari pertolongan medis.' }}
            </p>
            <p v-else-if="activeTab === 'skin'">
              {{ chemical.first_aid?.skin || 'Bilas kulit segera dengan sabun dan air mengalir selama minimal 15 menit. Lepas pakaian yang terkontaminasi.' }}
            </p>
            <p v-else-if="activeTab === 'eyes'">
              {{ chemical.first_aid?.eyes || 'Segera bilas mata dengan air mengalir selama minimal 15 menit menggunakan stasiun pencuci mata. Buka kelopak mata lebar-lebar.' }}
            </p>
            <p v-else-if="activeTab === 'ingestion'">
              {{ chemical.first_aid?.ingestion || 'JANGAN induksi muntah. Bilas mulut dengan air bersih. Segera bawa ke unit gawat darurat.' }}
            </p>
          </div>
        </div>

        <!-- Peringatan & Langkah Medis (Flat 1px Border) -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div class="bg-[#111111] border border-[#262626] rounded-md p-3 text-[#E5E5E5] flex items-start gap-2">
            <AlertTriangle class="w-4 h-4 text-[#E9543B] flex-shrink-0 mt-0.5" />
            <div>
              <strong class="font-bold block text-white">PERINGATAN:</strong>
              Pastikan penolong mengenakan APD sebelum mengevakuasi korban di area terkontaminasi.
            </div>
          </div>
          <div class="bg-[#111111] border border-[#262626] rounded-md p-3 text-[#E5E5E5] flex items-start gap-2">
            <CheckCircle2 class="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
            <div>
              <strong class="font-bold block text-white">LANGKAH MEDIS:</strong>
              Tunjukkan kode material <strong>{{ chemical.code }}</strong> kepada dokter atau tenaga medis.
            </div>
          </div>
        </div>

        <!-- Hotline Darurat Bar -->
        <div class="bg-[#000000] p-3 rounded-md border border-[#262626] flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-2">
            <PhoneCall class="w-4 h-4 text-[#888888]" />
            <div>
              <div class="text-xs font-semibold text-white">Pos Medis &amp; Tanggap Darurat</div>
              <div class="text-[11px] text-[#888888]">Klinik: Ext. 119 &bull; Ambulans: Ext. 100</div>
            </div>
          </div>
          <a 
            href="tel:119" 
            class="px-3 py-1.5 rounded-md bg-[#E9543B] hover:bg-[#D8432A] text-white font-semibold text-xs transition-colors"
          >
            Hubungi Medis
          </a>
        </div>
      </div>

      <!-- Modal Footer -->
      <div class="bg-[#111111] px-4 py-3 border-t border-[#262626] flex justify-end">
        <button
          @click="emit('close')"
          class="px-3.5 py-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] border border-[#262626] text-[#FFFFFF] font-medium text-xs transition-colors"
        >
          Tutup Panduan P3K
        </button>
      </div>
    </div>
  </div>
</template>
