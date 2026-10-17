<script setup>
import { ref, shallowRef, markRaw, computed, onMounted, onUnmounted, watch, nextTick } from 'vue';
import * as pdfjsLib from 'pdfjs-dist';
import QrcodeVue from 'qrcode.vue';
import { 
  Upload, 
  FileText, 
  Image as ImageIcon, 
  Printer, 
  Download, 
  Bookmark, 
  Trash2, 
  ChevronLeft, 
  ChevronRight, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  Move,
  Maximize2,
  X
} from 'lucide-vue-next';
import { getAllTemplates, saveTemplate, deleteTemplate } from '../lib/qr-template-store';

// Set worker PDF.js lokal
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

const props = defineProps({
  line: {
    type: Object,
    required: true
  },
  targetUrl: {
    type: String,
    required: true
  }
});

const emit = defineEmits(['close']);

// State Dokumen Latar
const currentFile = ref(null); // File object atau saved data
const fileType = ref(null); // 'pdf' | 'image'
const fileName = ref('');
const imageElement = ref(null);
// PENTING: shallowRef + markRaw agar objek PDF.js tidak dibungkus Proxy reaktif Vue.
// PDF.js memakai private class fields (#field) yang gagal diakses melalui Proxy,
// sehingga getPage()/render() akan error dan kanvas tetap kosong.
const pdfDocument = shallowRef(null);
const currentPage = ref(1);
const totalPages = ref(1);
const isLoading = ref(false);
const errorMessage = ref(null);
const successMessage = ref(null);

// State Canvas Interaktif
const canvasRef = ref(null);
const docContainerRef = ref(null);
const canvasNaturalWidth = ref(800);
const canvasNaturalHeight = ref(1130);

// Menjaga aspek rasio dokumen latar belakang agar kanvas preview tidak terdistorsi (squashed / stretched)
const documentAspectRatio = computed(() => {
  if (canvasNaturalWidth.value && canvasNaturalHeight.value) {
    return `${canvasNaturalWidth.value} / ${canvasNaturalHeight.value}`;
  }
  return 'auto';
});

// State Stempel QR (Persentase terhadap dimensi dokumen)
// Default: kanan atas (X: 75%, Y: 18%, Size: 22%)
const stampPosition = ref({
  x: 75,
  y: 18,
  size: 22
});
const isDragging = ref(false);
const dragOffset = ref({ x: 0, y: 0 });

// State Template Preset
const savedTemplates = ref([]);
const selectedTemplateId = ref('');
const isSavingTemplate = ref(false);
const newTemplateName = ref('');
const showSaveModal = ref(false);

// State Cetak & Unduh
const isGenerating = ref(false);
const customPrintDataUrl = ref(null);

// Ukuran fisik estimasi dalam mm (berdasarkan lebar standar A4 210mm)
const stampSizeMm = computed(() => {
  return Math.round((210 * stampPosition.value.size) / 100);
});

// Konfigurasi logo watermark ADF di tengah QR code
const qrImageSettings = computed(() => ({
  src: '/ADFlogo.png',
  width: Math.round(pixelStampSize.value * 0.32),
  height: Math.round((pixelStampSize.value * 0.32) / 1.718),
  excavate: true,
  borderRadius: 2
}));

// Ukuran pixel rendering preview QR di layar
const pixelStampSize = computed(() => {
  if (!docContainerRef.value) return 90;
  const containerWidth = docContainerRef.value.clientWidth || 320;
  return Math.max(50, Math.round((containerWidth * stampPosition.value.size) / 100));
});

// Muat daftar template dari IndexedDB
const loadSavedTemplates = async () => {
  try {
    savedTemplates.value = await getAllTemplates();
  } catch (err) {
    console.error('Gagal memuat template:', err);
  }
};

// Handle Input Berkas Pengguna (PDF atau Gambar)
const handleFileSelect = async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;

  selectedTemplateId.value = '';
  errorMessage.value = null;
  successMessage.value = null;
  currentFile.value = file;
  fileName.value = file.name;

  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    fileType.value = 'pdf';
    await loadPdfFile(file);
  } else if (file.type.startsWith('image/')) {
    fileType.value = 'image';
    await loadImageFile(file);
  } else {
    errorMessage.value = 'Format berkas tidak didukung. Silakan unggah berkas PDF atau Gambar (PNG/JPG).';
  }
};

