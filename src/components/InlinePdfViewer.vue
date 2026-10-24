<script setup>
import { shallowRef, ref, computed, onMounted, onUnmounted, watch, nextTick, markRaw } from 'vue';
import * as pdfjsLib from 'pdfjs-dist';
import { 
  X, 
  Download, 
  ExternalLink, 
  Maximize2, 
  FileText, 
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
    default: ''
  },
  chemical: {
    type: Object,
    default: null
  },
  title: {
    type: String,
    default: ''
  },
  isOpen: {
    type: Boolean,
    default: false
  }
});

const emit = defineEmits(['close']);

const resolvedPdfUrl = computed(() => {
  return props.pdfUrl || props.chemical?.pdf_url || '';
});

const displayTitle = computed(() => {
  if (props.title) return props.title;
  if (props.chemical) {
    return `ADIS Q-SDS: ${props.chemical.name} (${props.chemical.code})`;
  }
  return 'Lembar Data Keselamatan Bahan';
});

// State UI Viewer
const containerRef = ref(null);
const isFullscreen = ref(false);
const isLoading = ref(true);
const isRendering = ref(false);
const errorMessage = ref(null);
const isCachedLocally = ref(false);
const isSavingCache = ref(false);

// State Dokumen PDF
// SANGAT PENTING: Gunakan shallowRef agar Vue 3 TIDAK membungkus PDFDocumentProxy ke dalam Proxy reaktif.
// Pembungkusan Proxy akan memicu error "Cannot read from private field" karena field #private pada PDF.js.
const pdfDoc = shallowRef(null);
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
  return normalizePdfUrl(resolvedPdfUrl.value);
});

// Periksa status cache lokal
const checkCacheStatus = async () => {
  const url = resolvedPdfUrl.value;
  if (url) {
    isCachedLocally.value = await isPdfCached(url);
  }
};

