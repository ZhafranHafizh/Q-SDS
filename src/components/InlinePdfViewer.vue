<script setup>
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue';
import * as pdfjsLib from 'pdfjs-dist';
import { 
  X, 
  Download, 
  ExternalLink, 
  Maximize2, 
  FileText, 
  Printer,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCw,
  HardDriveDownload,
  WifiOff,
  AlertCircle,
  Loader2,
  CheckCircle2
} from 'lucide-vue-next';
import { getPdfData, isPdfCached, cachePdf, normalizePdfUrl } from '../lib/pdf-cache';

// Set worker PDF.js publik lokal yang di-cache untuk offline
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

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

// State PDF Viewer
const canvasRef = ref(null);
const containerRef = ref(null);
const isFullscreen = ref(false);
const isLoading = ref(true);
const isRendering = ref(false);
const errorMessage = ref(null);
const isCachedLocally = ref(false);
const isSavingCache = ref(false);

const pdfDoc = ref(null);
const currentPage = ref(1);
const totalPages = ref(0);
const userScale = ref(1.0);
const renderTask = ref(null);

const fullPdfUrl = computed(() => {
  return normalizePdfUrl(props.pdfUrl);
});

// Periksa status cache lokal
const checkCacheStatus = async () => {
  if (props.pdfUrl) {
    isCachedLocally.value = await isPdfCached(props.pdfUrl);
  }
};

// Simpan manual ke cache luring
const saveToOfflineCache = async () => {
  isSavingCache.value = true;
  try {
    const success = await cachePdf(props.pdfUrl);
    if (success) {
      isCachedLocally.value = true;
    }
  } catch (err) {
    console.warn('Gagal menyimpan cache:', err);
  } finally {
    isSavingCache.value = false;
  }
};

// Render halaman PDF ke Canvas HTML5
const renderPage = async (pageNumber) => {
  if (!pdfDoc.value) return;
  isRendering.value = true;

  try {
    const page = await pdfDoc.value.getPage(pageNumber);
    const canvas = canvasRef.value;
    if (!canvas) return;

    const context = canvas.getContext('2d');
    
    // Hitung skala agar pas di layar HP atau desktop
    const containerWidth = containerRef.value ? containerRef.value.clientWidth - 24 : 500;
    const unscaledViewport = page.getViewport({ scale: 1 });
    const fitScale = (containerWidth / unscaledViewport.width) * userScale.value;
    const targetScale = Math.max(0.6, Math.min(fitScale, 3.5));
    const viewport = page.getViewport({ scale: targetScale });

    // Dukung layar retina / High DPI smartphone
    const outputScale = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    canvas.width = Math.floor(viewport.width * outputScale);
    canvas.height = Math.floor(viewport.height * outputScale);
    canvas.style.width = Math.floor(viewport.width) + 'px';
    canvas.style.height = Math.floor(viewport.height) + 'px';

    const transform = outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : null;

    const renderContext = {
      canvasContext: context,
      transform: transform,
      viewport: viewport
    };

    if (renderTask.value) {
      renderTask.value.cancel();
    }

    renderTask.value = page.render(renderContext);
    await renderTask.value.promise;
    currentPage.value = pageNumber;
  } catch (err) {
    if (err?.name !== 'RenderingCancelledException') {
      console.error('Error rendering page:', err);
    }
  } finally {
    isRendering.value = false;
  }
};

// Muat dokumen PDF secara offline-first via PDF.js
const loadDocument = async () => {
  if (!props.isOpen || !props.pdfUrl) return;

  isLoading.value = true;
  errorMessage.value = null;
  pdfDoc.value = null;
  currentPage.value = 1;

  try {
    await checkCacheStatus();
    
    // 1. Ambil ArrayBuffer data (dari CacheStorage perangkat atau network)
    const { data, fromCache } = await getPdfData(props.pdfUrl);
    isCachedLocally.value = fromCache || true;

    // 2. Parse dokumen lewat PDF.js
    const loadingTask = pdfjsLib.getDocument({
      data: data,
      cMapPacked: true,
    });

    // Pasang safety timeout 12 detik agar tidak pernah stuck di loading tak terhingga
    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => reject(new Error('Waktu memuat dokumen melebihi batas (Timeout). Silakan periksa koneksi atau coba muat ulang.')), 12000)
    );

    const doc = await Promise.race([loadingTask.promise, timeoutPromise]);
    pdfDoc.value = doc;
    totalPages.value = doc.numPages;

    await nextTick();
    await renderPage(1);
  } catch (err) {
    console.error('Gagal membuka berkas PDF:', err);
    errorMessage.value = err.message || 'Gagal memproses dokumen PDF.';
  } finally {
    isLoading.value = false;
  }
};

