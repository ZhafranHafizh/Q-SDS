<script setup>
import { ref, computed, onMounted } from 'vue';
import { 
  X, 
  Download, 
  ExternalLink, 
  Maximize2, 
  FileText, 
  Printer,
  FileCheck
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
const isMobile = ref(false);

onMounted(() => {
  if (typeof window !== 'undefined') {
    isMobile.value = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || window.innerWidth < 768;
  }
});

const fullPdfUrl = computed(() => {
  const url = props.pdfUrl || '/sample-msds.pdf';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:')) {
    return url;
  }
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin.replace(/\/$/, '')}${url.startsWith('/') ? '' : '/'}${url}`;
});

// Google Docs Viewer untuk merender PDF di HP Android/iOS tanpa plugin peramban
const googleViewerUrl = computed(() => {
  if (fullPdfUrl.value.startsWith('http')) {
    return `https://docs.google.com/viewer?url=${encodeURIComponent(fullPdfUrl.value)}&embedded=true`;
  }
  return fullPdfUrl.value;
});

const toggleFullscreen = () => {
  isFullscreen.value = !isFullscreen.value;
};

const openInNewTab = () => {
  window.open(fullPdfUrl.value, '_blank', 'noopener,noreferrer');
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
  openInNewTab();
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
            <p class="text-[11px] text-[#888888] font-mono">Dokumen MSDS Resmi</p>
          </div>
        </div>

        <!-- Action Buttons -->
        <div class="flex items-center gap-1.5">
          <!-- Buka di Tab Baru / Viewer Eksternal -->
          <button 
            @click="openInNewTab"
            class="p-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] hover:text-[#FFFFFF] border border-[#262626] transition-colors inline-flex items-center gap-1 text-xs"
            title="Buka Dokumen di Tab Baru"
          >
            <ExternalLink class="w-3.5 h-3.5" />
            <span class="hidden sm:inline">Buka</span>
          </button>

          <!-- Print (Khusus Desktop) -->
          <button 
            v-if="!isMobile"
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
            :href="fullPdfUrl" 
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
        <!-- MODE 1: Layar Mobile (Gunakan Google Docs Viewer atau Card Langsung) -->
        <template v-if="isMobile">
          <div class="w-full h-full flex flex-col">
            <!-- Mobile Action Header -->
            <div class="bg-[#1A1A1A] border-b border-[#262626] p-2.5 flex items-center justify-between text-xs">
              <div class="flex items-center gap-1.5 text-[#E5E5E5] truncate">
                <FileCheck class="w-4 h-4 text-[#E9543B] flex-shrink-0" />
                <span class="truncate">Pratinjau PDF Mobile</span>
              </div>
              <button 
                @click="openInNewTab"
                class="px-2.5 py-1 bg-[#E9543B] hover:bg-[#D8432A] text-white rounded text-xs font-semibold flex items-center gap-1 flex-shrink-0"
              >
                <ExternalLink class="w-3 h-3" />
                <span>Buka Layar Penuh</span>
              </button>
            </div>

            <!-- Frame Google Docs Viewer (Kompatibel dengan Android/iOS) -->
            <div class="flex-1 relative bg-white">
              <iframe
                id="inline-pdf-iframe"
                :src="googleViewerUrl"
                class="w-full h-full border-0"
                title="MSDS Viewer"
                loading="lazy"
              ></iframe>
            </div>
          </div>
        </template>

        <!-- MODE 2: Layar Desktop (Native PDF Browser Object) -->
        <template v-else>
          <object 
            :data="fullPdfUrl" 
            type="application/pdf"
            class="w-full h-full"
          >
            <iframe
              id="inline-pdf-iframe"
              :src="fullPdfUrl"
              class="w-full h-full border-0 bg-white"
              title="MSDS Viewer"
            >
              <div class="p-8 text-center text-[#E5E5E5]">
                <FileText class="w-10 h-10 mx-auto text-[#888888] mb-2" />
                <p class="font-bold text-white mb-2">Buka dokumen secara langsung di peramban:</p>
                <a 
                  :href="fullPdfUrl" 
                  target="_blank"
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#E9543B] hover:bg-[#D8432A] text-white rounded-md font-semibold text-xs transition-colors"
                >
                  <ExternalLink class="w-3.5 h-3.5" />
                  <span>Buka Dokumen PDF</span>
                </a>
              </div>
            </iframe>
          </object>
        </template>
      </div>

      <!-- Quick Hint Bar -->
      <div class="bg-[#111111] px-4 py-2 border-t border-[#262626] text-[11px] text-[#888888] flex items-center justify-between">
        <span>Dokumen Lembar Data Keselamatan Bahan Resmi.</span>
        <span class="font-mono">MSDSIS</span>
      </div>
    </div>
  </div>
</template>
