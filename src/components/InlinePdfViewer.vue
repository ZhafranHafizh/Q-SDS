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
  ZoomIn,
  ZoomOut,
  RotateCw,
  HardDriveDownload,
  WifiOff,
  AlertCircle,
  Loader2,
  CheckCircle2,
  ScrollText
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
const containerRef = ref(null);
const isFullscreen = ref(false);
const isLoading = ref(true);
const isRendering = ref(false);
const errorMessage = ref(null);
const isCachedLocally = ref(false);
const isSavingCache = ref(false);

const pdfDoc = ref(null);
const totalPages = ref(0);
const userScale = ref(1.0);

// Tracker task render aktif untuk pembatalan jika ada re-render/zoom
let activeRenderTasks = [];
const cancelActiveRenders = () => {
  activeRenderTasks.forEach(task => {
    try {
      task.cancel();
    } catch (e) {}
  });
  activeRenderTasks = [];
};

const fullPdfUrl = computed(() => {
  return normalizePdfUrl(props.pdfUrl);
});

// Periksa status cache lokal
const checkCacheStatus = async () => {
  if (props.pdfUrl) {
    isCachedLocally.value = await isPdfCached(props.pdfUrl);
  }
};

// Simpan manual ke cache offline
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

// Ambil elemen canvas dari DOM dengan retry untuk menjamin sudah ter-mount oleh Vue
const getCanvasElement = async (pageNum, maxAttempts = 15) => {
  for (let i = 0; i < maxAttempts; i++) {
    const el = document.getElementById(`msds-canvas-page-${pageNum}`);
    if (el) return el;
    await new Promise(r => setTimeout(r, 30));
  }
  return null;
};

// Render seluruh halaman PDF secara vertikal berkelanjutan (Continuous Scroll)
const renderAllPages = async () => {
  if (!pdfDoc.value) return;
  cancelActiveRenders();
  isRendering.value = true;

  try {
    await nextTick();
    // Beri jeda 60ms agar browser selesai menghitung dimensi kontainer CSS
    await new Promise(r => setTimeout(r, 60));

    const containerEl = containerRef.value;
    const availableWidth = containerEl ? containerEl.clientWidth : (typeof window !== 'undefined' ? window.innerWidth : 600);
    // Batasi lebar maksimum agar tampilan rapi di desktop dan pas di layar ponsel
    const containerWidth = Math.max(280, Math.min(850, availableWidth - 48));

    for (let pageNum = 1; pageNum <= totalPages.value; pageNum++) {
      const canvas = await getCanvasElement(pageNum);
      if (!canvas) {
        console.warn(`Canvas untuk halaman ${pageNum} belum tersedia di DOM`);
        continue;
      }

      const page = await pdfDoc.value.getPage(pageNum);
      const unscaledViewport = page.getViewport({ scale: 1.0 });

      // Skala fit agar lebar dokumen pas memenuhi layar kontainer
      const fitScale = (containerWidth / unscaledViewport.width) * userScale.value;
      const targetScale = Math.max(0.4, Math.min(fitScale, 3.5));
      const viewport = page.getViewport({ scale: targetScale });

      // Skala tajam High-DPI / Layar Retina smartphone
      const outputScale = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;

      // 1. Tentukan ukuran buffer grafis kanvas (resolusi fisik)
      canvas.width = Math.floor(viewport.width * outputScale);
      canvas.height = Math.floor(viewport.height * outputScale);

      // 2. Tentukan ukuran tampilan kanvas di layar (CSS pixels)
      canvas.style.width = Math.floor(viewport.width) + 'px';
      canvas.style.height = Math.floor(viewport.height) + 'px';

      const context = canvas.getContext('2d', { alpha: false });
      context.fillStyle = '#FFFFFF';
      context.fillRect(0, 0, canvas.width, canvas.height);

      const transform = outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : null;

      const renderContext = {
        canvasContext: context,
        transform: transform,
        viewport: viewport
      };

      const task = page.render(renderContext);
      activeRenderTasks.push(task);
      await task.promise;
    }
  } catch (err) {
    if (err?.name !== 'RenderingCancelledException') {
      console.error('Error saat menggambar halaman PDF:', err);
    }
  } finally {
    isRendering.value = false;
  }
};

// Muat dokumen PDF secara offline-first via PDF.js
const loadDocument = async () => {
  if (!props.isOpen || !props.pdfUrl) return;

  cancelActiveRenders();
  isLoading.value = true;
  errorMessage.value = null;
  pdfDoc.value = null;
  totalPages.value = 0;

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

    // Pasang safety timeout 15 detik agar tidak pernah stuck di loading
    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => reject(new Error('Waktu memuat dokumen melebihi batas (Timeout). Silakan periksa koneksi atau coba muat ulang.')), 15000)
    );

    const doc = await Promise.race([loadingTask.promise, timeoutPromise]);
    pdfDoc.value = doc;
    totalPages.value = doc.numPages;

    // Set loading selesai terlebih dahulu agar elemen canvas di-mount ke DOM oleh Vue
    isLoading.value = false;
    await nextTick();

    // Render seluruh lembar halaman dokumen
    await renderAllPages();
  } catch (err) {
    console.error('Gagal membuka berkas PDF:', err);
    errorMessage.value = err.message || 'Gagal memproses dokumen PDF.';
    isLoading.value = false;
  }
};

const zoomIn = () => {
  userScale.value = Math.min(userScale.value + 0.2, 2.5);
  renderAllPages();
};

const zoomOut = () => {
  userScale.value = Math.max(userScale.value - 0.2, 0.6);
  renderAllPages();
};

const resetZoom = () => {
  userScale.value = 1.0;
  renderAllPages();
};