// Membaca Berkas Gambar
const loadImageFile = (fileOrBlob) => {
  return new Promise((resolve, reject) => {
    isLoading.value = true;
    errorMessage.value = null;

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        imageElement.value = img;
        pdfDocument.value = null;
        totalPages.value = 1;
        currentPage.value = 1;
        canvasNaturalWidth.value = img.naturalWidth || 800;
        canvasNaturalHeight.value = img.naturalHeight || 1130;
        isLoading.value = false;
        renderImageToCanvas();
        resolve();
      };
      img.onerror = () => {
        isLoading.value = false;
        errorMessage.value = 'Gagal memproses gambar latar belakang.';
        reject(new Error('Gagal memproses gambar'));
      };
      img.src = e.target.result;
    };
    reader.onerror = () => {
      isLoading.value = false;
      errorMessage.value = 'Gagal membaca berkas gambar.';
      reject(new Error('Gagal membaca berkas'));
    };

    if (fileOrBlob instanceof Blob || fileOrBlob instanceof File) {
      reader.readAsDataURL(fileOrBlob);
    } else if (typeof fileOrBlob === 'string') {
      // Data URL
      const img = new Image();
      img.onload = () => {
        imageElement.value = img;
        pdfDocument.value = null;
        totalPages.value = 1;
        currentPage.value = 1;
        canvasNaturalWidth.value = img.naturalWidth || 800;
        canvasNaturalHeight.value = img.naturalHeight || 1130;
        isLoading.value = false;
        renderImageToCanvas();
        resolve();
      };
      img.src = fileOrBlob;
    }
  });
};

// Render Gambar ke Elemen Canvas
const renderImageToCanvas = () => {
  if (!canvasRef.value || !imageElement.value) return;
  const canvas = canvasRef.value;
  const ctx = canvas.getContext('2d');
  
  canvas.width = imageElement.value.naturalWidth;
  canvas.height = imageElement.value.naturalHeight;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(imageElement.value, 0, 0);
};

// Membaca Berkas PDF
const loadPdfFile = async (fileOrBuffer) => {
  isLoading.value = true;
  errorMessage.value = null;

  try {
    let arrayBuffer;
    if (fileOrBuffer instanceof File || fileOrBuffer instanceof Blob) {
      arrayBuffer = await fileOrBuffer.arrayBuffer();
    } else {
      arrayBuffer = fileOrBuffer;
    }

    // Salin byte (.slice()) karena PDF.js mentransfer buffer ke worker dan membuatnya
    // "detached" — tanpa salinan, data template tersimpan tidak bisa dipakai ulang.
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(arrayBuffer).slice(),
      cMapPacked: true
    });

    const doc = await loadingTask.promise;
    pdfDocument.value = markRaw(doc);
    imageElement.value = null;
    totalPages.value = doc.numPages;
    currentPage.value = 1;

    await renderPdfPage(1);
  } catch (err) {
    console.error('Gagal memuat PDF:', err);
    errorMessage.value = 'Gagal memproses dokumen PDF. Pastikan berkas tidak rusak atau terenkripsi.';
  } finally {
    isLoading.value = false;
  }
};

// Render Halaman PDF ke Canvas
const renderPdfPage = async (pageNumber) => {
  if (!pdfDocument.value || !canvasRef.value) return;

  try {
    const page = await pdfDocument.value.getPage(pageNumber);
    // Render pada skala 1.5x agar tajam di layar
    const viewport = page.getViewport({ scale: 1.5 });
    const canvas = canvasRef.value;
    const ctx = canvas.getContext('2d');

    canvas.width = viewport.width;
    canvas.height = viewport.height;
    canvasNaturalWidth.value = viewport.width;
    canvasNaturalHeight.value = viewport.height;

    await page.render({
      canvasContext: ctx,
      viewport: viewport
    }).promise;
  } catch (err) {
    console.error('Gagal render halaman PDF:', err);
    errorMessage.value = 'Gagal menampilkan halaman PDF. Coba unggah ulang berkas atau gunakan format gambar (PNG/JPG).';
  }
};

// Navigasi Halaman PDF
const prevPage = async () => {
  if (currentPage.value > 1) {
    currentPage.value--;
    await renderPdfPage(currentPage.value);
  }
};

const nextPage = async () => {
  if (currentPage.value < totalPages.value) {
    currentPage.value++;
    await renderPdfPage(currentPage.value);
  }
};

// -----------------------------------------------------------------------------
// SISTEM INTERAKTIF DRAG & DROP STEMPEL QR (MOUSE & TOUCH)
// -----------------------------------------------------------------------------
const startDrag = (event) => {
  event.preventDefault();
  isDragging.value = true;
  if (docContainerRef.value) {
    const container = docContainerRef.value;
    const rect = container.getBoundingClientRect();
    const clientWidth = container.clientWidth || rect.width;
    const clientHeight = container.clientHeight || rect.height;
    const mouseXPercent = ((event.clientX - rect.left) / clientWidth) * 100;
    const mouseYPercent = ((event.clientY - rect.top) / clientHeight) * 100;
    dragOffset.value = {
      x: mouseXPercent - stampPosition.value.x,
      y: mouseYPercent - stampPosition.value.y
    };
  }
  window.addEventListener('mousemove', onDragMove);
  window.addEventListener('mouseup', stopDrag);
};

