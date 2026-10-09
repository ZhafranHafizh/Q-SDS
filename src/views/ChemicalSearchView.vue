<script setup>
import { ref, computed, onMounted, nextTick, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { 
  Search, 
  ArrowLeft, 
  X, 
  AlertOctagon, 
  FileText, 
  Layers, 
  Info, 
  Sparkles,
  ExternalLink,
  ChevronRight
} from 'lucide-vue-next';
import { msdsService, getLocalChemicals, getLocalProductionLines } from '../lib/supabase';
import { GHS_DATA } from '../lib/ghs-data';
import { PPE_DATA } from '../lib/ppe-data';
import GhsBadge from '../components/GhsBadge.vue';
import PpeBadge from '../components/PpeBadge.vue';
import FirstAidModal from '../components/FirstAidModal.vue';
import InlinePdfViewer from '../components/InlinePdfViewer.vue';

const route = useRoute();
const router = useRouter();

// Input search state
const searchInputRef = ref(null);
const rawQuery = ref('');
const searchQuery = ref('');
let debounceTimer = null;

// Catalog Data
const chemicals = ref([]);
const lines = ref([]);
const loading = ref(true);

// Modals
const isFirstAidOpen = ref(false);
const selectedChemicalForFirstAid = ref(null);

const isPdfViewerOpen = ref(false);
const selectedChemicalForPdf = ref(null);

// Popular suggestion keywords
const quickSuggestions = [
  'Primer',
  'Adhesive',
  'Cleaner',
  'Hardener',
  'Mudah Menyala',
  'Korosif',
  'Sarung Tangan',
  'Respirator'
];

const loadData = async () => {
  // Preload instan dari cache offline
  const cachedChems = getLocalChemicals();
  const cachedLines = getLocalProductionLines();
  if (Array.isArray(cachedChems) && cachedChems.length > 0) {
    chemicals.value = cachedChems;
    lines.value = cachedLines;
    loading.value = false;
  } else {
    loading.value = true;
  }

  try {
    const [chemRes, lineRes] = await Promise.all([
      msdsService.getAllChemicals(),
      msdsService.getAllLines()
    ]);
    if (chemRes.data) chemicals.value = chemRes.data;
    if (lineRes.data) lines.value = lineRes.data;
  } catch (err) {
    console.warn('Error loading catalog for search:', err);
  } finally {
    loading.value = false;
  }
};

const onSearchInput = (e) => {
  const val = e.target.value;
  rawQuery.value = val;
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    searchQuery.value = val.trim();
  }, 150);
};

const clearSearch = () => {
  if (debounceTimer) clearTimeout(debounceTimer);
  rawQuery.value = '';
  searchQuery.value = '';
  nextTick(() => {
    searchInputRef.value?.focus();
  });
};

const applySuggestion = (keyword) => {
  rawQuery.value = keyword;
  searchQuery.value = keyword;
  nextTick(() => {
    searchInputRef.value?.focus();
  });
};

const goBack = () => {
  if (window.history.length > 1) {
    router.back();
  } else {
    router.push('/');
  }
};

// Pemetaan Lini Produksi yang menggunakan bahan tertentu
const getLinesForChemical = (chemicalId) => {
  if (!chemicalId || !Array.isArray(lines.value)) return [];
  return lines.value.filter(line => {
    if (Array.isArray(line.chemicals) && line.chemicals.some(c => c.id === chemicalId)) {
      return true;
    }
    if (Array.isArray(line.chemical_ids) && line.chemical_ids.includes(chemicalId)) {
      return true;
    }
    return false;
  });
};

// Filtered chemicals based on search query
const filteredChemicals = computed(() => {
  const q = searchQuery.value.toLowerCase().trim();
  if (!q) return [];

  const terms = q.split(/\s+/).filter(Boolean);

  return chemicals.value.filter(chem => {
    const name = (chem.name || '').toLowerCase();
    const code = (chem.code || '').toLowerCase();
    const category = (chem.category || '').toLowerCase();
    
    // GHS names & codes
    const ghsTexts = Array.isArray(chem.ghs_symbols) 
      ? chem.ghs_symbols.map(s => {
          const sLower = String(s).toLowerCase();
          const info = GHS_DATA[sLower];
          return `${sLower} ${info?.name || ''} ${info?.code || ''}`.toLowerCase();
        }).join(' ')
      : '';

    // PPE names
    const ppeTexts = Array.isArray(chem.ppe_required)
      ? chem.ppe_required.map(p => {
          const pLower = String(p).toLowerCase();
          const info = PPE_DATA[pLower];
          return `${pLower} ${info?.name || ''} ${info?.category || ''}`.toLowerCase();
        }).join(' ')
      : '';

    // Lines that use this chemical
    const lineTexts = getLinesForChemical(chem.id).map(l => `${l.name} ${l.location || ''}`).join(' ').toLowerCase();

    const fullSearchableText = `${name} ${code} ${category} ${ghsTexts} ${ppeTexts} ${lineTexts}`;

    // Setiap kata dalam query harus cocok
    return terms.every(term => fullSearchableText.includes(term));
  });
});

