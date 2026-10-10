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
    class="fixed inset-0 z-50 overflow-y-auto bg-black/40 flex items-center justify-center p-3 sm:p-4"
    @click.self="emit('close')"
  >
    <div 
      class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-md w-full max-w-2xl overflow-hidden text-[#1F2328] shadow-lg flex flex-col max-h-[90vh]"
    >
      <!-- Header Modal (Flat, Solid Border-Driven) -->
      <div class="bg-[#FFFFFF] p-4 sm:p-5 border-b border-[#D0D7DE] flex items-start justify-between">
        <div>
          <div class="flex items-center gap-2 mb-1">
            <span class="text-[10px] font-mono text-red-600 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded font-bold uppercase">
              Tindakan Darurat (P3K)
            </span>
            <span class="text-xs font-mono text-[#656D76]">{{ chemical.code }}</span>
          </div>
          <!-- Judul Utama Solid Text Primary -->
          <h2 class="text-lg sm:text-xl font-bold text-[#1F2328] tracking-tight">
            {{ chemical.name }}
          </h2>
        </div>

        <button 
          @click="emit('close')"
          class="p-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#656D76] hover:text-[#1F2328] border border-[#D0D7DE] transition-colors"
          title="Tutup"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      <!-- Action Tabs (Flat) -->
      <div class="grid grid-cols-2 sm:grid-cols-4 bg-[#F6F8FA] border-b border-[#D0D7DE] p-1 gap-1">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          @click="activeTab = tab.id"
          class="flex items-center justify-center gap-1.5 py-2 px-2 rounded text-xs font-medium transition-colors"
          :class="activeTab === tab.id 
            ? 'bg-[#FFFFFF] text-[#1F2328] border border-[#D0D7DE] shadow-xs' 
            : 'text-[#656D76] hover:text-[#1F2328] hover:bg-[#EAEFF2] border border-transparent'"
        >
          <component :is="tab.icon" class="w-3.5 h-3.5" :class="activeTab === tab.id ? 'text-[#24338A]' : 'text-[#656D76]'" />
          <span>{{ tab.label }}</span>
        </button>
      </div>

      <!-- Tab Content Area -->
      <div class="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 text-xs">
        <!-- Selected Exposure Route Instruction Card -->
        <div class="bg-[#F6F8FA] rounded-md p-4 border border-[#D0D7DE]">
          <div class="text-[11px] font-mono uppercase text-[#656D76] mb-2 flex items-center gap-1.5">
            <span class="w-1.5 h-1.5 rounded-full bg-[#24338A]"></span>
            <span>Instruksi Penanganan:</span>
          </div>

          <div class="text-sm font-medium leading-relaxed text-[#1F2328]">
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
          <div class="bg-[#FFF8C5] border border-[#D4A72C] rounded-md p-3 text-[#594214] flex items-start gap-2">
            <AlertTriangle class="w-4 h-4 text-[#9A6700] flex-shrink-0 mt-0.5" />
            <div>
              <strong class="font-bold block text-[#594214]">PERINGATAN:</strong>
              Pastikan penolong mengenakan APD sebelum mengevakuasi korban di area terkontaminasi.
            </div>
          </div>
          <div class="bg-[#F6F8FA] border border-[#D0D7DE] rounded-md p-3 text-[#1F2328] flex items-start gap-2">
            <CheckCircle2 class="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
            <div>
              <strong class="font-bold block text-[#1F2328]">LANGKAH MEDIS:</strong>
              Tunjukkan kode material <strong>{{ chemical.code }}</strong> kepada dokter atau tenaga medis.
            </div>
          </div>
        </div>

        <!-- Hotline Darurat Bar -->
        <div class="bg-[#F6F8FA] p-3 rounded-md border border-[#D0D7DE] flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-2">
            <PhoneCall class="w-4 h-4 text-[#656D76]" />
            <div>
              <div class="text-xs font-semibold text-[#1F2328]">Pos Medis &amp; Tanggap Darurat</div>
              <div class="text-[11px] text-[#656D76]">Klinik: Ext. 119 &bull; Ambulans: Ext. 100</div>
            </div>
          </div>
          <a 
            href="tel:119" 
            class="px-3 py-1.5 rounded-md bg-[#CF222E] hover:bg-[#A40E26] text-white font-semibold text-xs transition-colors"
          >
            Hubungi Medis
          </a>
        </div>
      </div>

      <!-- Modal Footer -->
      <div class="bg-[#FFFFFF] px-4 py-3 border-t border-[#D0D7DE] flex justify-end">
        <button
          @click="emit('close')"
          class="px-3.5 py-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] border border-[#D0D7DE] text-[#1F2328] font-medium text-xs transition-colors"
        >
          Tutup Panduan P3K
        </button>
      </div>
    </div>
  </div>
</template>