const startDragTouch = (event) => {
  isDragging.value = true;
  if (docContainerRef.value && event.touches?.[0]) {
    const container = docContainerRef.value;
    const rect = container.getBoundingClientRect();
    const clientWidth = container.clientWidth || rect.width;
    const clientHeight = container.clientHeight || rect.height;
    const touchXPercent = ((event.touches[0].clientX - rect.left) / clientWidth) * 100;
    const touchYPercent = ((event.touches[0].clientY - rect.top) / clientHeight) * 100;
    dragOffset.value = {
      x: touchXPercent - stampPosition.value.x,
      y: touchYPercent - stampPosition.value.y
    };
  }
  window.addEventListener('touchmove', onDragTouchMove, { passive: false });
  window.addEventListener('touchend', stopDragTouch);
};

const updateStampCoordinates = (clientX, clientY) => {
  if (!docContainerRef.value) return;
  const container = docContainerRef.value;
  const rect = container.getBoundingClientRect();
  const clientWidth = container.clientWidth || rect.width;
  const clientHeight = container.clientHeight || rect.height;
  
  // Konversi posisi mouse ke persentase container (0 - 100%) dikurangi offset klik awal
  let x = (((clientX - rect.left) / clientWidth) * 100) - dragOffset.value.x;
  let y = (((clientY - rect.top) / clientHeight) * 100) - dragOffset.value.y;

  // Batasi agar stempel tidak keluar dari dokumen
  const halfSizeX = stampPosition.value.size / 2;
  const halfSizeY = (stampPosition.value.size * (clientWidth / clientHeight)) / 2;

  x = Math.max(halfSizeX, Math.min(100 - halfSizeX, x));
  y = Math.max(halfSizeY, Math.min(100 - halfSizeY, y));

  stampPosition.value.x = Math.round(x * 10) / 10;
  stampPosition.value.y = Math.round(y * 10) / 10;
};

const onDragMove = (e) => {
  if (!isDragging.value) return;
  updateStampCoordinates(e.clientX, e.clientY);
};

const onDragTouchMove = (e) => {
  if (!isDragging.value || !e.touches?.[0]) return;
  e.preventDefault();
  updateStampCoordinates(e.touches[0].clientX, e.touches[0].clientY);
};

const stopDrag = () => {
  isDragging.value = false;
  window.removeEventListener('mousemove', onDragMove);
  window.removeEventListener('mouseup', stopDrag);
};

const stopDragTouch = () => {
  isDragging.value = false;
  window.removeEventListener('touchmove', onDragTouchMove);
  window.removeEventListener('touchend', stopDragTouch);
};

// -----------------------------------------------------------------------------
// PENERAPAN TEMPLATE PRESETS
// -----------------------------------------------------------------------------
const applyTemplate = async () => {
  if (!selectedTemplateId.value) return;

  const tpl = savedTemplates.value.find(t => t.id === selectedTemplateId.value);
  if (!tpl) return;

  errorMessage.value = null;
  successMessage.value = `Template "${tpl.name}" berhasil diterapkan.`;
  fileName.value = tpl.fileName || tpl.name;
  fileType.value = tpl.fileType;

  // Pulihkan koordinat stempel
  if (tpl.stampConfig) {
    stampPosition.value.x = tpl.stampConfig.xPercent;
    stampPosition.value.y = tpl.stampConfig.yPercent;
    stampPosition.value.size = tpl.stampConfig.sizePercent;
  }

  // Pulihkan objek berkas aktif agar area kanvas, tombol Cetak/Unduh,
  // dan Simpan Template kembali aktif (sebelumnya currentFile tetap null).
  try {
    const fallbackName = tpl.fileName || `${tpl.name}.${tpl.fileType === 'pdf' ? 'pdf' : 'png'}`;
    if (tpl.fileType === 'pdf') {
      currentFile.value = new File([tpl.fileData], fallbackName, { type: 'application/pdf' });
    } else {
      const blob = await (await fetch(tpl.fileData)).blob();
      currentFile.value = new File([blob], fallbackName, { type: blob.type || 'image/png' });
    }
  } catch (err) {
    console.error('Gagal memulihkan berkas template:', err);
    errorMessage.value = 'Data berkas template rusak atau tidak dapat dibaca. Silakan simpan ulang template.';
    successMessage.value = null;
    return;
  }

  // Muat berkas latar
  if (tpl.fileType === 'pdf') {
    await loadPdfFile(tpl.fileData);
    if (tpl.pageNumber && tpl.pageNumber <= totalPages.value) {
      currentPage.value = tpl.pageNumber;
      await renderPdfPage(tpl.pageNumber);
    }
  } else {
    await loadImageFile(tpl.fileData);
  }
};