const openFirstAidModal = (chemical) => {
  selectedChemicalForFirstAid.value = chemical;
  isFirstAidOpen.value = true;
};

const openPdfViewer = (chemical) => {
  selectedChemicalForPdf.value = chemical;
  isPdfViewerOpen.value = true;
};

const goToChemicalDetail = (chemicalId) => {
  if (chemicalId) {
    router.push(`/chemical/${chemicalId}`);
  }
};

onMounted(() => {
  loadData();

  // Inisialisasi dari query URL jika ada (misal /search?q=texxol)
  if (route.query.q) {
    rawQuery.value = String(route.query.q);
    searchQuery.value = String(route.query.q).trim();
  }

  // Auto focus ke search bar
  nextTick(() => {
    searchInputRef.value?.focus();
  });
});

// Pantau jika ada perubahan query di URL saat berpindah dari notifikasi
watch(() => route.query.q, (newQ) => {
  if (typeof newQ === 'string') {
    rawQuery.value = newQ;
    searchQuery.value = newQ.trim();
  }
});
</script>

<template>
  <div class="min-h-[85vh] max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-6">
    <!-- Top Bar: Tombol Kembali & Search Input -->
    <div class="sticky top-14 z-30 bg-[#000000]/95 backdrop-none py-2 -mx-4 px-4 sm:mx-0 sm:px-0 border-b border-[#262626]">
      <div class="flex items-center gap-2.5 sm:gap-3">
        <!-- Tombol Kembali -->
        <button
          @click="goBack"
          type="button"
          class="inline-flex items-center justify-center w-10 h-10 rounded-md bg-[#111111] hover:bg-[#222222] border border-[#262626] text-[#E5E5E5] hover:text-white transition-colors flex-shrink-0"
          title="Kembali"
        >
          <ArrowLeft class="w-4 h-4" />
        </button>

        <!-- Search Bar Utama -->
        <div class="relative flex-1 flex items-center">
          <div class="absolute left-3.5 pointer-events-none text-[#888888]">
            <Search class="w-4 h-4" />
          </div>

          <input
            ref="searchInputRef"
            type="text"
            :value="rawQuery"
            @input="onSearchInput"
            placeholder="Cari bahan kimia (nama, kode, APD, kategori)..."
            class="w-full bg-[#000000] border border-[#262626] focus:border-[#E9543B] focus:ring-1 focus:ring-[#E9543B]/30 rounded-md pl-10 pr-9 py-2.5 text-xs sm:text-sm text-white placeholder-[#777777] focus:outline-none transition-all shadow-inner"
          />

          <!-- Tombol Hapus Query (X) -->
          <button
            v-if="rawQuery"
            @click="clearSearch"
            type="button"
            class="absolute right-2.5 p-1 text-[#888888] hover:text-white transition-colors"
            title="Bersihkan"
          >
            <X class="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>

    <!-- STATE 1: BLANK / INITIAL STATE (Keyword belum dimasukkan) -->
    <div 
      v-if="!searchQuery" 
      class="py-12 sm:py-20 flex flex-col items-center justify-center text-center px-4 space-y-6"
    >
      <div class="w-14 h-14 rounded-full bg-[#111111] border border-[#262626] flex items-center justify-center text-[#888888]">
        <Search class="w-6 h-6 text-[#E9543B]" />
      </div>

      <div class="max-w-md space-y-1.5">
        <h2 class="text-base sm:text-lg font-bold text-white tracking-tight">
          Cari Lembar Keselamatan (ADIS Q-SDS)
        </h2>
        <p class="text-xs sm:text-sm text-[#888888] leading-relaxed">
          Ketik nama bahan kimia dagang, kode produk, kategori, atau jenis APD untuk menampilkan ringkasan keselamatan dan dokumen ADIS Q-SDS.
        </p>
      </div>

      <!-- Quick Suggestion Tags -->
      <div class="pt-2 max-w-lg">
        <div class="text-[11px] font-mono text-[#888888] mb-2.5 uppercase tracking-wider">
          Pencarian Cepat
        </div>
        <div class="flex flex-wrap items-center justify-center gap-1.5">
          <button
            v-for="kw in quickSuggestions"
            :key="kw"
            @click="applySuggestion(kw)"
            type="button"
            class="px-2.5 py-1 rounded bg-[#111111] hover:bg-[#1A1A1A] border border-[#262626] hover:border-[#404040] text-[11px] text-[#E5E5E5] transition-colors"
          >
            {{ kw }}
          </button>
        </div>
      </div>
    </div>

    <!-- STATE 2: HASIL PENCARIAN (Ketika ada keyword) -->
    <div v-else class="space-y-4">
      <!-- Hasil Ringkasan Header -->
      <div class="flex items-center justify-between border-b border-[#262626] pb-3">
        <div class="text-xs text-[#888888]">
          Menampilkan <span class="text-white font-bold">{{ filteredChemicals.length }}</span> bahan kimia untuk kata kunci <span class="text-[#E9543B] font-mono font-medium">"{{ searchQuery }}"</span>
        </div>
        <button
          @click="clearSearch"
          type="button"
          class="text-xs text-[#888888] hover:text-[#E9543B] transition-colors font-mono"
        >
          Bersihkan
        </button>
      </div>

      <!-- STATE 2A: TIDAK DITEMUKAN HASIL -->
      <div 
        v-if="filteredChemicals.length === 0" 
        class="bg-[#111111] border border-[#262626] rounded-md p-8 sm:p-12 text-center text-[#888888] space-y-3"
      >
        <Info class="w-8 h-8 mx-auto text-[#888888]" />
        <div class="space-y-1">
          <p class="font-bold text-sm text-white">Tidak ada bahan kimia yang cocok</p>
          <p class="text-xs text-[#888888] max-w-md mx-auto">
            Tidak ditemukan bahan kimia dengan kata kunci "{{ searchQuery }}". Coba gunakan istilah umum, kode material, atau kategori bahan.
          </p>
        </div>
        <button
          @click="clearSearch"
          type="button"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] border border-[#262626] text-white text-xs font-medium transition-colors"
        >
          <X class="w-3.5 h-3.5" />
          <span>Hapus Kata Kunci</span>
        </button>
      </div>

      <!-- STATE 2B: GRID CARD BAHAN KIMIA (Compact & Sleek di Mobile) -->
      <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3.5">
        <div 
          v-for="chemical in filteredChemicals" 
          :key="chemical.id"
          @click="goToChemicalDetail(chemical.id)"
          class="bg-[#111111] border border-[#262626] hover:border-[#404040] rounded-md p-3 sm:p-4 flex flex-col justify-between transition-colors relative group cursor-pointer"
        >
          <!-- Info Bahan Utama -->
          <div class="space-y-2 sm:space-y-2.5">
            <!-- Badges & Title -->
            <div>
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="text-[9px] sm:text-[10px] font-mono text-[#888888] bg-[#1A1A1A] border border-[#262626] px-1.5 py-0.5 rounded">
                  {{ chemical.code }}
                </span>
                <span class="text-[10px] sm:text-[11px] text-[#888888] truncate">
                  {{ chemical.category || 'Material' }}
                </span>
                <span 
                  v-if="chemical.raw_sds"
                  class="text-[9px] sm:text-[10px] font-mono text-[#E9543B] bg-[#E9543B]/10 border border-[#E9543B]/30 px-1.5 py-0.5 rounded"
                >
                  Raw Vendor
                </span>
              </div>
              <h3 class="text-sm sm:text-base font-bold text-[#FFFFFF] group-hover:text-[#E9543B] transition-colors mt-1 leading-snug flex items-center justify-between">
                <span>{{ chemical.name }}</span>
                <ChevronRight class="w-3.5 h-3.5 text-[#666666] group-hover:text-[#E9543B] group-hover:translate-x-0.5 transition-all flex-shrink-0" />
              </h3>
            </div>

            <!-- Simbol Bahaya GHS (Compact) -->
            <div>
              <div class="text-[9px] sm:text-[10px] font-mono uppercase text-[#888888] mb-1">
                Piktogram Bahaya
              </div>
              <div class="flex flex-wrap gap-1">
                <template v-if="chemical.ghs_symbols && chemical.ghs_symbols.length > 0">
                  <GhsBadge 
                    v-for="sym in chemical.ghs_symbols" 
                    :key="sym" 
                    :symbol-key="sym"
                    size="compact"
                  />
                </template>
                <span v-else class="text-[10px] text-[#888888] italic">Tidak ada catatan bahaya spesifik</span>
              </div>
            </div>

            <!-- APD Wajib (Compact) -->
            <div>
              <div class="text-[9px] sm:text-[10px] font-mono uppercase text-[#888888] mb-1">
                APD Wajib
              </div>
              <div class="flex flex-wrap gap-1">
                <template v-if="chemical.ppe_required && chemical.ppe_required.length > 0">
                  <PpeBadge 
                    v-for="ppe in chemical.ppe_required" 
                    :key="ppe" 
                    :ppe-key="ppe" 
                    size="compact"
                  />
                </template>
                <span v-else class="text-[10px] text-[#888888] italic">Gunakan APD standar</span>
              </div>
            </div>

            <!-- Bagian Produksi yang Menggunakan Bahan Ini (Inline Bar) -->
            <div class="pt-2 border-t border-[#1C1C1C] flex items-center gap-1.5 flex-wrap">
              <div class="text-[9px] sm:text-[10px] font-mono uppercase text-[#888888] flex items-center gap-1 flex-shrink-0">
                <Layers class="w-3 h-3 text-[#888888]" />
                <span>Bagian:</span>
              </div>
              <div class="flex flex-wrap gap-1 items-center">
                <template v-if="getLinesForChemical(chemical.id).length > 0">
                  <router-link
                    v-for="line in getLinesForChemical(chemical.id)"
                    :key="line.id"
                    :to="`/line/${line.slug}`"
                    @click.stop
                    class="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-mono text-[#CCCCCC] hover:text-white bg-[#0A0A0A] hover:bg-[#1A1A1A] border border-[#262626] px-1.5 py-0.5 rounded transition-colors"
                  >
                    <span>{{ line.name }}</span>
                    <ChevronRight class="w-2.5 h-2.5 text-[#888888]" />
                  </router-link>
                </template>
                <span v-else class="text-[10px] text-[#777777] italic">
                  Belum dipetakan ke bagian kerja
                </span>
              </div>
            </div>
          </div>

          <!-- Aksi Cepat: P3K Darurat & Lihat Dokumen (Compact di Mobile) -->
          <div class="pt-2.5 mt-2.5 border-t border-[#262626] flex items-center gap-2">
            <button 
              @click.stop="openFirstAidModal(chemical)"
              type="button"
              class="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md bg-[#E9543B] hover:bg-[#D8432A] text-white text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer"
            >
              <AlertOctagon class="w-3.5 h-3.5" />
              <span>P3K Darurat</span>
            </button>

            <button 
              @click.stop="openPdfViewer(chemical)"
              type="button"
              class="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md bg-[#1A1A1A] hover:bg-[#222222] border border-[#262626] text-[#E5E5E5] hover:text-[#FFFFFF] text-[11px] sm:text-xs font-medium transition-colors cursor-pointer"
            >
              <FileText class="w-3.5 h-3.5 text-[#888888]" />
              <span>Lihat Dokumen</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- MODAL P3K DARURAT -->
    <FirstAidModal 
      :is-open="isFirstAidOpen"
      :chemical="selectedChemicalForFirstAid"
      @close="isFirstAidOpen = false"
    />

    <!-- MODAL LIHAT DOKUMEN PDF (OFFLINE-CAPABLE INLINE VIEWER) -->
    <InlinePdfViewer
      v-if="selectedChemicalForPdf"
      :is-open="isPdfViewerOpen"
      :chemical="selectedChemicalForPdf"
      :pdf-url="selectedChemicalForPdf.pdf_url || ''"
      :title="`ADIS Q-SDS: ${selectedChemicalForPdf.name} (${selectedChemicalForPdf.code})`"
      @close="isPdfViewerOpen = false"
    />
  </div>
</template>
