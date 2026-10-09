<script setup>
import { ref, computed } from 'vue';
import QrcodeVue from 'qrcode.vue';
import { X, Printer, FileText, Move } from 'lucide-vue-next';
import CustomQrStamper from './CustomQrStamper.vue';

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

// Tab Mode Cetak: 'default' (Template Default Sistem) | 'custom' (Cetak Lembar Custom e-Meterai)
const activePrintTab = ref('default');

const targetUrl = computed(() => {
  const baseUrl = import.meta.env.VITE_APP_BASE_URL || (typeof window !== 'undefined' ? window.location.origin : '');
  return `${baseUrl.replace(/\/$/, '')}/line/${props.line.slug}`;
});

// Watermark Logo ADF di Tengah QR Code (Ukuran proporsional sesuai rasio logo 1024:596)
const previewImageSettings = {
  src: '/ADFlogo.png',
  width: 32,
  height: 19,
  excavate: true,
  borderRadius: 2
};

const printImageSettings = {
  src: '/ADFlogo.png',
  width: 72,
  height: 42,
  excavate: true,
  borderRadius: 4
};

const handlePrint = () => {
  if (typeof document === 'undefined') return;

  // Injeksi aturan @page A4 dan reset print isolasi ke elemen style khusus di head
  let styleEl = document.getElementById('msds-dynamic-print-page');
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'msds-dynamic-print-page';
    document.head.appendChild(styleEl);
  }

  const pageRule = `@page { size: A4 portrait; margin: 15mm !important; }`;

  styleEl.innerHTML = `
    @media print {
      ${pageRule}
      :root, html, html.dark, body, body.bg-nike-black {
        color-scheme: light !important;
        background: #FFFFFF !important;
        background-color: #FFFFFF !important;
        color: #000000 !important;
      }
      #app, .no-print {
        display: none !important;
        visibility: hidden !important;
      }
      #msds-print-portal {
        display: block !important;
        visibility: visible !important;
        background: #FFFFFF !important;
        background-color: #FFFFFF !important;
        color: #000000 !important;
      }
    }
  `;

  // Beri jeda 80ms agar style terpasang sempurna sebelum memicu dialog print
  setTimeout(() => {
    window.print();
  }, 80);
};
</script>