// Simpan Template Baru
const handleSaveTemplate = async () => {
  if (!newTemplateName.value.trim()) {
    alert('Harap masukkan nama template.');
    return;
  }

  if (!currentFile.value) {
    alert('Harap unggah berkas dokumen terlebih dahulu.');
    return;
  }

  isSavingTemplate.value = true;
  try {
    let fileDataToStore;
    if (fileType.value === 'pdf') {
      fileDataToStore = await currentFile.value.arrayBuffer();
    } else {
      // Simpan data URL atau blob
      fileDataToStore = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.readAsDataURL(currentFile.value);
      });
    }

    const saved = await saveTemplate({
      name: newTemplateName.value.trim(),
      fileType: fileType.value,
      fileName: fileName.value,
      fileData: fileDataToStore,
      pageNumber: currentPage.value,
      stampConfig: {
        xPercent: stampPosition.value.x,
        yPercent: stampPosition.value.y,
        sizePercent: stampPosition.value.size
      }
    });

    await loadSavedTemplates();
    selectedTemplateId.value = saved.id;
    showSaveModal.value = false;
    newTemplateName.value = '';
    successMessage.value = `Template "${saved.name}" berhasil disimpan dan siap digunakan!`;
  } catch (err) {
    console.error('Gagal menyimpan template:', err);
    errorMessage.value = 'Gagal menyimpan template ke memori peramban.';
  } finally {
    isSavingTemplate.value = false;
  }
};

// Hapus Template Terpilih
const handleDeleteSelectedTemplate = async () => {
  if (!selectedTemplateId.value) return;
  const tpl = savedTemplates.value.find(t => t.id === selectedTemplateId.value);
  if (!tpl) return;

  if (!confirm(`Hapus template "${tpl.name}" dari penyimpanan lokal?`)) return;

  try {
    await deleteTemplate(tpl.id);
    await loadSavedTemplates();
    selectedTemplateId.value = '';
    successMessage.value = `Template "${tpl.name}" telah dihapus.`;
  } catch (err) {
    console.error('Gagal menghapus template:', err);
    errorMessage.value = 'Gagal menghapus template.';
  }
};

// -----------------------------------------------------------------------------
// HIGH-RESOLUTION MERGE ENGINE (MENGGABUNGKAN LATAR + QR WATERMARK)
// -----------------------------------------------------------------------------
const generateMergedCanvas = async () => {
  if (!canvasRef.value) throw new Error('Dokumen belum dimuat.');

  // Skala resolusi tinggi untuk cetak tajam 300 DPI
  const sourceCanvas = canvasRef.value;
  const outputCanvas = document.createElement('canvas');
  outputCanvas.width = sourceCanvas.width;
  outputCanvas.height = sourceCanvas.height;
  const ctx = outputCanvas.getContext('2d');

  // 1. Gambar latar belakang dokumen asli
  ctx.drawImage(sourceCanvas, 0, 0);

  // 2. Render QR Code ke Canvas Offscreen
  // Ukuran stempel kotak putih luar proporsional terhadap lebar sourceCanvas
  const stampBoxSize = Math.round((sourceCanvas.width * stampPosition.value.size) / 100);
  // Padding stempel putih (4% seperti di preview)
  const stampPadding = Math.max(2, Math.round(stampBoxSize * 0.04));
  const qrInnerSize = Math.max(10, stampBoxSize - (stampPadding * 2));

  // Titik tengah stempel persis sesuai persentase yang diatur pengguna
  const qrCenterX = (sourceCanvas.width * stampPosition.value.x) / 100;
  const qrCenterY = (sourceCanvas.height * stampPosition.value.y) / 100;

  // Titik kiri-atas kotak stempel luar
  const boxTopLeftX = qrCenterX - stampBoxSize / 2;
  const boxTopLeftY = qrCenterY - stampBoxSize / 2;

  // Titik kiri-atas QR code di dalam kotak
  const qrTopLeftX = boxTopLeftX + stampPadding;
  const qrTopLeftY = boxTopLeftY + stampPadding;

  // Render QR Code dengan Logo ADF
  const tempQrContainer = document.createElement('div');
  tempQrContainer.style.position = 'fixed';
  tempQrContainer.style.left = '-9999px';
  document.body.appendChild(tempQrContainer);

  const qrImageBlob = await new Promise((resolve) => {
    // Ambil SVG string dari elemen QR di preview jika ada, atau buat instance SVG
    const svgEl = docContainerRef.value?.querySelector('svg');
    if (svgEl) {
      const serializer = new XMLSerializer();
      let svgStr = serializer.serializeToString(svgEl);
      // Buat data url dari svg
      const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
      const URL = window.URL || window.webkitURL || window;
      const blobUrl = URL.createObjectURL(svgBlob);
      const img = new Image();
      img.onload = () => {
        resolve(img);
        URL.revokeObjectURL(blobUrl);
      };
      img.src = blobUrl;
    } else {
      resolve(null);
    }
  });

  if (tempQrContainer.parentNode) {
    document.body.removeChild(tempQrContainer);
  }

  // 3. Tempelkan QR Code ke output canvas
  if (qrImageBlob) {
    // Gambar kotak putih pelindung agar QR selalu kontras dan terbaca di latar dokumen apapun
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(0,0,0,0.2)';
    ctx.shadowBlur = Math.max(4, Math.round(sourceCanvas.width * 0.006));
    ctx.fillRect(boxTopLeftX, boxTopLeftY, stampBoxSize, stampBoxSize);
    ctx.restore();

    ctx.drawImage(qrImageBlob, qrTopLeftX, qrTopLeftY, qrInnerSize, qrInnerSize);

    // 4. Gambar logo ADF di tengah QR secara langsung ke kanvas.
    // Catatan: SVG yang dirender lewat <img> (blob URL) diblokir browser untuk memuat
    // resource eksternal, sehingga <image href="/ADFlogo.png"> di dalam SVG QR selalu hilang.
    try {
      const logoImg = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = qrImageSettings.value.src;
      });
      // Proporsi sama dengan preview: lebar 32% dari QR, rasio logo 1.718:1
      const logoW = qrInnerSize * 0.32;
      const logoH = logoW / 1.718;
      ctx.drawImage(logoImg, qrCenterX - logoW / 2, qrCenterY - logoH / 2, logoW, logoH);
    } catch (logoErr) {
      console.warn('Logo ADF gagal dimuat untuk stempel QR:', logoErr);
    }
  }

  return outputCanvas;
};