const nextPage = () => {
  if (currentPage.value < totalPages.value) {
    renderPage(currentPage.value + 1);
  }
};

const prevPage = () => {
  if (currentPage.value > 1) {
    renderPage(currentPage.value - 1);
  }
};

const zoomIn = () => {
  userScale.value = Math.min(userScale.value + 0.25, 2.5);
  renderPage(currentPage.value);
};

const zoomOut = () => {
  userScale.value = Math.max(userScale.value - 0.25, 0.75);
  renderPage(currentPage.value);
};

const resetZoom = () => {
  userScale.value = 1.0;
  renderPage(currentPage.value);
};

const toggleFullscreen = () => {
  isFullscreen.value = !isFullscreen.value;
  nextTick(() => {
    renderPage(currentPage.value);
  });
};

const openInNewTab = () => {
  window.open(fullPdfUrl.value, '_blank', 'noopener,noreferrer');
};

const handlePrint = () => {
  window.print();
};

watch(() => props.isOpen, (newVal) => {
  if (newVal) {
    loadDocument();
  } else {
    if (renderTask.value) {
      renderTask.value.cancel();
    }
    pdfDoc.value = null;
  }
}, { immediate: true });

watch(() => props.pdfUrl, () => {
  if (props.isOpen) {
    loadDocument();
  }
});
</script>