// Simpan manual ke cache offline
const saveToOfflineCache = async () => {
  const url = resolvedPdfUrl.value;
  if (!url) return;
  isSavingCache.value = true;
  try {
    const success = await cachePdf(url);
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
const getCanvasElement = async (pageNum, maxAttempts = 25) => {
  for (let i = 0; i < maxAttempts; i++) {
    const el = document.getElementById(`msds-canvas-page-${pageNum}`);
    if (el) return el;
    await new Promise(r => setTimeout(r, 40));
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
    await new Promise(r => setTimeout(r, 60));

    const containerEl = containerRef.value;
    const availableWidth = containerEl ? containerEl.clientWidth : (typeof window !== 'undefined' ? window.innerWidth : 600);
    // Batasi lebar maksimum agar tampilan pas di layar ponsel dan rapi di desktop
    const targetWidth = Math.max(260, Math.min(850, availableWidth - 32));

    for (let pageNum = 1; pageNum <= totalPages.value; pageNum++) {
      const canvas = await getCanvasElement(pageNum);
      if (!canvas) {
        console.warn(`Canvas untuk halaman ${pageNum} belum tersedia di DOM`);
        continue;
      }

      // Ambil halaman langsung dari dokumen mentah (bukan melalui Vue Proxy)
      const page = await pdfDoc.value.getPage(pageNum);
      const unscaledViewport = page.getViewport({ scale: 1.0 });

      // Skala fit agar lebar dokumen pas memenuhi layar kontainer
      const fitScale = (targetWidth / unscaledViewport.width) * userScale.value;
      const targetScale = Math.max(0.35, Math.min(fitScale, 3.5));

      // Skala tajam High-DPI / Layar Retina smartphone
      const outputScale = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;

      // Buat viewport dengan resolusi fisik penuh untuk ketajaman teks di layar HP
      const viewport = page.getViewport({ scale: targetScale * outputScale });

      // 1. Tentukan ukuran buffer grafis kanvas (resolusi fisik tajam)
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);

      // 2. Tentukan ukuran tampilan kanvas di layar (CSS pixels)
      canvas.style.width = Math.floor(viewport.width / outputScale) + 'px';
      canvas.style.height = Math.floor(viewport.height / outputScale) + 'px';

      const context = canvas.getContext('2d');
      context.clearRect(0, 0, canvas.width, canvas.height);

      const renderContext = {
        canvasContext: context,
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

// Muat dokumen PDF secara offline-first via PDF.js Canvas
const loadDocument = async () => {
  if (!props.isOpen) return;

  const url = resolvedPdfUrl.value;
  if (!url) {
    isLoading.value = false;
    errorMessage.value = 'Dokumen PDF lembar keselamatan belum diunggah untuk bahan kimia ini.';
    return;
  }

  cancelActiveRenders();
  isLoading.value = true;
  errorMessage.value = null;
  pdfDoc.value = null;
  totalPages.value = 0;

  try {
    await checkCacheStatus();

    // 1. Ambil data PDF (dari CacheStorage perangkat atau network)
    const { data, fromCache } = await getPdfData(url);
    isCachedLocally.value = fromCache || false;

    if (!data || data.byteLength < 100) {
      throw new Error('Data dokumen PDF kosong atau berkas rusak. Silakan periksa kembali berkas.');
    }

    // 2. Parse dokumen lewat PDF.js
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(data),
      cMapPacked: true,
    });

    // Pasang safety timeout 15 detik
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Waktu memuat dokumen melebihi batas. Silakan periksa koneksi atau coba muat ulang.')), 15000)
    );

    const doc = await Promise.race([loadingTask.promise, timeoutPromise]);
    
    // Bungkus dengan markRaw agar Vue tidak mem-proxy dokumen
    pdfDoc.value = markRaw(doc);
    totalPages.value = doc.numPages;

    // Set loading selesai terlebih dahulu agar elemen canvas di-mount ke DOM oleh Vue
    isLoading.value = false;
    await nextTick();

    // Render seluruh lembar halaman dokumen secara vertikal
    await renderAllPages();
  } catch (err) {
    console.error('Gagal membuka berkas PDF:', err);
    errorMessage.value = err.message || 'Gagal memproses dokumen PDF.';
    isLoading.value = false;
  }
};

// Fitur unduh berkas yang bekerja di peramban dan PWA Android/iOS
const downloadDocument = async () => {
  try {
    const { data } = await getPdfData(props.pdfUrl);
    const blob = new Blob([data], { type: 'application/pdf' });
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = `${props.title.replace(/[^a-zA-Z0-9_\-]/g, '_')}.pdf`;
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    }, 1500);
  } catch (err) {
    window.open(fullPdfUrl.value, '_blank');
  }
};

const adjustScrollForScaleChange = async (oldScale, newScale) => {
  const el = containerRef.value;
  if (!el || oldScale === newScale) {
    await renderAllPages();
    return;
  }
  
  // Ambil titik fokus tengah viewport saat ini
  const ratio = newScale / oldScale;
  const currentCenterX = el.scrollLeft + (el.clientWidth / 2);
  const currentCenterY = el.scrollTop + (el.clientHeight / 2);

  await renderAllPages();
  await nextTick();

  // Pertahankan fokus pandangan di posisi yang proporsional
  const newCenterX = currentCenterX * ratio;
  const newCenterY = currentCenterY * ratio;
  el.scrollLeft = Math.max(0, newCenterX - (el.clientWidth / 2));
  el.scrollTop = Math.max(0, newCenterY - (el.clientHeight / 2));
};

const zoomIn = () => {
  const oldScale = userScale.value;
  userScale.value = Math.min(userScale.value + 0.25, 2.5);
  adjustScrollForScaleChange(oldScale, userScale.value);
};

const zoomOut = () => {
  const oldScale = userScale.value;
  userScale.value = Math.max(userScale.value - 0.25, 0.6);
  adjustScrollForScaleChange(oldScale, userScale.value);
};

