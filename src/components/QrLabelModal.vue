<script setup>
import { computed } from 'vue';
import QrcodeVue from 'qrcode.vue';
import { X, Printer } from 'lucide-vue-next';

const props = defineProps({
  line: {
    type: Object,
    required: true
  },
  isOpen: {
    type: Boolean,
    default: false
  }
});

const emit = defineEmits(['close']);

const targetUrl = computed(() => {
  const baseUrl = import.meta.env.VITE_APP_BASE_URL || (typeof window !== 'undefined' ? window.location.origin : '');
  return `${baseUrl.replace(/\/$/, '')}/line/${props.line.slug}`;
});

const handlePrint = () => {
  window.print();
};
</script>

<template>
  <div 
    v-if="isOpen" 
    class="fixed inset-0 z-50 overflow-y-auto bg-black/85 flex items-center justify-center p-3 sm:p-4"
    @click.self="emit('close')"
  >
    <div class="bg-[#111111] border border-[#262626] rounded-md w-full max-w-lg overflow-hidden text-[#E5E5E5]">
      <!-- Modal Header (Flat GitHub Dark) -->
      <div class="bg-[#111111] px-4 py-3 border-b border-[#262626] flex items-center justify-between no-print">
        <div>
          <h3 class="font-bold text-sm text-[#FFFFFF]">Cetak Label QR Lini Produksi</h3>
          <p class="text-xs text-[#888888]">Format Stiker Standar Industri: 50 &times; 30 mm</p>
        </div>
        <button 
          @click="emit('close')"
          class="p-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#888888] hover:text-[#FFFFFF] border border-[#262626] transition-colors"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      <!-- Preview Body -->
      <div class="p-6 flex flex-col items-center justify-center bg-[#000000] no-print">
        <div class="text-[11px] text-[#888888] mb-3 font-mono">
          Pratinjau Stiker Fisik (Rasio Skala 50mm &times; 30mm):
        </div>

        <!-- STIKER PREVIEW ON SCREEN (50mm x 30mm) -->
        <div 
          class="bg-white text-black p-2 rounded shadow border border-[#262626] flex flex-col justify-between select-none relative"
          style="width: 320px; height: 192px;"
        >
          <!-- Header Stiker -->
          <div class="flex items-center justify-between border-b border-black pb-1">
            <div class="flex items-center gap-1">
              <span class="bg-black text-white text-[8px] font-bold px-1 py-0.5 rounded">MSDSIS</span>
              <span class="text-[9px] font-bold tracking-tight uppercase">SISTEM KESELAMATAN</span>
            </div>
            <span class="text-[8px] font-mono font-bold text-neutral-600">50&times;30mm</span>
          </div>

          <!-- Body Stiker -->
          <div class="flex items-center justify-between gap-2 my-auto">
            <!-- Info Text Kiri -->
            <div class="flex-1 pr-1">
              <div class="text-[13px] font-black leading-tight text-black line-clamp-2">
                {{ line.name }}
              </div>
              <div class="text-[9px] font-mono text-neutral-800 font-bold mt-0.5">
                SLUG: {{ line.slug }}
              </div>
              <div class="text-[8px] text-neutral-700 leading-tight mt-1 line-clamp-1">
                Lokasi: {{ line.location || 'Area Produksi' }}
              </div>
              <div class="inline-block mt-1 px-1 py-0.5 bg-black text-white rounded text-[7px] font-bold">
                SCAN UNTUK MSDS &amp; P3K
              </div>
            </div>

            <!-- QR Code Kanan -->
            <div class="bg-white p-1 rounded border border-neutral-300 flex-shrink-0 flex items-center justify-center">
              <qrcode-vue 
                :value="targetUrl" 
                :size="95" 
                level="H" 
                render-as="svg" 
              />
            </div>
          </div>

          <!-- Footer Stiker -->
          <div class="border-t border-neutral-300 pt-0.5 flex items-center justify-between text-[7px] font-mono text-neutral-600">
            <span>MSDSIS PORTAL</span>
            <span class="truncate max-w-[160px]">{{ targetUrl }}</span>
          </div>
        </div>

        <p class="text-xs text-[#888888] mt-4 text-center max-w-xs">
          Ukuran cetak otomatis disesuaikan 50&times;30 mm untuk printer label industri.
        </p>
      </div>

      <!-- Modal Footer Action -->
      <div class="bg-[#111111] px-4 py-3 border-t border-[#262626] flex items-center justify-between no-print">
        <button 
          @click="emit('close')"
          class="px-3 py-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] text-xs font-medium border border-[#262626] transition-colors"
        >
          Tutup
        </button>

        <button 
          @click="handlePrint"
          class="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-[#E9543B] hover:bg-[#D8432A] text-white font-semibold text-xs transition-colors"
        >
          <Printer class="w-3.5 h-3.5" />
          <span>Cetak Label Sekarang</span>
        </button>
      </div>
    </div>

    <!-- ELEMEN KHUSUS CETAK PRINTER STIKER (50mm x 30mm) -->
    <div class="sticker-print-area">
      <!-- Header -->
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 0.5pt solid #000; padding-bottom: 0.5mm;">
        <div style="font-size: 5.5pt; font-weight: 900; letter-spacing: -0.2pt;">
          <span style="background: #000; color: #fff; padding: 0.2mm 0.8mm; font-weight: bold;">MSDSIS</span> KESELAMATAN KERJA
        </div>
        <div style="font-size: 5pt; font-weight: bold; font-family: monospace;">50x30mm</div>
      </div>

      <!-- Main Body -->
      <div style="display: flex; justify-content: space-between; align-items: center; flex: 1; padding: 0.5mm 0;">
        <div style="flex: 1; padding-right: 1mm;">
          <div style="font-size: 7.5pt; font-weight: 900; line-height: 1.1; margin-bottom: 0.5mm;">
            {{ line.name }}
          </div>
          <div style="font-size: 5pt; font-family: monospace; font-weight: bold; color: #222;">
            /line/{{ line.slug }}
          </div>
          <div style="font-size: 4.5pt; color: #444; line-height: 1.1; margin-top: 0.5mm;">
            {{ line.location || 'Area Produksi' }}
          </div>
          <div style="font-size: 4.5pt; font-weight: bold; background: #000; color: #fff; padding: 0.2mm 0.6mm; display: inline-block; margin-top: 0.5mm;">
            SCAN MSDS &amp; P3K
          </div>
        </div>

        <div style="flex-shrink: 0; padding: 0.2mm;">
          <qrcode-vue 
            :value="targetUrl" 
            :size="68" 
            level="H" 
            render-as="svg" 
          />
        </div>
      </div>

      <!-- Footer -->
      <div style="display: flex; justify-content: space-between; align-items: center; border-top: 0.4pt solid #333; padding-top: 0.3mm; font-size: 4pt; font-family: monospace; color: #333;">
        <span>MSDSIS PORTAL</span>
        <span>STANDAR KESELAMATAN</span>
      </div>
    </div>
  </div>
</template>