// Aksi Cetak Dokumen Hasil Stempel
const handlePrintCustom = async () => {
  if (!currentFile.value) {
    alert('Harap unggah berkas dokumen terlebih dahulu sebelum mencetak.');
    return;
  }

  isGenerating.value = true;
  try {
    const mergedCanvas = await generateMergedCanvas();
    customPrintDataUrl.value = mergedCanvas.toDataURL('image/png');

    await nextTick();

    // Injeksi aturan @page A4 dan reset isolasi print
    let styleEl = document.getElementById('msds-custom-print-style');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'msds-custom-print-style';
      document.head.appendChild(styleEl);
    }

    styleEl.innerHTML = `
      @media print {
        @page { 
          size: auto; 
          margin: 0 !important; 
        }
        :root, html, html.dark, body {
          background: #FFFFFF !important;
          color: #000000 !important;
          margin: 0 !important;
          padding: 0 !important;
          height: 100% !important;
        }
        #app, .no-print {
          display: none !important;
          visibility: hidden !important;
        }
        #msds-custom-print-portal {
          display: flex !important;
          align-items: center !important;
          justify-content: center !important;
          visibility: visible !important;
          width: 100vw !important;
          height: 100vh !important;
          margin: 0 auto !important;
          padding: 0 !important;
          page-break-after: avoid !important;
          page-break-inside: avoid !important;
          break-inside: avoid !important;
        }
        #msds-custom-print-portal img {
          max-width: 100vw !important;
          max-height: 100vh !important;
          width: auto !important;
          height: auto !important;
          display: block !important;
          margin: auto !important;
          object-fit: contain !important;
          page-break-inside: avoid !important;
          break-inside: avoid !important;
        }
      }
    `;

    setTimeout(() => {
      window.print();
      isGenerating.value = false;
    }, 120);
  } catch (err) {
    console.error('Gagal mencetak lembar kustom:', err);
    alert('Gagal menyiapkan dokumen cetak.');
    isGenerating.value = false;
  }
};

// Aksi Unduh Berkas Hasil Stempel
const handleDownloadCustom = async () => {
  if (!currentFile.value) {
    alert('Harap unggah berkas dokumen terlebih dahulu.');
    return;
  }

  isGenerating.value = true;
  try {
    const mergedCanvas = await generateMergedCanvas();
    const cleanLineSlug = (props.line.slug || 'line').replace(/[^a-zA-Z0-9_\-]/g, '_');
    const link = document.createElement('a');
    link.download = `QR_CUSTOM_${cleanLineSlug}_Hal${currentPage.value}.png`;
    link.href = mergedCanvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    successMessage.value = 'Dokumen stempel berhasil diunduh!';
  } catch (err) {
    console.error('Gagal mengunduh dokumen:', err);
    alert('Gagal mengunduh berkas.');
  } finally {
    isGenerating.value = false;
  }
};

onMounted(() => {
  loadSavedTemplates();
});