const resetZoom = () => {
  userScale.value = 1.0;
  renderAllPages().then(() => {
    if (containerRef.value) {
      containerRef.value.scrollLeft = 0;
    }
  });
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

// -----------------------------------------------------------------------------
// FITUR PANNING DENGAN MOUSE (DESKTOP CLICK & DRAG)
// -----------------------------------------------------------------------------
const isPanning = ref(false);
let isMouseDown = false;
let startX = 0;
let startY = 0;
let startScrollLeft = 0;
let startScrollTop = 0;

const onMouseDown = (e) => {
  if (e.button !== 0) return; // Hanya klik kiri
  if (e.target.closest('button, a, input, select')) return;
  const el = containerRef.value;
  if (!el) return;

  isMouseDown = true;
  startX = e.pageX;
  startY = e.pageY;
  startScrollLeft = el.scrollLeft;
  startScrollTop = el.scrollTop;
};

const onMouseMove = (e) => {
  if (!isMouseDown) return;
  const el = containerRef.value;
  if (!el) return;

  const dx = e.pageX - startX;
  const dy = e.pageY - startY;

  // Aktifkan status panning jika sudah digeser minimal 3px
  if (!isPanning.value && (Math.abs(dx) > 3 || Math.abs(dy) > 3)) {
    isPanning.value = true;
  }

  if (isPanning.value) {
    el.scrollLeft = startScrollLeft - dx;
    el.scrollTop = startScrollTop - dy;
  }
};

const onMouseUp = () => {
  isMouseDown = false;
  isPanning.value = false;
};

// -----------------------------------------------------------------------------
// FITUR PINCH-TO-ZOOM & GESTUR SENTUH (MOBILE SMARTPHONE / TRACKPAD)
// -----------------------------------------------------------------------------
const pagesWrapperRef = ref(null);
const isPinching = ref(false);
const pinchFactor = ref(1.0);
let initialTouchDistance = 0;
let initialScaleOnPinch = 1.0;
let lastTapTime = 0;
let wheelDebounceTimer = null;

const debounceRender = (oldScale) => {
  if (wheelDebounceTimer) clearTimeout(wheelDebounceTimer);
  wheelDebounceTimer = setTimeout(() => {
    adjustScrollForScaleChange(oldScale, userScale.value);
  }, 150);
};

const getDistance = (t1, t2) => {
  return Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
};

const onTouchStart = (e) => {
  if (e.touches.length === 2) {
    isPinching.value = true;
    initialTouchDistance = getDistance(e.touches[0], e.touches[1]);
    initialScaleOnPinch = userScale.value;
    pinchFactor.value = 1.0;
  } else if (e.touches.length === 1) {
    const now = Date.now();
    if (now - lastTapTime < 300) {
      // Double tap detected: Toggle antara pas layar (100%) dan zoom baca (175%)
      e.preventDefault();
      const oldScale = userScale.value;
      if (userScale.value > 1.25) {
        userScale.value = 1.0;
        adjustScrollForScaleChange(oldScale, 1.0);
      } else {
        userScale.value = 1.75;
        adjustScrollForScaleChange(oldScale, 1.75);
      }
      lastTapTime = 0;
    } else {
      lastTapTime = now;
    }
  }
};

const onTouchMove = (e) => {
  if (isPinching.value && e.touches.length === 2) {
    e.preventDefault(); // Mencegah browser zoom seluruh viewport sistem
    const currentDist = getDistance(e.touches[0], e.touches[1]);
    if (initialTouchDistance > 0) {
      const ratio = currentDist / initialTouchDistance;
      const simulatedScale = initialScaleOnPinch * ratio;
      if (simulatedScale >= 0.5 && simulatedScale <= 3.5) {
        pinchFactor.value = ratio;
      }
    }
  }
};

const onTouchEnd = (e) => {
  if (isPinching.value) {
    if (e.touches.length < 2) {
      isPinching.value = false;
      const oldScale = userScale.value;
      const finalScale = Math.max(0.6, Math.min(initialScaleOnPinch * pinchFactor.value, 3.0));
      userScale.value = Math.round(finalScale * 20) / 20;
      pinchFactor.value = 1.0;
      adjustScrollForScaleChange(oldScale, userScale.value);
    }
  }
};

// Dukungan Trackpad Pinch (Ctrl + Wheel) di Laptop / Desktop
const onWheel = (e) => {
  if (e.ctrlKey) {
    e.preventDefault();
    const oldScale = userScale.value;
    const zoomDelta = -e.deltaY * 0.005;
    const newScale = Math.max(0.6, Math.min(userScale.value + zoomDelta, 3.0));
    userScale.value = Math.round(newScale * 20) / 20;
    debounceRender(oldScale);
  }
};

const attachTouchListeners = () => {
  const el = containerRef.value;
  if (!el) return;
  el.addEventListener('touchstart', onTouchStart, { passive: false });
  el.addEventListener('touchmove', onTouchMove, { passive: false });
  el.addEventListener('touchend', onTouchEnd);
  el.addEventListener('touchcancel', onTouchEnd);
  el.addEventListener('wheel', onWheel, { passive: false });
};

const removeTouchListeners = () => {
  const el = containerRef.value;
  if (!el) return;
  el.removeEventListener('touchstart', onTouchStart);
  el.removeEventListener('touchmove', onTouchMove);
  el.removeEventListener('touchend', onTouchEnd);
  el.removeEventListener('touchcancel', onTouchEnd);
  el.removeEventListener('wheel', onWheel);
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
  window.addEventListener('mouseup', onMouseUp);
});