<template>
  <div 
    v-if="isOpen" 
    class="fixed inset-0 z-50 overflow-hidden bg-black/85 flex items-center justify-center p-2 sm:p-4 no-print"
    @click.self="emit('close')"
  >
    <div 
      class="bg-[#111111] border border-[#262626] rounded-md w-full flex flex-col overflow-hidden text-[#E5E5E5] shadow-2xl"
      :class="isFullscreen ? 'h-full max-h-screen rounded-none' : 'max-w-5xl h-[92vh]'"
    >
      <!-- Viewer Header Toolbar (Flat GitHub Dark) -->
      <div class="bg-[#111111] px-4 py-3 border-b border-[#262626] flex items-center justify-between flex-shrink-0">
        <div class="flex items-center gap-2.5 overflow-hidden">
          <FileText class="w-4 h-4 text-[#888888] flex-shrink-0" />
          <div class="truncate">
            <h3 class="text-sm font-bold text-[#FFFFFF] truncate max-w-xs sm:max-w-md md:max-w-lg">
              {{ title }}
            </h3>
            <div class="flex items-center gap-2 text-[11px] font-mono mt-0.5">
              <span v-if="isCachedLocally" class="inline-flex items-center gap-1 text-emerald-400">
                <CheckCircle2 class="w-3 h-3" />
                <span>Tersimpan di HP (Akses Luring Aktif)</span>
              </span>
              <span v-else class="text-[#888888]">
                Mode Penampil PDF Luring
              </span>
            </div>
          </div>
        </div>

        <!-- Action Buttons -->
        <div class="flex items-center gap-1.5">
          <!-- Tombol Simpan Luring jika belum di-cache -->
          <button
            v-if="!isCachedLocally && !errorMessage"
            @click="saveToOfflineCache"
            :disabled="isSavingCache"
            class="px-2.5 py-1 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] hover:text-white border border-[#262626] text-xs font-medium transition-colors inline-flex items-center gap-1"
            title="Simpan dokumen ini ke memori ponsel untuk akses tanpa sinyal"
          >
            <HardDriveDownload class="w-3.5 h-3.5 text-[#E9543B]" />
            <span class="hidden sm:inline">{{ isSavingCache ? 'Menyimpan...' : 'Simpan Luring' }}</span>
          </button>

          <!-- Toggle Fullscreen -->
          <button 
            @click="toggleFullscreen"
            class="p-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] hover:text-[#FFFFFF] border border-[#262626] transition-colors hidden sm:inline-flex"
            :title="isFullscreen ? 'Kecilkan Tampilan' : 'Layar Penuh'"
          >
            <Maximize2 class="w-3.5 h-3.5" />
          </button>

          <!-- Download Asli -->
          <a 
            :href="fullPdfUrl" 
            download 
            target="_blank"
            class="p-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] hover:text-[#FFFFFF] border border-[#262626] transition-colors"
            title="Unduh Berkas PDF Resmi"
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

      <!-- Navigation & Zoom Bar (Khusus saat PDF aktif) -->
      <div 
        v-if="pdfDoc && !errorMessage" 
        class="bg-[#000000] border-b border-[#262626] px-3 py-1.5 flex items-center justify-between text-xs flex-shrink-0"
      >
        <!-- Kontrol Halaman -->
        <div class="flex items-center gap-1.5">
          <button
            @click="prevPage"
            :disabled="currentPage <= 1 || isRendering"
            class="p-1 rounded bg-[#111111] hover:bg-[#222222] disabled:opacity-30 border border-[#262626] transition-colors"
            title="Halaman Sebelumnya"
          >
            <ChevronLeft class="w-4 h-4" />
          </button>
          
          <span class="font-mono text-xs text-[#E5E5E5] px-2">
            Halaman <strong class="text-white">{{ currentPage }}</strong> / {{ totalPages }}
          </span>

          <button
            @click="nextPage"
            :disabled="currentPage >= totalPages || isRendering"
            class="p-1 rounded bg-[#111111] hover:bg-[#222222] disabled:opacity-30 border border-[#262626] transition-colors"
            title="Halaman Selanjutnya"
          >
            <ChevronRight class="w-4 h-4" />
          </button>
        </div>

        <!-- Kontrol Zoom -->
        <div class="flex items-center gap-1.5">
          <button
            @click="zoomOut"
            class="p-1 rounded bg-[#111111] hover:bg-[#222222] border border-[#262626] text-[#888888] hover:text-white transition-colors"
            title="Kecilkan (Zoom Out)"
          >
            <ZoomOut class="w-3.5 h-3.5" />
          </button>

          <button
            @click="resetZoom"
            class="px-2 py-0.5 rounded bg-[#111111] hover:bg-[#222222] border border-[#262626] text-[10px] font-mono text-[#888888] hover:text-white transition-colors"
            title="Reset Zoom Pas Layar"
          >
            {{ Math.round(userScale * 100) }}%
          </button>

          <button
            @click="zoomIn"
            class="p-1 rounded bg-[#111111] hover:bg-[#222222] border border-[#262626] text-[#888888] hover:text-white transition-colors"
            title="Perbesar (Zoom In)"
          >
            <ZoomIn class="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <!-- PDF Canvas Display Body -->
      <div 
        ref="containerRef"
        class="flex-1 w-full bg-[#000000] relative overflow-y-auto overflow-x-auto p-2 sm:p-4 flex flex-col items-center justify-start select-none"
      >
        <!-- Loading State -->
        <div v-if="isLoading" class="my-auto flex flex-col items-center justify-center p-8 text-center">
          <Loader2 class="w-8 h-8 text-[#E9543B] animate-spin mb-3" />
          <p class="text-sm font-semibold text-white">Membuka Dokumen MSDS...</p>
          <p class="text-xs text-[#888888] mt-1">Mengurai data PDF dari memori luring</p>
        </div>

        <!-- Error State (Offline & Belum di-cache) -->
        <div v-else-if="errorMessage" class="my-auto max-w-md p-6 bg-[#111111] border border-red-900/50 rounded-lg text-center">
          <WifiOff class="w-10 h-10 text-[#E9543B] mx-auto mb-3" />
          <h4 class="text-sm font-bold text-white mb-2">Dokumen Belum Tersedia Luring</h4>
          <p class="text-xs text-[#AAAAAA] leading-relaxed mb-4">
            Dokumen keselamatan ini belum pernah dibuka di ponsel Anda saat ada sinyal, sehingga belum tersalin ke memori offline perangkat.
          </p>
          <div class="flex flex-col gap-2">
            <button
              @click="loadDocument"
              class="w-full py-2 bg-[#1A1A1A] hover:bg-[#222222] text-white border border-[#262626] rounded text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <RotateCw class="w-3.5 h-3.5" />
              <span>Coba Muat Ulang</span>
            </button>
            <button
              @click="openInNewTab"
              class="w-full py-2 bg-[#E9543B] hover:bg-[#D8432A] text-white rounded text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <ExternalLink class="w-3.5 h-3.5" />
              <span>Buka di Peramban Langsung</span>
            </button>
          </div>
        </div>

        <!-- Canvas PDF Render -->
        <div v-show="!isLoading && !errorMessage" class="relative shadow-2xl my-auto">
          <!-- Indikator Rendering Halaman -->
          <div 
            v-if="isRendering" 
            class="absolute inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-10"
          >
            <Loader2 class="w-6 h-6 text-white animate-spin" />
          </div>

          <!-- Kanvas HTML5 Tempat PDF.js Menggambar Dokumen -->
          <canvas 
            ref="canvasRef" 
            class="bg-white rounded border border-[#333333] max-w-full block"
          ></canvas>
        </div>
      </div>

      <!-- Quick Hint Bar -->
      <div class="bg-[#111111] px-4 py-2 border-t border-[#262626] text-[11px] text-[#888888] flex items-center justify-between flex-shrink-0">
        <span class="truncate">Gunakan tombol panah untuk berpindah halaman &amp; zoom untuk memperbesar teks.</span>
        <span class="font-mono text-[#E5E5E5] hidden sm:inline">PDF.js Engine</span>
      </div>
    </div>
  </div>
</template>
