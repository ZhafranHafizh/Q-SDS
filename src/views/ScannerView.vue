<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { 
  Camera, 
  UploadCloud, 
  Zap, 
  ZapOff, 
  ArrowLeft, 
  AlertCircle, 
  CheckCircle2, 
  Layers
} from 'lucide-vue-next';
import { msdsService } from '../lib/supabase';

const router = useRouter();

const scannerContainerId = 'msds-qr-reader';
let html5QrCode = null;

const isScanning = ref(false);
const scanError = ref(null);
const scanSuccessMsg = ref(null);
const torchActive = ref(false);
const hasTorch = ref(false);
const availableLines = ref([]);
const isProcessing = ref(false);

function extractSlugFromQr(text) {
  if (!text) return null;
  const clean = text.trim();

  // Pola URL /line/:slug
  const urlMatch = clean.match(/\/line\/([a-zA-Z0-9_-]+)/i);
  if (urlMatch && urlMatch[1]) {
    return urlMatch[1];
  }

  // Jika teks langsung berupa slug valid
  if (/^[a-zA-Z0-9_-]+$/.test(clean)) {
    return clean;
  }

  // Coba parse sebagai URL penuh
  try {
    const url = new URL(clean);
    const parts = url.pathname.split('/').filter(Boolean);
    const lineIndex = parts.indexOf('line');
    if (lineIndex !== -1 && parts[lineIndex + 1]) {
      return parts[lineIndex + 1];
    }
  } catch (e) {
    // Bukan URL valid
  }

  return clean;
}

const onScanSuccess = (decodedText) => {
  if (isProcessing.value) return;
  isProcessing.value = true;

  const slug = extractSlugFromQr(decodedText);
  scanSuccessMsg.value = `QR terdeteksi: ${slug}. Mengarahkan...`;

  stopScanner();

  setTimeout(() => {
    router.push(`/line/${slug}`);
  }, 300);
};

const onScanFailure = () => {};

const startScanner = async () => {
  scanError.value = null;
  scanSuccessMsg.value = null;

  try {
    if (!html5QrCode) {
      html5QrCode = new Html5Qrcode(scannerContainerId, {
        formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
        verbose: false
      });
    }

    const config = {
      fps: 15,
      qrbox: { width: 240, height: 240 },
      aspectRatio: 1.0
    };

    await html5QrCode.start(
      { facingMode: "environment" },
      config,
      onScanSuccess,
      onScanFailure
    );

    isScanning.value = true;

    try {
      const capabilities = html5QrCode.getRunningTrackCapabilities();
      hasTorch.value = !!capabilities.torch;
    } catch (e) {
      hasTorch.value = false;
    }
  } catch (err) {
    console.warn('Gagal mengakses kamera:', err);
    scanError.value = 'Tidak dapat mengakses kamera. Pastikan izin kamera aktif atau unggah berkas gambar di bawah.';
    isScanning.value = false;
  }
};

const stopScanner = async () => {
  if (html5QrCode && isScanning.value) {
    try {
      await html5QrCode.stop();
      await html5QrCode.clear();
    } catch (err) {
      console.warn('Error stopping scanner:', err);
    } finally {
      isScanning.value = false;
    }
  }
};

const toggleTorch = async () => {
  if (!html5QrCode || !isScanning.value) return;
  try {
    torchActive.value = !torchActive.value;
    await html5QrCode.applyVideoConstraints({
      advanced: [{ torch: torchActive.value }]
    });
  } catch (e) {
    console.warn('Torch toggle error:', e);
  }
};

const handleFileUpload = async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;

  scanError.value = null;
  try {
    if (!html5QrCode) {
      html5QrCode = new Html5Qrcode(scannerContainerId);
    }
    const result = await html5QrCode.scanFile(file, true);
    onScanSuccess(result);
  } catch (err) {
    console.error('File QR scan error:', err);
    scanError.value = 'Tidak ditemukan QR code yang valid pada gambar tersebut.';
  }
};

onMounted(async () => {
  const { data } = await msdsService.getAllLines();
  if (data) availableLines.value = data;
  startScanner();
});

onUnmounted(() => {
  stopScanner();
});
</script>

