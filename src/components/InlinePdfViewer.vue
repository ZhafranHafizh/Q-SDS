<script setup>
import { ref, computed } from 'vue';
import { 
  X, 
  Download, 
  ExternalLink, 
  Maximize2, 
  FileText, 
  Printer
} from 'lucide-vue-next';

const props = defineProps({
  pdfUrl: {
    type: String,
    required: true
  },
  title: {
    type: String,
    default: 'Lembar Data Keselamatan Bahan'
  },
  isOpen: {
    type: Boolean,
    default: false
  }
});

const emit = defineEmits(['close']);
const isFullscreen = ref(false);

const computedPdfUrl = computed(() => {
  if (!props.pdfUrl) return '/sample-msds.pdf';
  return props.pdfUrl;
});

const toggleFullscreen = () => {
  isFullscreen.value = !isFullscreen.value;
};

const handlePrint = () => {
  const iframe = document.getElementById('inline-pdf-iframe');
  if (iframe && iframe.contentWindow) {
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
      return;
    } catch (e) {
      console.warn('Iframe print fallback to window open:', e);
    }
  }
  window.open(computedPdfUrl.value, '_blank');
};
</script>

<template>
  <div 
    v-if="isOpen" 
    class="fixed inset-0 z-50 overflow-hidden bg-black/85 flex items-center justify-center p-2 sm:p-4"
    @click.self="emit('close')"
  >
    <div 
      class="bg-[#111111] border border-[#262626] rounded-md w-full flex flex-col overflow-hidden"
      :class="isFullscreen ? 'h-full max-h-screen rounded-none' : 'max-w-5xl h-[88vh]'"
    >
      <!-- Viewer Header Toolbar (Flat GitHub Dark) -->
      <div class="bg-[#111111] px-4 py-3 border-b border-[#262626] flex items-center justify-between flex-shrink-0">
        <div class="flex items-center gap-2.5 overflow-hidden">
          <FileText class="w-4 h-4 text-[#888888] flex-shrink-0" />
          <div class="truncate">
            <h3 class="text-sm font-bold text-[#FFFFFF] truncate max-w-sm sm:max-w-md md:max-w-lg">
              {{ title }}
            </h3>
            <p class="text-[11px] text-[#888888] font-mono">Pratinjau Dokumen Inline</p>
          </div>
        </div>

        <!-- Action Buttons -->
        <div class="flex items-center gap-1.5">
          <!-- Print -->
          <button 
            @click="handlePrint"
            class="p-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] hover:text-[#FFFFFF] border border-[#262626] transition-colors"
            title="Cetak Dokumen"
          >
            <Printer class="w-3.5 h-3.5" />
          </button>

          <!-- Toggle Fullscreen -->
          <button 
            @click="toggleFullscreen"
            class="p-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] hover:text-[#FFFFFF] border border-[#262626] transition-colors hidden sm:inline-flex"
            :title="isFullscreen ? 'Kecilkan Tampilan' : 'Layar Penuh'"
          >
            <Maximize2 class="w-3.5 h-3.5" />
          </button>

          <!-- Download -->
          <a 
            :href="computedPdfUrl" 
            download 
            target="_blank"
            class="p-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] hover:text-[#FFFFFF] border border-[#262626] transition-colors"
            title="Unduh Berkas"
          >
            <Download class="w-3.5 h-3.5" />
          </a>

          <!-- Close -->
          <button 
            @click="emit('close')"
            class="p-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] hover:text-[#FFFFFF] border border-[#262626] transition-colors ml-1"
            title="Tutup"
          >
            <X class="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <!-- PDF Display Body -->
      <div class="flex-1 w-full h-full bg-[#000000] relative flex items-center justify-center overflow-hidden">
        <object 
          :data="computedPdfUrl" 
          type="application/pdf"
          class="w-full h-full"
        >
          <iframe
            id="inline-pdf-iframe"
            :src="computedPdfUrl"
            class="w-full h-full border-0 bg-white"
            title="MSDS Viewer"
          >
            <div class="p-8 text-center text-[#E5E5E5]">
              <FileText class="w-10 h-10 mx-auto text-[#888888] mb-2" />
              <p class="font-bold text-white mb-2">Buka dokumen secara langsung di peramban:</p>
              <a 
                :href="computedPdfUrl" 
                target="_blank"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#E9543B] hover:bg-[#D8432A] text-white rounded-md font-semibold text-xs transition-colors"
              >
                <ExternalLink class="w-3.5 h-3.5" />
                <span>Buka Dokumen PDF</span>
              </a>
            </div>
          </iframe>
        </object>
      </div>

      <!-- Quick Hint Bar -->
      <div class="bg-[#111111] px-4 py-2 border-t border-[#262626] text-[11px] text-[#888888] flex items-center justify-between">
        <span>Dokumen Lembar Data Keselamatan Bahan Resmi.</span>
        <span class="font-mono">MSDSIS</span>
      </div>
    </div>
  </div>
</template>