<template>
  <!-- MODAL DIALOG PREVIEW DI LAYAR (Diberi kelas no-print agar tidak pernah dicetak) -->
  <div 
    v-if="isOpen" 
    class="fixed inset-0 z-50 overflow-y-auto bg-black/85 flex items-center justify-center p-3 sm:p-4 no-print"
    @click.self="emit('close')"
  >
    <div 
      class="bg-[#111111] border border-[#262626] rounded-md w-full overflow-hidden text-[#E5E5E5] shadow-2xl flex flex-col max-h-[92vh] transition-all"
      :class="activePrintTab === 'custom' ? 'max-w-3xl' : 'max-w-lg'"
    >
      <!-- Modal Header (Flat GitHub Dark) -->
      <div class="bg-[#111111] px-4 py-3 border-b border-[#262626] flex items-center justify-between no-print">
        <div class="flex items-center gap-2.5">
          <div class="w-8 h-8 rounded-md bg-[#1A1A1A] border border-[#262626] flex items-center justify-center text-[#E9543B]">
            <FileText class="w-4 h-4" />
          </div>
          <div>
            <h3 class="font-bold text-sm text-[#FFFFFF]">Cetak Dokumen QR Bagian</h3>
            <p class="text-xs text-[#888888]">{{ line.name }} (/line/{{ line.slug }})</p>
          </div>
        </div>
        <button 
          @click="emit('close')"
          class="p-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#888888] hover:text-[#FFFFFF] border border-[#262626] transition-colors"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      <!-- Segmented Mode Switcher (Default System Template vs Custom e-Meterai Stamper) -->
      <div class="px-3 sm:px-4 py-2 bg-[#141414] border-b border-[#262626] flex items-center gap-2 no-print">
        <button
          type="button"
          @click="activePrintTab = 'default'"
          class="flex-1 py-1.5 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border"
          :class="activePrintTab === 'default'
            ? 'bg-[#E9543B] border-[#E9543B] text-white shadow-sm'
            : 'bg-[#111111] border-[#262626] text-[#888888] hover:text-white hover:bg-[#1A1A1A]'"
        >
          <Printer class="w-3.5 h-3.5" />
          <span>Template Default Sistem</span>
        </button>

        <button
          type="button"
          @click="activePrintTab = 'custom'"
          class="flex-1 py-1.5 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border"
          :class="activePrintTab === 'custom'
            ? 'bg-[#E9543B] border-[#E9543B] text-white shadow-sm'
            : 'bg-[#111111] border-[#262626] text-[#888888] hover:text-white hover:bg-[#1A1A1A]'"
        >
          <Move class="w-3.5 h-3.5" />
          <span>Cetak Lembar Custom (e-Meterai)</span>
        </button>
      </div>

      <!-- TAB 1: TEMPLATE DEFAULT SISTEM (KERTAS A4) -->
      <template v-if="activePrintTab === 'default'">
        <!-- Preview Body (Scrollable A4 Preview) -->
        <div class="p-4 sm:p-5 flex flex-col items-center justify-center bg-[#000000] no-print overflow-y-auto">
          <div class="text-[11px] text-[#888888] mb-2.5 font-mono flex items-center gap-2">
            <span>Pratinjau Lembar Dokumen Kertas A4:</span>
            <span class="px-1.5 py-0.5 rounded bg-[#1A1A1A] border border-[#262626] text-[10px] text-emerald-400">Siap Cetak</span>
          </div>

          <!-- A4 Scaled Preview Container -->
          <div 
            class="bg-white text-black p-4 rounded shadow border border-[#262626] flex flex-col select-none overflow-hidden space-y-3"
            style="width: 330px; font-size: 10px;"
          >
            <!-- Detail Lini Prominent Box -->
            <div class="p-2.5 bg-neutral-100 rounded border border-neutral-300">
              <div class="text-[13px] font-black text-black leading-tight">{{ line.name }}</div>
              <div class="text-[8px] font-mono text-neutral-800 font-bold mt-0.5">SLUG: /line/{{ line.slug }}</div>
              <div class="text-[8px] text-neutral-700 mt-0.5">Area: {{ line.location || 'Area Produksi Pabrik' }}</div>
            </div>

            <!-- Big QR Section di A4 (Mudah di-scan jarak jauh dengan Watermark Logo ADF di Tengah) -->
            <div class="flex items-center gap-3 p-2.5 border border-black rounded bg-white">
              <div class="p-1 border border-neutral-300 rounded flex-shrink-0 bg-white">
                <qrcode-vue 
                  :value="targetUrl" 
                  :size="95" 
                  level="H" 
                  render-as="svg" 
                  :image-settings="previewImageSettings"
                />
              </div>
              <div class="text-[8px] space-y-1 min-w-0 flex-1">
                <div class="font-black text-[9px] text-black">ARAHKAN KAMERA HP KE SINI</div>
                <p class="text-neutral-700 leading-snug">
                  Pindai QR code ini untuk membuka daftar bahan aktif, piktogram bahaya GHS, dan panduan P3K darurat instan tanpa login.
                </p>
                <div class="font-mono text-[7px] text-neutral-600 truncate bg-neutral-50 px-1 py-0.5 rounded border border-neutral-200">
                  {{ targetUrl }}
                </div>
              </div>
            </div>
          </div>

          <p class="text-xs text-[#888888] mt-3 text-center max-w-sm">
            Format cetak standar kertas A4 (210 &times; 297 mm) untuk ditempel pada stasiun kerja bagian produksi.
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
            class="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-[#E9543B] hover:bg-[#D8432A] text-white font-semibold text-xs transition-colors shadow-sm"
          >
            <Printer class="w-3.5 h-3.5" />
            <span>Cetak Kertas A4</span>
          </button>
        </div>
      </template>

      <!-- TAB 2: CETAK LEMBAR CUSTOM (E-METERAI STYLE) -->
      <template v-else>
        <div class="p-3 sm:p-4 overflow-y-auto flex-1">
          <CustomQrStamper 
            :line="line" 
            :target-url="targetUrl" 
            @close="emit('close')" 
          />
        </div>
      </template>
    </div>
  </div>

  <!-- ========================================================================= -->
  <!-- PORTAL CETAK DI TELEPORT LANGSUNG KE <body>                             -->
  <!-- Ini memastikan seluruh elemen gelap & modal terisolasi 100% saat print   -->
  <!-- ========================================================================= -->
  <Teleport to="body">
    <div v-if="isOpen && activePrintTab === 'default'" id="msds-print-portal">
      <!-- FORMAT CETAK KERTAS A4 STANDAR (210 x 297 mm) -->
      <div class="a4-print-box" style="padding-top: 25mm; max-width: 175mm; margin: 0 auto;">
        <!-- Banner Lini Produksi -->
        <div style="background: #f4f4f4; border: 2pt solid #000; padding: 6mm 8mm; margin-bottom: 8mm; border-radius: 3mm;">
          <div style="font-size: 26pt; font-weight: 900; color: #000; line-height: 1.2;">
            {{ line.name }}
          </div>
          <div style="font-size: 13pt; font-family: monospace; font-weight: bold; color: #333; margin-top: 2mm;">
            IDENTIFIER / URL: /line/{{ line.slug }}
          </div>
          <div style="font-size: 13pt; color: #222; margin-top: 2mm;">
            AREA FISIK: <strong>{{ line.location || 'Area Produksi Pabrik' }}</strong>
          </div>
        </div>

        <!-- Kartu QR Code Utama A4 (Besar, Tajam & Watermark Logo ADF di Tengah) -->
        <div style="border: 2.5pt solid #000; padding: 8mm 10mm; border-radius: 4mm; display: flex; align-items: center; gap: 10mm; background: #fff;">
          <div style="border: 1.5pt solid #ccc; padding: 3mm; flex-shrink: 0; background: #fff; border-radius: 2mm;">
            <qrcode-vue 
              :value="targetUrl" 
              :size="220" 
              level="H" 
              render-as="svg" 
              :image-settings="printImageSettings"
            />
          </div>
          <div style="flex: 1;">
            <div style="font-size: 19pt; font-weight: 900; color: #000; margin-bottom: 3mm; letter-spacing: -0.5pt;">
              ARAHKAN KAMERA HP KE SINI
            </div>
            <p style="font-size: 11pt; color: #333; line-height: 1.6; margin-bottom: 5mm;">
              Pindai QR code ini untuk membuka daftar bahan aktif, piktogram bahaya GHS, dan panduan P3K darurat instan tanpa login.
            </p>
            <div style="font-size: 10pt; font-family: monospace; background: #eee; padding: 2.5mm 4mm; border: 1pt solid #bbb; display: inline-block; border-radius: 1.5mm; word-break: break-all;">
              Tautan Langsung: {{ targetUrl }}
            </div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