<template>
  <div class="max-w-2xl mx-auto px-4 py-6 space-y-6">
    <!-- Header Navigation -->
    <div class="flex items-center justify-between pb-3 border-b border-[#262626]">
      <router-link 
        to="/dashboard" 
        class="inline-flex items-center gap-1.5 text-xs font-medium text-[#E5E5E5] hover:text-[#FFFFFF] bg-[#111111] hover:bg-[#222222] px-3 py-1.5 rounded-md border border-[#262626] transition-colors"
      >
        <ArrowLeft class="w-3.5 h-3.5" />
        <span>Kembali ke Dashboard</span>
      </router-link>

      <span class="text-[11px] font-mono text-[#888888]">
        Kamera Pemindai
      </span>
    </div>

    <!-- Scanner Box Card (GitHub Dark Style) -->
    <div class="bg-[#111111] border border-[#262626] rounded-md overflow-hidden">
      <!-- Card Title Bar -->
      <div class="p-4 border-b border-[#262626] flex items-center justify-between">
        <div>
          <h1 class="text-sm font-bold text-[#FFFFFF]">Pemindai QR Code Lini</h1>
          <p class="text-xs text-[#E5E5E5] mt-0.5">Arahkan kamera ke stiker label fisik 50&times;30mm.</p>
        </div>

        <!-- Torch Button -->
        <button 
          v-if="hasTorch && isScanning"
          @click="toggleTorch"
          class="p-1.5 rounded-md border transition-colors"
          :class="torchActive ? 'bg-[#E9543B] text-white border-[#E9543B]' : 'bg-[#1A1A1A] text-[#E5E5E5] border-[#262626] hover:bg-[#222222]'"
          title="Lampu Senter"
        >
          <component :is="torchActive ? ZapOff : Zap" class="w-3.5 h-3.5" />
        </button>
      </div>

      <!-- Viewport / Scanner Target -->
      <div class="p-4 sm:p-6 bg-[#000000] flex flex-col items-center justify-center relative min-h-[300px]">
        <div id="msds-qr-reader" class="w-full max-w-sm rounded border border-[#262626] overflow-hidden"></div>

        <!-- Frame Petunjuk (Flat Border Solid) -->
        <div v-if="isScanning" class="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div class="w-56 h-56 border border-[#E9543B] rounded"></div>
        </div>

        <!-- Feedback Success Alert -->
        <div 
          v-if="scanSuccessMsg" 
          class="mt-4 w-full bg-[#111111] border border-emerald-600 text-emerald-400 text-xs p-3 rounded flex items-center gap-2"
        >
          <CheckCircle2 class="w-4 h-4 flex-shrink-0" />
          <span>{{ scanSuccessMsg }}</span>
        </div>

        <!-- Feedback Error Alert -->
        <div 
          v-if="scanError" 
          class="mt-4 w-full bg-[#111111] border border-[#262626] text-[#E5E5E5] text-xs p-3.5 rounded flex items-start gap-2.5"
        >
          <AlertCircle class="w-4 h-4 flex-shrink-0 text-[#E9543B] mt-0.5" />
          <div class="flex-1">
            <p class="font-medium text-[#FFFFFF]">Kamera Belum Aktif</p>
            <p class="text-xs text-[#888888] mt-0.5">{{ scanError }}</p>
          </div>
        </div>
      </div>

      <!-- Fallback / Upload QR Section -->
      <div class="p-4 bg-[#111111] border-t border-[#262626] space-y-4">
        <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <label class="cursor-pointer inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] hover:text-[#FFFFFF] text-xs font-medium border border-[#262626] transition-colors">
            <UploadCloud class="w-3.5 h-3.5 text-[#888888]" />
            <span>Unggah Foto Stiker QR</span>
            <input 
              type="file" 
              accept="image/*" 
              class="hidden" 
              @change="handleFileUpload" 
            />
          </label>

          <button 
            v-if="!isScanning" 
            @click="startScanner"
            class="px-3.5 py-1.5 rounded-md bg-[#E9543B] hover:bg-[#D8432A] text-white text-xs font-semibold transition-colors"
          >
            Aktifkan Kamera
          </button>
          <button 
            v-else 
            @click="stopScanner"
            class="px-3 py-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#E5E5E5] text-xs font-medium border border-[#262626] transition-colors"
          >
            Hentikan Kamera
          </button>
        </div>

        <!-- Quick Demo Links -->
        <div class="pt-3 border-t border-[#262626]">
          <div class="text-[11px] font-mono text-[#888888] uppercase mb-2 flex items-center gap-1.5">
            <Layers class="w-3.5 h-3.5" />
            <span>Pilihan Lini Cepat (Pengujian Langsung):</span>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="line in availableLines"
              :key="line.slug"
              @click="router.push(`/line/${line.slug}`)"
              class="px-2.5 py-1 rounded bg-[#000000] hover:bg-[#1A1A1A] text-[#E5E5E5] hover:text-[#FFFFFF] text-xs font-mono border border-[#262626] transition-colors flex items-center gap-1"
            >
              <span>{{ line.name }}</span>
              <span class="text-[10px] text-[#888888]">({{ line.slug }})</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