const toggleFullscreen = () => {
  isFullscreen.value = !isFullscreen.value;
  nextTick(() => {
    renderAllPages();
  });
};

const openInNewTab = () => {
  window.open(fullPdfUrl.value, '_blank', 'noopener,noreferrer');
};

let resizeTimer = null;
const handleResize = () => {
  if (!props.isOpen || !pdfDoc.value) return;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    renderAllPages();
  }, 200);
};

onMounted(() => {
  window.addEventListener('resize', handleResize);
});

onUnmounted(() => {
  window.removeEventListener('resize', handleResize);
  clearTimeout(resizeTimer);
  cancelActiveRenders();
});

watch(() => props.isOpen, (newVal) => {
  if (newVal) {
    loadDocument();
  } else {
    cancelActiveRenders();
    pdfDoc.value = null;
    totalPages.value = 0;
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
                <span>Tersimpan di HP (Akses Offline Aktif)</span>
              </span>
              <span v-else class="text-[#888888]">
                Mode Penampil PDF Offline
              </span>
            </div>
          </div>
        </div>

        <!-- Action Buttons -->
        <div class="flex items-center gap-1.5">
          <!-- Tombol Simpan Offline jika belum di-cache -->
          <button
            v-if="!isCachedLocally && !errorMessage"
            @click="saveToOfflineCache"
            :disabled="isSavingCache"
            class="px-2.5 py-1 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] hover:text-white border border-[#262626] text-xs font-medium transition-colors inline-flex items-center gap-1"
            title="Simpan dokumen ini ke memori ponsel untuk akses tanpa sinyal"
          >
            <HardDriveDownload class="w-3.5 h-3.5 text-[#E9543B]" />
            <span class="hidden sm:inline">{{ isSavingCache ? 'Menyimpan...' : 'Simpan Offline' }}</span>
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

      <!-- Navigation & Zoom Bar (Mode Scroll Bebas) -->
      <div 
        v-if="pdfDoc && !errorMessage" 
        class="bg-[#000000] border-b border-[#262626] px-3 py-1.5 flex items-center justify-between text-xs flex-shrink-0"
      >
        <!-- Info Halaman / Status Scroll -->
        <div class="flex items-center gap-1.5 text-xs text-[#E5E5E5]">
          <ScrollText class="w-3.5 h-3.5 text-[#E9543B]" />
          <span class="font-mono text-xs text-[#E5E5E5]">
            <strong class="text-white">{{ totalPages }}</strong> Lembar Halaman
          </span>
          <span class="text-[#888888] text-[11px] hidden sm:inline ml-1 font-mono">
            (Gulir bebas ke bawah)
          </span>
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

      <!-- PDF Canvas Display Body (Vertical Continuous Scroll) -->
      <div 
        ref="containerRef"
        class="flex-1 w-full bg-[#0a0a0a] relative overflow-y-auto overflow-x-auto p-3 sm:p-6 flex flex-col items-center select-none"
      >
        <!-- Loading State -->
        <div v-if="isLoading" class="my-auto flex flex-col items-center justify-center p-8 text-center">
          <Loader2 class="w-8 h-8 text-[#E9543B] animate-spin mb-3" />
          <p class="text-sm font-semibold text-white">Membuka Dokumen MSDS...</p>
          <p class="text-xs text-[#888888] mt-1">Mengurai data PDF dari memori offline</p>
        </div>

        <!-- Error State (Offline & Belum di-cache) -->
        <div v-else-if="errorMessage" class="my-auto max-w-md p-6 bg-[#111111] border border-red-900/50 rounded-lg text-center">
          <WifiOff class="w-10 h-10 text-[#E9543B] mx-auto mb-3" />
          <h4 class="text-sm font-bold text-white mb-2">Dokumen Belum Tersedia Offline</h4>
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

        <!-- Continuous Vertical Page Feed -->
        <div v-show="!isLoading && !errorMessage" class="w-full flex flex-col items-center gap-6 py-2">
          <!-- Indikator Rendering Ringkas di Sudut -->
          <div 
            v-if="isRendering" 
            class="fixed top-20 right-6 bg-[#111111] border border-[#262626] text-white text-xs px-3 py-1.5 rounded-full shadow-lg flex items-center gap-2 z-20"
          >
            <Loader2 class="w-3.5 h-3.5 text-[#E9543B] animate-spin" />
            <span class="text-[11px] font-mono">Memuat tampilan...</span>
          </div>

          <!-- Loop Seluruh Halaman Dokumen Secara Vertikal -->
          <div 
            v-for="pageNum in totalPages" 
            :key="pageNum" 
            class="flex flex-col items-center w-full"
          >
            <!-- Badge Halaman di Atas Tiap Lembar -->
            <div class="text-[10px] font-mono text-[#888888] mb-1.5 self-center bg-[#111111] px-2.5 py-0.5 rounded border border-[#262626]">
              Halaman {{ pageNum }} dari {{ totalPages }}
            </div>

            <!-- Kanvas Lembar PDF -->
            <div class="relative shadow-2xl rounded border border-[#333333] bg-white overflow-hidden flex items-center justify-center">
              <canvas 
                :id="'msds-canvas-page-' + pageNum"
                class="block"
              ></canvas>
            </div>
          </div>
        </div>
      </div>

      <!-- Quick Hint Bar -->
      <div class="bg-[#111111] px-4 py-2 border-t border-[#262626] text-[11px] text-[#888888] flex items-center justify-between flex-shrink-0">
        <span class="truncate">Gulir (scroll) ke bawah untuk membaca seluruh lembar dokumen. Gunakan kontrol zoom untuk memperbesar teks.</span>
        <span class="font-mono text-[#E5E5E5] hidden sm:inline">PDF.js Engine</span>
      </div>
    </div>
  </div>
</template>
