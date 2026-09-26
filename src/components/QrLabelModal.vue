<script setup>
import { ref, computed } from 'vue';
import QrcodeVue from 'qrcode.vue';
import { X, Printer, FileText, Check, Scissors } from 'lucide-vue-next';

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

// Format Cetak: 'sticker' (50x30mm) | 'a4' (Kertas A4 biasa 210x297mm)
const printFormat = ref('sticker');

const targetUrl = computed(() => {
  const baseUrl = import.meta.env.VITE_APP_BASE_URL || (typeof window !== 'undefined' ? window.location.origin : '');
  return `${baseUrl.replace(/\/$/, '')}/line/${props.line.slug}`;
});

const handlePrint = () => {
  if (typeof document === 'undefined') return;

  // 1. Injeksi aturan @page dan reset print isolasi ke elemen style khusus di head
  let styleEl = document.getElementById('msds-dynamic-print-page');
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'msds-dynamic-print-page';
    document.head.appendChild(styleEl);
  }

  const pageRule = printFormat.value === 'sticker'
    ? `@page { size: 50mm 30mm; margin: 0mm !important; }`
    : `@page { size: A4 portrait; margin: 8mm !important; }`;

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

  // 2. Beri jeda 80ms agar style terpasang sempurna sebelum memicu dialog print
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
    <div class="bg-[#111111] border border-[#262626] rounded-md w-full max-w-xl overflow-hidden text-[#E5E5E5] shadow-2xl flex flex-col max-h-[92vh]">
      <!-- Modal Header (Flat GitHub Dark) -->
      <div class="bg-[#111111] px-4 py-3 border-b border-[#262626] flex items-center justify-between no-print">
        <div>
          <h3 class="font-bold text-sm text-[#FFFFFF]">Cetak Label QR Lini Produksi</h3>
          <p class="text-xs text-[#888888]">Pilih format media cetak stiker thermal atau kertas A4 kantor</p>
        </div>
        <button 
          @click="emit('close')"
          class="p-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] text-[#888888] hover:text-[#FFFFFF] border border-[#262626] transition-colors"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      <!-- Format Switcher Segmented Tabs -->
      <div class="bg-[#000000] border-b border-[#262626] p-2.5 flex gap-2 no-print">
        <button
          type="button"
          @click="printFormat = 'sticker'"
          class="flex-1 py-2 px-3 rounded-md border text-xs font-medium transition-colors flex items-center justify-center gap-2"
          :class="printFormat === 'sticker' 
            ? 'bg-[#1A1A1A] border-[#E9543B] text-white' 
            : 'bg-[#111111] border-[#262626] text-[#888888] hover:text-[#E5E5E5]'"
        >
          <Printer class="w-4 h-4" :class="printFormat === 'sticker' ? 'text-[#E9543B]' : ''" />
          <div class="text-left">
            <div class="font-bold text-white text-[11px]">Stiker Thermal (50 &times; 30 mm)</div>
            <div class="text-[9px] text-[#888888] hidden sm:block">Printer label industri (Zebra, Xprinter, TSC)</div>
          </div>
        </button>

        <button
          type="button"
          @click="printFormat = 'a4'"
          class="flex-1 py-2 px-3 rounded-md border text-xs font-medium transition-colors flex items-center justify-center gap-2"
          :class="printFormat === 'a4' 
            ? 'bg-[#1A1A1A] border-[#E9543B] text-white' 
            : 'bg-[#111111] border-[#262626] text-[#888888] hover:text-[#E5E5E5]'"
        >
          <FileText class="w-4 h-4" :class="printFormat === 'a4' ? 'text-[#E9543B]' : ''" />
          <div class="text-left">
            <div class="font-bold text-white text-[11px]">Kertas A4 Biasa (210 &times; 297 mm)</div>
            <div class="text-[9px] text-[#888888] hidden sm:block">Printer kantor standar (Epson, Canon, HP Laser)</div>
          </div>
        </button>
      </div>

      <!-- Preview Body (Scrollable jika A4) -->
      <div class="p-4 sm:p-6 flex flex-col items-center justify-center bg-[#000000] no-print overflow-y-auto">
        <!-- OPSI 1: PRATINJAU STIKER 50x30 mm -->
        <template v-if="printFormat === 'sticker'">
          <div class="text-[11px] text-[#888888] mb-3 font-mono">
            Pratinjau Stiker Fisik (Rasio Skala 50mm &times; 30mm):
          </div>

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
            Ukuran cetak otomatis disesuaikan 50&times;30 mm tanpa margin untuk printer label industri.
          </p>
        </template>

        <!-- OPSI 2: PRATINJAU KERTAS A4 BIASA -->
        <template v-else>
          <div class="text-[11px] text-[#888888] mb-2 font-mono">
            Pratinjau Lembar Dokumen Kertas A4 (Siap Tempel &amp; Siap Gunting):
          </div>

          <!-- A4 Scaled Preview Container -->
          <div 
            class="bg-white text-black p-4 rounded shadow border border-[#262626] flex flex-col justify-between select-none overflow-hidden"
            style="width: 320px; min-height: 420px; font-size: 10px;"
          >
            <!-- A4 Header Formal -->
            <div class="border-b-2 border-black pb-2 flex items-center justify-between">
              <div>
                <div class="font-black text-[12px] tracking-tight text-black flex items-center gap-1">
                  <span class="bg-black text-white text-[9px] px-1 py-0.5 rounded font-mono">MSDSIS</span>
                  <span>KESELAMATAN KERJA LINI</span>
                </div>
                <div class="text-[8px] text-neutral-700">PANDUAN INFORMASI BAHAN KIMIA (MSDS) &amp; P3K</div>
              </div>
              <span class="text-[8px] font-mono font-bold bg-neutral-200 px-1 py-0.5 rounded">FORMAT A4</span>
            </div>

            <!-- Detail Lini Prominent Box -->
            <div class="my-2 p-2 bg-neutral-100 rounded border border-neutral-300">
              <div class="text-[13px] font-black text-black leading-tight">{{ line.name }}</div>
              <div class="text-[8px] font-mono text-neutral-800 font-bold mt-0.5">SLUG: /line/{{ line.slug }}</div>
              <div class="text-[8px] text-neutral-700 mt-0.5">Lokasi: {{ line.location || 'Area Produksi Pabrik' }}</div>
            </div>

            <!-- Big QR Section di A4 (Mudah di-scan jarak jauh) -->
            <div class="flex items-center gap-3 p-2 border border-black rounded bg-white">
              <div class="p-1 border border-neutral-300 rounded flex-shrink-0 bg-white">
                <qrcode-vue 
                  :value="targetUrl" 
                  :size="90" 
                  level="H" 
                  render-as="svg" 
                />
              </div>
              <div class="text-[8px] space-y-1">
                <div class="font-black text-[9px] text-black">ARAHKAN KAMERA HP KE SINI</div>
                <p class="text-neutral-700 leading-snug">
                  Pindai QR code ini untuk membuka daftar bahan aktif, piktogram bahaya GHS, dan panduan P3K darurat instan tanpa hambatan login.
                </p>
                <div class="font-mono text-[7px] text-neutral-600 truncate">{{ targetUrl }}</div>
              </div>
            </div>

            <!-- Bagian Bawah: Stiker Mini Siap Gunting -->
            <div class="mt-3 pt-2 border-t border-dashed border-neutral-400">
              <div class="text-[8px] font-bold text-neutral-700 flex items-center gap-1 mb-1">
                <Scissors class="w-2.5 h-2.5 text-neutral-600" />
                <span>LABEL MINI SIAP GUNTING (50 &times; 30 mm):</span>
              </div>
              <div class="grid grid-cols-2 gap-1.5">
                <div v-for="i in 2" :key="i" class="border border-dashed border-neutral-400 p-1.5 rounded flex items-center justify-between bg-neutral-50">
                  <div class="pr-1">
                    <div class="text-[7px] font-bold leading-tight line-clamp-1">{{ line.name }}</div>
                    <div class="text-[6px] font-mono text-neutral-600 font-bold">/line/{{ line.slug }}</div>
                    <div class="text-[5px] text-neutral-500 line-clamp-1">{{ line.location || 'Area Produksi' }}</div>
                  </div>
                  <qrcode-vue :value="targetUrl" :size="32" level="H" render-as="svg" />
                </div>
              </div>
            </div>
          </div>

          <p class="text-xs text-[#888888] mt-3 text-center max-w-sm">
            Format A4 mencakup 1 poster stasiun kerja besar dan label mini siap gunting yang dapat dicetak pada kertas HVS biasa.
          </p>
        </template>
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
          <span>Cetak {{ printFormat === 'sticker' ? 'Stiker (50×30 mm)' : 'Kertas A4' }}</span>
        </button>
      </div>
    </div>
  </div>

  <!-- ========================================================================= -->
  <!-- PORTAL CETAK DI TELEPORT LANGSUNG KE <body>                             -->
  <!-- Ini memastikan seluruh elemen gelap & modal terisolasi 100% saat print   -->
  <!-- ========================================================================= -->
  <Teleport to="body">
    <div v-if="isOpen" id="msds-print-portal">
      <!-- FORMAT 1: CETAK STIKER THERMAL (50 x 30 mm) -->
      <div v-if="printFormat === 'sticker'" class="sticker-print-box">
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

      <!-- FORMAT 2: CETAK KERTAS A4 STANDAR (210 x 297 mm) -->
      <div v-else class="a4-print-box">
        <!-- A4 Header Formal -->
        <div style="border-bottom: 2pt solid #000; padding-bottom: 3mm; margin-bottom: 4mm; display: flex; justify-content: space-between; align-items: flex-end;">
          <div>
            <div style="font-size: 16pt; font-weight: 900; letter-spacing: -0.5pt; margin-bottom: 1mm;">
              <span style="background: #000; color: #fff; padding: 1mm 2mm; font-family: monospace;">MSDSIS</span> LEMBAR INFORMASI KESELAMATAN LINI
            </div>
            <div style="font-size: 9pt; color: #333; font-weight: 500;">
              Sistem Informasi Material Safety Data Sheet (MSDS) Berbasis QR Code
            </div>
          </div>
          <div style="text-align: right; font-size: 8pt; font-family: monospace; color: #555;">
            <div>STANDAR OPERASIONAL K3</div>
            <div>DOKUMEN RESMI PABRIK</div>
          </div>
        </div>

        <!-- Banner Lini Produksi -->
        <div style="background: #f4f4f4; border: 1.5pt solid #000; padding: 4mm; margin-bottom: 5mm; border-radius: 2mm;">
          <div style="font-size: 18pt; font-weight: 900; color: #000; line-height: 1.2;">
            {{ line.name }}
          </div>
          <div style="font-size: 10pt; font-family: monospace; font-weight: bold; color: #333; margin-top: 1mm;">
            IDENTIFIER / URL: /line/{{ line.slug }}
          </div>
          <div style="font-size: 10pt; color: #222; margin-top: 1mm;">
            LOKASI FISIK: <strong>{{ line.location || 'Area Produksi Pabrik' }}</strong>
          </div>
        </div>

        <!-- Kartu QR Code Utama A4 (Besar & Tajam) -->
        <div style="border: 2pt solid #000; padding: 6mm; margin-bottom: 6mm; border-radius: 2mm; display: flex; align-items: center; gap: 8mm;">
          <div style="border: 1pt solid #ccc; padding: 2mm; flex-shrink: 0; background: #fff;">
            <qrcode-vue 
              :value="targetUrl" 
              :size="155" 
              level="H" 
              render-as="svg" 
            />
          </div>
          <div style="flex: 1;">
            <div style="font-size: 13pt; font-weight: 900; color: #000; margin-bottom: 2mm;">
              PINDAI UNTUK LEMBAR DATA KESELAMATAN &amp; P3K
            </div>
            <p style="font-size: 9pt; color: #333; line-height: 1.4; margin-bottom: 3mm;">
              Gunakan kamera ponsel atau pemindai internal webapp untuk membuka katalog bahan kimia aktif di lini ini, simbol bahaya GHS, APD wajib, dan instruksi penanganan darurat kecelakaan kerja tanpa login.
            </p>
            <div style="font-size: 8pt; font-family: monospace; background: #eee; padding: 1.5mm 3mm; border: 0.5pt solid #bbb; display: inline-block;">
              Tautan Langsung: {{ targetUrl }}
            </div>
          </div>
        </div>

        <!-- Bagian Bawah A4: Grid Label Stiker Mini Siap Gunting (4 Buah) -->
        <div style="border-top: 1.5pt dashed #999; padding-top: 4mm; margin-top: 4mm;">
          <div style="font-size: 9pt; font-weight: bold; color: #444; margin-bottom: 3mm; display: flex; align-items: center; gap: 2mm;">
            <span>✂️ LABEL MINI SIAP GUNTING (50 &times; 30 mm) - DAPAT DITEMPELKAN PADA MESIN / STASIUN KERJA:</span>
          </div>
          <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 3mm;">
            <div 
              v-for="idx in 4" 
              :key="idx" 
              style="border: 1pt dashed #000; padding: 2mm; border-radius: 1mm; display: flex; justify-content: space-between; align-items: center; box-sizing: border-box; height: 28mm;"
            >
              <div style="flex: 1; padding-right: 2mm;">
                <div style="font-size: 6pt; font-weight: bold; margin-bottom: 0.5mm;">
                  <span style="background: #000; color: #fff; padding: 0.2mm 0.8mm;">MSDSIS</span> KESELAMATAN
                </div>
                <div style="font-size: 8pt; font-weight: 900; line-height: 1.1;">{{ line.name }}</div>
                <div style="font-size: 5.5pt; font-family: monospace; color: #333; font-weight: bold;">/line/{{ line.slug }}</div>
                <div style="font-size: 5pt; color: #555;">{{ line.location || 'Area Produksi' }}</div>
              </div>
              <div style="flex-shrink: 0;">
                <qrcode-vue :value="targetUrl" :size="58" level="H" render-as="svg" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