onUnmounted(() => {
  stopDrag();
  stopDragTouch();
});
</script>

<template>
  <div class="space-y-4 text-xs">
    <!-- PANEL KONTROL ATAS (PILIH TEMPLATE & UPLOAD BERKAS) -->
    <div class="bg-[#F6F8FA] border border-[#D0D7DE] rounded-lg p-3 space-y-3">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <!-- Dropdown Pilih Template Tersimpan -->
        <div class="flex-1 flex items-center gap-2 min-w-0">
          <label class="font-medium text-[#656D76] flex-shrink-0 text-[11px]">
            Template:
          </label>
          <select 
            v-model="selectedTemplateId"
            @change="applyTemplate"
            class="flex-1 bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-2.5 py-1.5 text-xs text-[#1F2328] focus:outline-none focus:border-[#24338A] transition-colors truncate"
          >
            <option value="">-- Buat / Unggah Berkas Baru --</option>
            <option v-for="tpl in savedTemplates" :key="tpl.id" :value="tpl.id">
              {{ tpl.name }} ({{ tpl.fileType.toUpperCase() }})
            </option>
          </select>

          <!-- Tombol Hapus Template -->
          <button 
            v-if="selectedTemplateId"
            type="button"
            @click="handleDeleteSelectedTemplate"
            class="p-1.5 rounded-md bg-[#FFFFFF] hover:bg-red-50 text-[#656D76] hover:text-red-600 border border-[#D0D7DE] hover:border-red-300 transition-colors flex-shrink-0"
            title="Hapus template yang dipilih"
          >
            <Trash2 class="w-3.5 h-3.5" />
          </button>
        </div>

        <!-- Tombol Unggah Dokumen Baru -->
        <div class="flex items-center gap-2">
          <input 
            type="file" 
            id="custom-qr-doc-upload" 
            accept="application/pdf,image/png,image/jpeg,image/webp" 
            class="hidden" 
            @change="handleFileSelect"
          />
          <label 
            for="custom-qr-doc-upload"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#FFFFFF] hover:bg-[#EAEFF2] text-[#1F2328] border border-[#D0D7DE] cursor-pointer transition-colors text-xs font-medium"
          >
            <Upload class="w-3.5 h-3.5 text-[#24338A]" />
            <span>{{ currentFile ? 'Ganti Dokumen' : 'Upload PDF / Gambar' }}</span>
          </label>

          <!-- Tombol Buka Modal Simpan Template -->
          <button 
            v-if="currentFile"
            type="button"
            @click="showSaveModal = true"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#FFFFFF] hover:bg-[#EAEFF2] text-[#1F2328] border border-[#D0D7DE] transition-colors text-xs font-medium"
            title="Simpan dokumen & posisi stempel ini sebagai template"
          >
            <Bookmark class="w-3.5 h-3.5 text-[#656D76]" />
            <span>Simpan Template</span>
          </button>
        </div>
      </div>

      <!-- Bilah Info File Aktif & Kontrol Ukuran Stempel -->
      <div v-if="currentFile" class="pt-2 border-t border-[#D0D7DE] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[11px]">
        <!-- Info File & Navigasi Halaman PDF -->
        <div class="flex items-center gap-2 min-w-0">
          <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#FFFFFF] border border-[#D0D7DE] text-[#24338A] font-semibold uppercase">
            {{ fileType }}
          </span>
          <span class="text-[#1F2328] font-medium truncate max-w-[200px]" :title="fileName">
            {{ fileName }}
          </span>

          <!-- Navigasi Halaman jika PDF Multi-Halaman -->
          <div v-if="fileType === 'pdf' && totalPages > 1" class="flex items-center gap-1 ml-2 font-mono text-xs">
            <button 
              type="button" 
              @click="prevPage" 
              :disabled="currentPage <= 1"
              class="p-1 rounded bg-[#FFFFFF] border border-[#D0D7DE] text-[#1F2328] hover:bg-[#EAEFF2] disabled:opacity-40"
            >
              <ChevronLeft class="w-3 h-3" />
            </button>
            <span class="px-1 text-[#656D76]">{{ currentPage }}/{{ totalPages }}</span>
            <button 
              type="button" 
              @click="nextPage" 
              :disabled="currentPage >= totalPages"
              class="p-1 rounded bg-[#FFFFFF] border border-[#D0D7DE] text-[#1F2328] hover:bg-[#EAEFF2] disabled:opacity-40"
            >
              <ChevronRight class="w-3 h-3" />
            </button>
          </div>
        </div>

        <!-- Slider Ukuran Stempel QR -->
        <div class="flex items-center gap-2 self-start sm:self-auto">
          <label class="text-[#656D76] flex-shrink-0">
            Ukuran QR:
          </label>
          <input 
            type="range" 
            min="12" 
            max="42" 
            v-model.number="stampPosition.size"
            class="w-24 sm:w-32 accent-[#24338A] cursor-pointer"
          />
          <span class="font-mono text-[#1F2328] font-semibold text-[10px] w-12 text-right">
            ~{{ stampSizeMm }} mm
          </span>
        </div>
      </div>
    </div>

    <!-- FEEDBACK NOTIFIKASI -->
    <div v-if="successMessage" class="bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs p-2.5 rounded-md flex items-center justify-between">
      <div class="flex items-center gap-2">
        <CheckCircle2 class="w-4 h-4 flex-shrink-0 text-emerald-600" />
        <span>{{ successMessage }}</span>
      </div>
      <button @click="successMessage = null" class="text-xs underline font-mono">Tutup</button>
    </div>

    <div v-if="errorMessage" class="bg-red-50 border border-red-300 text-red-800 text-xs p-2.5 rounded-md flex items-center justify-between">
      <div class="flex items-center gap-2">
        <AlertCircle class="w-4 h-4 flex-shrink-0 text-red-600" />
        <span>{{ errorMessage }}</span>
      </div>
      <button @click="errorMessage = null" class="text-xs underline font-mono">Tutup</button>
    </div>

    <!-- AREA KANVAS DOKUMEN & STEMPEL INTERAKTIF (E-METERAI STYLE) -->
    <div class="bg-[#F6F8FA] border border-[#D0D7DE] rounded-lg p-3 sm:p-5 flex flex-col items-center justify-center min-h-[360px] max-h-[55vh] overflow-auto select-none relative">
      <!-- Loading State -->
      <div v-if="isLoading" class="py-16 text-center space-y-2 text-[#656D76]">
        <RefreshCw class="w-6 h-6 mx-auto animate-spin text-[#24338A]" />
        <p>Memuat lembar dokumen...</p>
      </div>

      <!-- Empty State: Belum Ada Berkas -->
      <div v-else-if="!currentFile" class="py-12 text-center space-y-3 max-w-sm">
        <div class="w-12 h-12 rounded-full bg-[#FFFFFF] border border-[#D0D7DE] flex items-center justify-center mx-auto text-[#24338A]">
          <Upload class="w-6 h-6" />
        </div>
        <div>
          <h4 class="text-sm font-bold text-[#1F2328]">Unggah Lembar Dokumen</h4>
          <p class="text-[11px] text-[#656D76] mt-1 leading-relaxed">
            Unggah file PDF (lembar SOP, formulir kerja) atau Gambar (PNG/JPG) untuk menempelkan QR Code bagian secara kustom di posisi yang Anda inginkan.
          </p>
        </div>
        <label 
          for="custom-qr-doc-upload"
          class="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#24338A] hover:bg-[#1B2773] text-white text-xs font-semibold cursor-pointer transition-colors shadow-xs"
        >
          <Upload class="w-3.5 h-3.5" />
          <span>Pilih Berkas PDF / Gambar</span>
        </label>
      </div>

      <!-- Interactive Container: Dokumen + Draggable QR Stamp Overlay -->
      <div 
        v-show="currentFile && !isLoading"
        ref="docContainerRef"
        class="relative inline-block border border-[#D0D7DE] shadow-sm bg-white overflow-hidden"
        :style="{
          aspectRatio: documentAspectRatio,
          maxHeight: '50vh',
          maxWidth: '100%',
          width: 'auto',
          height: 'auto',
          touchAction: 'none'
        }"
      >
        <!-- Canvas Latar Belakang Dokumen Asli -->
        <canvas 
          ref="canvasRef" 
          class="block w-full h-full"
        ></canvas>

        <!-- Stempel QR Code Interaktif (Bisa Di-Drag ke Mana Saja) -->
        <div 
          class="absolute cursor-move select-none rounded bg-white shadow-lg border-2 border-dashed border-[#24338A] transition-shadow hover:shadow-xl flex items-center justify-center group"
          :style="{
            left: `${stampPosition.x}%`,
            top: `${stampPosition.y}%`,
            width: `${stampPosition.size}%`,
            aspectRatio: '1 / 1',
            transform: 'translate(-50%, -50%)',
            zIndex: 30,
            boxSizing: 'border-box',
            padding: '4%'
          }"
          @mousedown="startDrag"
          @touchstart="startDragTouch"
          title="Klik & tahan untuk menggeser posisi stempel QR"
        >
          <!-- QR Code Content (Mengisi 100% dari ruang di dalam padding 4%) -->
          <div class="w-full h-full flex items-center justify-center overflow-hidden">
            <qrcode-vue 
              :value="targetUrl" 
              :size="pixelStampSize" 
              level="H" 
              render-as="svg" 
              :image-settings="qrImageSettings"
              class="w-full h-full pointer-events-none"
            />
          </div>

          <!-- Pin Tag Indikator Geser (Tooltip Mengambang) -->
          <div class="absolute -top-6 left-1/2 -translate-x-1/2 bg-[#24338A] text-white text-[9px] font-mono px-1.5 py-0.5 rounded shadow-xs pointer-events-none whitespace-nowrap flex items-center gap-1 font-semibold">
            <Move class="w-2.5 h-2.5" />
            <span>Geser ({{ Math.round(stampPosition.x) }}%, {{ Math.round(stampPosition.y) }}%)</span>
          </div>
        </div>
      </div>

      <!-- Hint Panduan Operasional -->
      <p v-if="currentFile && !isLoading" class="text-[10px] text-[#656D76] mt-2 text-center">
        💡 <em>Arahkan kursor dan geser kotak QR bergaris biru untuk memindahkan posisi stempel pada dokumen.</em>
      </p>
    </div>

    <!-- BILAH AKSI BAWAH: CETAK & UNDUH HASIL -->
    <div class="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-[#D0D7DE]">
      <div class="text-[11px] text-[#656D76] flex items-center gap-1.5">
        <span>Bagian:</span>
        <strong class="text-[#1F2328]">{{ line.name }}</strong>
        <span class="text-[#656D76]">(/line/{{ line.slug }})</span>
      </div>

      <div class="flex items-center gap-2 w-full sm:w-auto">
        <!-- Tombol Unduh Berkas Hasil -->
        <button 
          type="button"
          @click="handleDownloadCustom"
          :disabled="!currentFile || isGenerating"
          class="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] border border-[#D0D7DE] disabled:opacity-40 text-xs font-medium transition-colors"
        >
          <Download class="w-3.5 h-3.5" />
          <span>Unduh Berkas</span>
        </button>

        <!-- Tombol Cetak Dokumen -->
        <button 
          type="button"
          @click="handlePrintCustom"
          :disabled="!currentFile || isGenerating"
          class="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-[#24338A] hover:bg-[#1B2773] text-white text-xs font-semibold disabled:opacity-40 transition-colors shadow-xs"
        >
          <Printer class="w-3.5 h-3.5" />
          <span>{{ isGenerating ? 'Menyiapkan Cetak...' : 'Cetak Lembar Custom' }}</span>
        </button>
      </div>
    </div>

    <!-- MODAL INLINE: SIMPAN TEMPLATE -->
    <div 
      v-if="showSaveModal"
      class="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
    >
      <div class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-lg p-4 max-w-sm w-full space-y-3 text-xs text-[#1F2328] shadow-lg">
        <div class="flex items-center justify-between border-b border-[#D0D7DE] pb-2">
          <h4 class="font-bold text-[#1F2328] text-sm">Simpan Template Custom</h4>
          <button @click="showSaveModal = false" class="text-[#656D76] hover:text-[#1F2328]">
            <X class="w-4 h-4" />
          </button>
        </div>

        <p class="text-[#656D76] text-[11px] leading-relaxed">
          Simpan dokumen ini beserta posisi stempel QR agar dapat langsung digunakan berulang kali untuk bagian mana pun.
        </p>

        <div>
          <label class="block font-medium text-[#1F2328] mb-1 text-[11px]">Nama Template <span class="text-[#24338A]">*</span></label>
          <input 
            v-model="newTemplateName"
            type="text" 
            placeholder="misal: SOP Bagian Produksi A4 2026"
            class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md px-3 py-1.5 text-xs text-[#1F2328] focus:outline-none focus:border-[#24338A]"
            @keyup.enter="handleSaveTemplate"
          />
        </div>

        <div class="flex items-center justify-end gap-2 pt-2 border-t border-[#D0D7DE]">
          <button 
            type="button"
            @click="showSaveModal = false"
            class="px-3 py-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] border border-[#D0D7DE]"
          >
            Batal
          </button>
          <button 
            type="button"
            @click="handleSaveTemplate"
            :disabled="isSavingTemplate || !newTemplateName.trim()"
            class="px-3.5 py-1.5 rounded-md bg-[#24338A] hover:bg-[#1B2773] text-white font-semibold disabled:opacity-50"
          >
            {{ isSavingTemplate ? 'Menyimpan...' : 'Simpan Preset' }}
          </button>
        </div>
      </div>
    </div>

    <!-- PORTAL CETAK TERISOLASI KHUSUS DOKUMEN STEMPEL CUSTOM -->
    <Teleport to="body">
      <div v-if="customPrintDataUrl" id="msds-custom-print-portal" style="display: none;">
        <img :src="customPrintDataUrl" alt="Dokumen Stempel QR Custom" style="width: 100%; height: auto; display: block; margin: 0 auto;" />
      </div>
    </Teleport>
  </div>
</template>