onUnmounted(() => {
  window.removeEventListener('resize', handleResize);
  window.removeEventListener('mouseup', onMouseUp);
  clearTimeout(resizeTimer);
  clearTimeout(wheelDebounceTimer);
  removeTouchListeners();
  cancelActiveRenders();
});

watch(() => props.isOpen, (newVal) => {
  if (newVal) {
    loadDocument();
    nextTick(() => {
      attachTouchListeners();
    });
  } else {
    removeTouchListeners();
    cancelActiveRenders();
    pdfDoc.value = null;
    totalPages.value = 0;
  }
}, { immediate: true });

watch(resolvedPdfUrl, () => {
  if (props.isOpen) {
    loadDocument();
  }
});
</script>

<template>
  <Teleport to="body">
    <div 
      v-if="isOpen" 
      class="fixed inset-0 z-[70] overflow-hidden bg-black/60 flex items-center justify-center p-2 sm:p-4 no-print"
      @click.self="emit('close')"
    >
      <div 
        class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-md w-full flex flex-col overflow-hidden text-[#1F2328] shadow-lg"
        :class="isFullscreen ? 'h-full max-h-screen rounded-none' : 'max-w-5xl h-[92vh]'"
      >
        <!-- Viewer Header Toolbar (Flat GitHub Light) -->
        <div class="bg-[#FFFFFF] px-4 py-3 border-b border-[#D0D7DE] flex items-center justify-between flex-shrink-0">
        <div class="flex items-center gap-2.5 overflow-hidden">
          <FileText class="w-4 h-4 text-[#656D76] flex-shrink-0" />
          <div class="truncate">
            <h3 class="text-sm font-bold text-[#1F2328] truncate max-w-xs sm:max-w-md md:max-w-lg">
              {{ displayTitle }}
            </h3>
            <div class="flex items-center gap-2 text-[11px] font-mono mt-0.5">
              <span v-if="isCachedLocally" class="inline-flex items-center gap-1 text-emerald-700">
                <CheckCircle2 class="w-3 h-3 text-emerald-600" />
                <span>Tersimpan di HP (Akses Offline Aktif)</span>
              </span>
              <span v-else class="text-[#656D76]">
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
            class="px-2.5 py-1 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] border border-[#D0D7DE] text-xs font-medium transition-colors inline-flex items-center gap-1"
            title="Simpan dokumen ini ke memori ponsel untuk akses tanpa sinyal"
          >
            <HardDriveDownload class="w-3.5 h-3.5 text-[#24338A]" />
            <span class="hidden sm:inline">{{ isSavingCache ? 'Menyimpan...' : 'Simpan Offline' }}</span>
          </button>

          <!-- Toggle Fullscreen -->
          <button 
            @click="toggleFullscreen"
            class="p-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#656D76] hover:text-[#1F2328] border border-[#D0D7DE] transition-colors hidden sm:inline-flex"
            :title="isFullscreen ? 'Kecilkan Tampilan' : 'Layar Penuh'"
          >
            <Maximize2 class="w-3.5 h-3.5" />
          </button>

          <!-- Download Asli / Buka di Aplikasi Luar -->
          <button 
            @click="downloadDocument"
            class="p-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#656D76] hover:text-[#1F2328] border border-[#D0D7DE] transition-colors inline-flex items-center gap-1"
            title="Unduh Berkas PDF atau Buka di Aplikasi PDF HP"
          >
            <Download class="w-3.5 h-3.5" />
          </button>

          <!-- Close -->
          <button 
            @click="emit('close')"
            class="p-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#656D76] hover:text-[#1F2328] border border-[#D0D7DE] transition-colors ml-1"
            title="Tutup"
          >
            <X class="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <!-- Navigation & Zoom Bar (Mode Scroll Bebas) -->
      <div 
        v-if="pdfDoc && !errorMessage" 
        class="bg-[#F6F8FA] border-b border-[#D0D7DE] px-3 py-1.5 flex items-center justify-between text-xs flex-shrink-0"
      >
        <!-- Info Halaman / Status Scroll -->
        <div class="flex items-center gap-1.5 text-xs text-[#1F2328]">
          <ScrollText class="w-3.5 h-3.5 text-[#24338A]" />
          <span class="font-mono text-xs text-[#1F2328]">
            <strong class="text-[#1F2328]">{{ totalPages }}</strong> Lembar Halaman
          </span>
          <span class="text-[#656D76] text-[11px] hidden sm:inline ml-1 font-mono">
            (Gulir bebas ke bawah)
          </span>
        </div>

        <!-- Kontrol Zoom -->
        <div class="flex items-center gap-1.5">
          <button
            @click="zoomOut"
            class="p-1 rounded bg-[#FFFFFF] hover:bg-[#EAEFF2] border border-[#D0D7DE] text-[#656D76] hover:text-[#1F2328] transition-colors"
            title="Kecilkan (Zoom Out)"
          >
            <ZoomOut class="w-3.5 h-3.5" />
          </button>

          <button
            @click="resetZoom"
            class="px-2 py-0.5 rounded bg-[#FFFFFF] hover:bg-[#EAEFF2] border border-[#D0D7DE] text-[10px] font-mono text-[#1F2328] hover:bg-[#EAEFF2] transition-colors"
            title="Reset Zoom Pas Layar"
          >
            {{ Math.round(userScale * 100) }}%
          </button>

          <button
            @click="zoomIn"
            class="p-1 rounded bg-[#FFFFFF] hover:bg-[#EAEFF2] border border-[#D0D7DE] text-[#656D76] hover:text-[#1F2328] transition-colors"
            title="Perbesar (Zoom In)"
          >
            <ZoomIn class="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <!-- PDF Canvas Display Body (Vertical Continuous Scroll) -->
      <div 
        ref="containerRef"
        class="flex-1 w-full bg-[#EAEFF2] relative overflow-y-auto overflow-x-auto p-3 sm:p-6 select-none"
        :class="isPanning ? 'cursor-grabbing' : (userScale > 1.05 ? 'cursor-grab' : '')"
        style="touch-action: pan-x pan-y;"
        @mousedown="onMouseDown"
        @mousemove="onMouseMove"
      >
        <!-- Loading State -->
        <div v-if="isLoading" class="min-h-full flex flex-col items-center justify-center p-8 text-center">
          <Loader2 class="w-8 h-8 text-[#24338A] animate-spin mb-3" />
          <p class="text-sm font-semibold text-[#1F2328]">Membuka Dokumen ADIS Q-SDS...</p>
          <p class="text-xs text-[#656D76] mt-1">Mengurai lembar keselamatan bahan</p>
        </div>

        <!-- Error State (Offline & Belum di-cache) -->
        <div v-else-if="errorMessage" class="min-h-full flex flex-col items-center justify-center p-6 text-center">
          <div class="max-w-md p-6 bg-[#FFFFFF] border border-red-200 rounded-lg text-center shadow-sm">
            <WifiOff class="w-10 h-10 text-red-600 mx-auto mb-3" />
            <h4 class="text-sm font-bold text-[#1F2328] mb-2">Dokumen Belum Tersedia Offline</h4>
            <p class="text-xs text-[#656D76] leading-relaxed mb-4">
              {{ errorMessage }}
            </p>
            <div class="flex flex-col gap-2">
              <button
                @click="loadDocument"
                class="w-full py-2 bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] border border-[#D0D7DE] rounded text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <RotateCw class="w-3.5 h-3.5" />
                <span>Coba Muat Ulang</span>
              </button>
              <button
                @click="downloadDocument"
                class="w-full py-2 bg-[#24338A] hover:bg-[#1B2773] text-white rounded text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <ExternalLink class="w-3.5 h-3.5" />
                <span>Unduh / Buka Langsung</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Continuous Vertical Page Feed (HTML5 Canvas Pages) -->
        <div 
          v-show="!isLoading && !errorMessage" 
          ref="pagesWrapperRef"
          class="min-w-full w-max mx-auto flex flex-col items-center gap-6 py-2 transition-transform duration-75 origin-top"
          :style="isPinching ? { transform: `scale(${pinchFactor})`, transformOrigin: 'top center' } : {}"
        >
          <!-- Indikator Rendering Ringkas di Sudut -->
          <div 
            v-if="isRendering" 
            class="fixed top-20 right-6 bg-[#FFFFFF] border border-[#D0D7DE] text-[#1F2328] text-xs px-3 py-1.5 rounded-full shadow-md flex items-center gap-2 z-20"
          >
            <Loader2 class="w-3.5 h-3.5 text-[#24338A] animate-spin" />
            <span class="text-[11px] font-mono">Memuat tampilan...</span>
          </div>

          <!-- Loop Seluruh Halaman Dokumen Secara Vertikal -->
          <div 
            v-for="pageNum in totalPages" 
            :key="pageNum" 
            class="flex flex-col items-center w-max min-w-full"
          >
            <!-- Badge Halaman di Atas Tiap Lembar -->
            <div class="text-[10px] font-mono text-[#656D76] mb-1.5 self-center bg-[#FFFFFF] px-2.5 py-0.5 rounded border border-[#D0D7DE]">
              Halaman {{ pageNum }} dari {{ totalPages }}
            </div>

            <!-- Kanvas Lembar PDF -->
            <div class="relative shadow-md rounded border border-[#D0D7DE] bg-white overflow-hidden flex items-center justify-center">
              <canvas 
                :id="'msds-canvas-page-' + pageNum"
                class="block"
              ></canvas>
            </div>
          </div>
        </div>
      </div>

      <!-- Quick Hint Bar -->
      <div class="bg-[#FFFFFF] px-4 py-2 border-t border-[#D0D7DE] text-[11px] text-[#656D76] flex items-center justify-between flex-shrink-0">
        <span class="truncate">Klik & seret mouse atau geser layar untuk navigasi. Cubit (pinch) layar untuk zoom in/out.</span>
        <span class="font-mono text-[#656D76] hidden sm:inline">PDF.js Engine</span>
      </div>
    </div>
  </div>
</Teleport>
</template>
