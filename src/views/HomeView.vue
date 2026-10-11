<script setup>
import { ref, computed, onMounted, onUnmounted, onActivated } from 'vue';
import { useRouter } from 'vue-router';
import { msdsService, getLocalProductionLines, getLocalChemicals } from '../lib/supabase';
import { 
  QrCode, 
  Search, 
  ArrowRight, 
  Layers, 
  FileText, 
  PhoneCall,
  Printer,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  X,
  SlidersHorizontal,
  RotateCcw,
  Filter,
  Clock
} from 'lucide-vue-next';
import { isAdmin } from '../lib/auth';
import { GHS_DATA, GHS_LIST, getGhsInfo } from '../lib/ghs-data';
import CustomDropdown from '../components/CustomDropdown.vue';
import {
  rawSearch,
  searchQuery,
  isFilterOpen,
  sortOption,
  selectedAreas,
  selectedHazards,
  currentPage,
  resetAllFilters,
  clearAllSearchAndFilters
} from '../lib/filter-store';

defineOptions({
  name: 'HomeView'
});

const router = useRouter();

const lines = ref([]);
const chemicals = ref([]);
const loading = ref(true);

// Search State dengan Debounce
let debounceTimer = null;

const onSearchInput = (val) => {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    searchQuery.value = val;
    currentPage.value = 1; // Reset halaman ke 1 saat filter berubah
  }, 300);
};

const clearSearch = () => {
  if (debounceTimer) clearTimeout(debounceTimer);
  rawSearch.value = '';
  searchQuery.value = '';
  currentPage.value = 1;
};

const sortOptions = [
  { value: 'default', label: 'Default (Urutan Sistem)' },
  { value: 'name-asc', label: 'Nama: A - Z' },
  { value: 'name-desc', label: 'Nama: Z - A' },
  { value: 'chems-desc', label: 'Bahan Terbanyak' }
];

const availableHazards = GHS_LIST;

const availableAreas = computed(() => {
  const areas = new Set();
  lines.value.forEach(l => {
    if (l.location && l.location.trim()) {
      areas.add(l.location.trim());
    }
  });
  return Array.from(areas).sort();
});

const areaOptions = computed(() => {
  return availableAreas.value.map(area => {
    const count = lines.value.filter(l => (l.location || '').trim() === area).length;
    return {
      value: area,
      label: area,
      count: count
    };
  });
});

const hazardOptions = computed(() => {
  return GHS_LIST.map(h => ({
    value: h.key,
    label: h.name,
    svg: h.svg,
    badge: h.code
  }));
});

const activeFilterCount = computed(() => {
  let count = 0;
  if (sortOption.value !== 'default') count++;
  count += selectedAreas.value.length;
  count += selectedHazards.value.length;
  return count;
});

const resetFilters = () => {
  resetAllFilters();
};

const removeArea = (area) => {
  selectedAreas.value = selectedAreas.value.filter(a => a !== area);
  currentPage.value = 1;
};

const removeHazard = (hazardKey) => {
  selectedHazards.value = selectedHazards.value.filter(h => h !== hazardKey);
  currentPage.value = 1;
};

const getSortLabel = (val) => {
  const match = sortOptions.find(o => o.value === val);
  return match ? match.label : val;
};

const getHazardName = (key) => {
  return getGhsInfo(key)?.name || key;
};

const lineHasHazard = (line, hazardKey) => {
  if (!hazardKey) return true;
  let lineChems = [];
  if (Array.isArray(line.chemicals) && line.chemicals.length > 0 && typeof line.chemicals[0] === 'object') {
    lineChems = line.chemicals;
  } else if (Array.isArray(line.chemical_ids) && line.chemical_ids.length > 0) {
    lineChems = chemicals.value.filter(c => line.chemical_ids.includes(c.id));
  }
  const targetInfo = getGhsInfo(hazardKey);
  if (!targetInfo) return false;

  return lineChems.some(c => {
    if (!Array.isArray(c.ghs_symbols)) return false;
    return c.ghs_symbols.some(s => {
      const sInfo = getGhsInfo(s);
      return sInfo && sInfo.key === targetInfo.key;
    });
  });
};

// Pagination (12 Production Lines per Halaman)
const ITEMS_PER_PAGE = 12;

const loadDashboardData = async () => {
  // Preload instan dari cache lokal (offline-first, zero waiting)
  const cachedLines = getLocalProductionLines();
  const cachedChems = getLocalChemicals();
  if (Array.isArray(cachedLines) && cachedLines.length > 0) {
    lines.value = cachedLines;
    chemicals.value = cachedChems;
    loading.value = false;
  } else {
    loading.value = true;
  }

  try {
    const [lineRes, chemRes] = await Promise.all([
      msdsService.getAllLines(),
      msdsService.getAllChemicals()
    ]);
    if (lineRes.data) lines.value = lineRes.data;
    if (chemRes.data) chemicals.value = chemRes.data;
  } catch (err) {
    console.error('Error loading dashboard data:', err);
  } finally {
    loading.value = false;
  }
};

const filteredLines = computed(() => {
  let result = [...lines.value];

  // 1. Filter Search Query
  if (searchQuery.value.trim()) {
    const q = searchQuery.value.toLowerCase();
    result = result.filter(l => 
      l.name.toLowerCase().includes(q) || 
      l.slug.toLowerCase().includes(q) || 
      (l.location && l.location.toLowerCase().includes(q))
    );
  }

  // 2. Filter Area / Lokasi (Multi-select)
  if (selectedAreas.value && selectedAreas.value.length > 0) {
    result = result.filter(l => selectedAreas.value.includes((l.location || '').trim()));
  }

  // 3. Filter Hazard (GHS) (Multi-select: baris memiliki salah satu dari bahaya yang dipilih)
  if (selectedHazards.value && selectedHazards.value.length > 0) {
    result = result.filter(l => {
      return selectedHazards.value.some(hKey => lineHasHazard(l, hKey));
    });
  }

  // 4. Sort Nama / Bahan
  if (sortOption.value === 'name-asc') {
    result.sort((a, b) => a.name.localeCompare(b.name));
  } else if (sortOption.value === 'name-desc') {
    result.sort((a, b) => b.name.localeCompare(a.name));
  } else if (sortOption.value === 'chems-desc') {
    const getChemCount = (l) => Array.isArray(l.chemicals) ? l.chemicals.length : (l.chemical_ids ? l.chemical_ids.length : 0);
    result.sort((a, b) => getChemCount(b) - getChemCount(a));
  }

  return result;
});

const totalPages = computed(() => {
  return Math.ceil(filteredLines.value.length / ITEMS_PER_PAGE) || 1;
});

const paginatedLines = computed(() => {
  const start = (currentPage.value - 1) * ITEMS_PER_PAGE;
  return filteredLines.value.slice(start, start + ITEMS_PER_PAGE);
});

const visiblePages = computed(() => {
  const total = totalPages.value;
  const current = currentPage.value;
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages = [];
  if (current <= 3) {
    pages.push(1, 2, 3, 4, '...', total);
  } else if (current >= total - 2) {
    pages.push(1, '...', total - 3, total - 2, total - 1, total);
  } else {
    pages.push(1, '...', current - 1, current, current + 1, '...', total);
  }
  return pages;
});

const setPage = (page) => {
  if (page < 1 || page > totalPages.value) return;
  currentPage.value = page;
  if (typeof window !== 'undefined') {
    const listEl = document.getElementById('production-lines-list');
    if (listEl) {
      listEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
};

// State collapse untuk metrik operasional & emergency
const isStatsExpanded = ref(false);

const toggleStats = () => {
  isStatsExpanded.value = !isStatsExpanded.value;
  try {
    localStorage.setItem('msds_stats_expanded', String(isStatsExpanded.value));
  } catch (e) {}
};

// Format Waktu Terakhir Diedit / Diperbarui Lini Produksi
const getLineLastEditedTimestamp = (line) => {
  if (!line) return null;
  let latest = line.updated_at || line.created_at || null;

  // Jika line memiliki daftar bahan, periksa apakah ada bahan dengan tanggal revisi lebih baru
  if (Array.isArray(line.chemicals) && line.chemicals.length > 0) {
    line.chemicals.forEach(c => {
      const chemTime = c.updated_at || c.created_at;
      if (chemTime) {
        if (!latest || new Date(chemTime).getTime() > new Date(latest).getTime()) {
          latest = chemTime;
        }
      }
    });
  }
  return latest;
};

const formatLineLastEdited = (line) => {
  const ts = getLineLastEditedTimestamp(line);
  if (!ts) return '-';
  const date = new Date(ts);
  if (isNaN(date.getTime())) return '-';

  const datePart = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(date);
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${datePart}, ${hh}:${mm}`;
};

const getLineLastEditedTooltip = (line) => {
  const ts = getLineLastEditedTimestamp(line);
  if (!ts) return '';
  const date = new Date(ts);
  if (isNaN(date.getTime())) return '';

  const dateStr = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date);

  return `Terakhir diperbarui: ${dateStr}`;
};

onMounted(() => {
  const savedState = localStorage.getItem('msds_stats_expanded');
  if (savedState !== null) {
    isStatsExpanded.value = savedState === 'true';
  } else {
    // Default collapsed di mobile (< 768px), expanded di desktop (>= 768px)
    isStatsExpanded.value = typeof window !== 'undefined' && window.innerWidth >= 768;
  }
  loadDashboardData();
});

onActivated(() => {
  loadDashboardData();
});

onUnmounted(() => {
  if (debounceTimer) clearTimeout(debounceTimer);
});
</script>

<template>
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
    <!-- Top Action & Search Bar (Flat, Crisp, Data-First) -->
    <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#D0D7DE]">
      <div>
        <h1 class="text-xl font-bold text-[#1F2328] tracking-tight">
          Bagian Produksi
        </h1>
        <p class="text-xs text-[#656D76] mt-1">
          Daftar bagian produksi aktif saat ini.
        </p>
      </div>

      <!-- Action Controls -->
      <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
        <!-- Search Input & Filter Button Container (Berdampingan di Mobile & Desktop) -->
        <div class="flex items-center gap-2 w-full sm:w-auto">
          <!-- Search Input dengan Debounce & Reset -->
          <div class="relative flex-1 sm:w-[260px] md:w-[280px]">
            <Search class="w-4 h-4 text-[#656D76] absolute left-3.5 sm:left-3 top-1/2 -translate-y-1/2" />
            <input
              v-model="rawSearch"
              @input="onSearchInput($event.target.value)"
              type="text"
              placeholder="Cari bagian atau area..."
              class="w-full bg-[#FFFFFF] border border-[#D0D7DE] rounded-md pl-10 pr-9 py-2.5 sm:pl-9 sm:pr-8 sm:py-1.5 text-sm sm:text-xs text-[#1F2328] placeholder-[#656D76] focus:outline-none focus:border-[#24338A] transition-colors"
            />
            <button
              v-if="rawSearch"
              @click="clearSearch"
              type="button"
              class="absolute right-3 sm:right-2.5 top-1/2 -translate-y-1/2 text-[#656D76] hover:text-[#1F2328] transition-colors p-1"
              title="Hapus pencarian"
            >
              <X class="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            </button>
          </div>

          <!-- Tombol Filter (Tepat di Sebelah Kanan Search Bar) -->
          <button
            type="button"
            @click="isFilterOpen = !isFilterOpen"
            class="h-[42px] sm:h-[30px] px-3 sm:px-2.5 rounded-md flex items-center justify-center gap-1.5 transition-colors border text-xs font-medium flex-shrink-0"
            :class="activeFilterCount > 0 || isFilterOpen
              ? 'bg-[#EEF2FF] border-[#24338A] text-[#24338A] shadow-sm' 
              : 'bg-[#F6F8FA] hover:bg-[#EAEFF2] border-[#D0D7DE] text-[#1F2328]'"
            title="Filter Bagian Produksi"
          >
            <SlidersHorizontal class="w-4 h-4 sm:w-3.5 sm:h-3.5" :class="activeFilterCount > 0 ? 'text-[#24338A]' : 'text-[#656D76]'" />
            <span class="text-xs">Filter</span>
            <span 
              v-if="activeFilterCount > 0" 
              class="w-4 h-4 rounded-full bg-[#24338A] text-white text-[10px] font-bold flex items-center justify-center ml-0.5"
            >
              {{ activeFilterCount }}
            </span>
          </button>
        </div>

        <!-- Quick Scan QR Primary Button (ADF Blue) -->
        <router-link
          to="/scanner"
          class="hidden sm:inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#24338A] hover:bg-[#1B2773] text-[#FFFFFF] text-xs font-semibold transition-colors flex-shrink-0"
        >
          <QrCode class="w-3.5 h-3.5" />
          <span>Scan QR</span>
        </router-link>

        <!-- Secondary Button: Panel Admin -->
        <router-link
          v-if="isAdmin"
          to="/admin"
          class="hidden sm:inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] border border-[#D0D7DE] text-xs font-medium transition-colors flex-shrink-0"
        >
          <Printer class="w-3.5 h-3.5 text-[#24338A]" />
          <span>Print QR Code</span>
        </router-link>
      </div>
    </div>

    <!-- Panel Filter Popover (Nama, Area, Hazards) -->
    <div 
      v-if="isFilterOpen"
      class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-md p-4 space-y-4 shadow-md"
    >
      <div class="flex items-center justify-between pb-2 border-b border-[#D0D7DE]">
        <div class="flex items-center gap-2">
          <SlidersHorizontal class="w-4 h-4 text-[#24338A]" />
          <h3 class="text-xs font-bold text-[#1F2328] tracking-tight">Filter Bagian Produksi</h3>
        </div>

        <button
          v-if="activeFilterCount > 0"
          type="button"
          @click="resetFilters"
          class="text-[11px] text-[#656D76] hover:text-[#24338A] transition-colors flex items-center gap-1 font-mono"
        >
          <RotateCcw class="w-3 h-3" />
          <span>Reset Filter</span>
        </button>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-xs">
        <!-- 1. FILTER NAMA (SORTING) -->
        <CustomDropdown
          label="Urutkan Nama"
          v-model="sortOption"
          :options="sortOptions"
          placeholder="Default (Urutan Sistem)"
          @change="currentPage = 1"
        />

        <!-- 2. FILTER AREA (MULTI-SELECT) -->
        <CustomDropdown
          label="Area"
          v-model="selectedAreas"
          :options="areaOptions"
          :multiple="true"
          placeholder="Semua Area"
          itemNoun="Area"
          @change="currentPage = 1"
        />

        <!-- 3. FILTER HAZARDS (MULTI-SELECT) -->
        <CustomDropdown
          label="Piktogram Bahaya (Hazards)"
          v-model="selectedHazards"
          :options="hazardOptions"
          :multiple="true"
          placeholder="Semua Bahaya"
          itemNoun="Bahaya"
          @change="currentPage = 1"
        />
      </div>
    </div>

    <!-- Active Filter Tags / Badges -->
    <div v-if="activeFilterCount > 0" class="flex items-center gap-1.5 flex-wrap text-xs">
      <span class="text-[10px] text-[#656D76] font-mono mr-1">Filter Aktif:</span>

      <span 
        v-if="sortOption !== 'default'" 
        class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#F6F8FA] border border-[#D0D7DE] text-[11px] text-[#1F2328]"
      >
        <span>Urut: {{ getSortLabel(sortOption) }}</span>
        <button @click="sortOption = 'default'; currentPage = 1" class="text-[#656D76] hover:text-[#1F2328]" title="Hapus"><X class="w-3 h-3" /></button>
      </span>

      <span 
        v-for="area in selectedAreas" 
        :key="area"
        class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#F6F8FA] border border-[#D0D7DE] text-[11px] text-[#1F2328]"
      >
        <span>Area: {{ area }}</span>
        <button @click="removeArea(area)" class="text-[#656D76] hover:text-[#1F2328]" title="Hapus"><X class="w-3 h-3" /></button>
      </span>

      <span 
        v-for="hKey in selectedHazards" 
        :key="hKey"
        class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#F6F8FA] border border-[#D0D7DE] text-[11px] text-[#1F2328]"
      >
        <img v-if="getGhsInfo(hKey)?.svg" :src="getGhsInfo(hKey).svg" :alt="getGhsInfo(hKey).name" class="w-3.5 h-3.5 object-contain" />
        <span>{{ getGhsInfo(hKey)?.name || hKey }}</span>
        <button @click="removeHazard(hKey)" class="text-[#656D76] hover:text-[#1F2328]" title="Hapus"><X class="w-3 h-3" /></button>
      </span>

      <button 
        @click="resetFilters" 
        class="text-[11px] text-[#656D76] hover:text-[#24338A] font-mono transition-colors ml-1"
      >
        Reset Semua
      </button>
    </div>

    <!-- Metrik Operasional Ringkas (Collapsible) -->
    <div class="border border-[#D0D7DE] bg-[#FFFFFF] rounded-md overflow-hidden transition-colors shadow-sm">
      <button
        type="button"
        @click="toggleStats"
        class="w-full px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-[#F6F8FA] transition-colors focus:outline-none"
        :aria-expanded="isStatsExpanded"
      >
        <div class="flex items-center gap-2 flex-wrap">
          <span class="text-xs font-semibold text-[#1F2328] flex items-center gap-1.5">
            <span class="w-1.5 h-1.5 rounded-full bg-[#24338A]"></span>
            <span>Statistik &amp; Klinik ADIS</span>
          </span>
          <span class="text-[11px] font-mono text-[#656D76] bg-[#F6F8FA] border border-[#D0D7DE] px-2 py-0.5 rounded">
            {{ lines.length }} QR &bull; {{ chemicals.length }} Bahan Kimia
          </span>
        </div>

        <div class="flex items-center gap-1.5 text-xs text-[#656D76] flex-shrink-0 ml-2">
          <span class="text-[11px]">{{ isStatsExpanded ? 'Sembunyikan' : 'Tampilkan' }}</span>
          <ChevronUp v-if="isStatsExpanded" class="w-3.5 h-3.5 text-[#656D76]" />
          <ChevronDown v-else class="w-3.5 h-3.5 text-[#656D76]" />
        </div>
      </button>

      <!-- Panel Konten Kartu (Ditampilkan saat expanded) -->
      <div v-show="isStatsExpanded" class="p-3 border-t border-[#D0D7DE] bg-[#F6F8FA]">
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-md p-3.5">
            <div class="text-[11px] font-mono text-[#656D76] uppercase tracking-wider">QR Code Aktif</div>
            <div class="text-xl font-bold text-[#1F2328] mt-1">{{ lines.length }}</div>
          </div>

          <div class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-md p-3.5">
            <div class="text-[11px] font-mono text-[#656D76] uppercase tracking-wider">Total Bahan Kimia</div>
            <div class="text-xl font-bold text-[#1F2328] mt-1">{{ chemicals.length }} Bahan</div>
          </div>

          <div class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-md p-3.5">
            <div class="text-[11px] font-mono text-[#656D76] uppercase tracking-wider">Hotline Klinik ADIS</div>
            <div class="text-xl font-bold text-[#1F2328] mt-1">500</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Daftar Kartu Lini Produksi -->
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h2 id="production-lines-list" class="text-sm font-semibold text-[#1F2328] tracking-tight">
          QR Code Aktif
        </h2>
        <span class="text-xs text-[#656D76] font-mono">
          <template v-if="filteredLines.length > ITEMS_PER_PAGE">
            Menampilkan {{ ((currentPage - 1) * ITEMS_PER_PAGE) + 1 }}-{{ Math.min(currentPage * ITEMS_PER_PAGE, filteredLines.length) }} dari {{ filteredLines.length }} bagian
          </template>
          <template v-else>
            {{ filteredLines.length }} data ditampilkan
          </template>
        </span>
      </div>

      <!-- Loading State -->
      <div v-if="loading" class="py-12 text-center text-[#656D76]">
        <div class="inline-block w-6 h-6 border-2 border-[#24338A] border-t-transparent rounded-full animate-spin mb-2"></div>
        <p class="text-xs">Memuat data bagian produksi...</p>
      </div>

      <!-- Empty State -->
      <div v-else-if="filteredLines.length === 0" class="bg-[#FFFFFF] border border-[#D0D7DE] rounded-md p-8 text-center text-[#656D76] text-xs space-y-2.5 shadow-sm">
        <p>Tidak ditemukan bagian produksi yang sesuai dengan kriteria filter atau kata kunci saat ini.</p>
        <button
          v-if="activeFilterCount > 0 || rawSearch"
          @click="clearSearch(); resetFilters();"
          type="button"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] border border-[#D0D7DE] text-xs font-medium transition-colors"
        >
          <RotateCcw class="w-3.5 h-3.5 text-[#24338A]" />
          <span>Reset Filter &amp; Pencarian</span>
        </button>
      </div>

      <!-- Grid Lini Produksi (Seluruh Card Bisa Diklik Langsung) -->
      <div v-else class="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
        <router-link
          v-for="line in paginatedLines"
          :key="line.id"
          :to="`/line/${line.slug}`"
          class="group bg-[#FFFFFF] hover:border-[#8C959F] border border-[#D0D7DE] rounded-md p-3 sm:p-4 flex flex-col justify-between transition-all cursor-pointer text-left block shadow-sm"
        >
          <div>
            <div class="flex items-center justify-between gap-1 mb-2">
              <span class="text-[9px] sm:text-[10px] font-mono text-[#656D76] bg-[#F6F8FA] border border-[#D0D7DE] px-1.5 py-0.5 rounded truncate max-w-[70px] sm:max-w-[100px]">
                {{ line.slug }}
              </span>
              <span class="text-[10px] sm:text-[11px] text-[#656D76] flex items-center gap-1 font-mono flex-shrink-0">
                <Layers class="w-3 h-3 text-[#656D76]" />
                <span>{{ line.chemicals ? line.chemicals.length : (line.chemical_ids ? line.chemical_ids.length : 0) }}<span class="hidden sm:inline"> Bahan</span></span>
              </span>
            </div>

            <h3 class="text-sm sm:text-base font-bold text-[#1F2328] line-clamp-1 transition-colors group-hover:text-[#24338A]">
              {{ line.name }}
            </h3>

            <p class="text-[11px] sm:text-xs text-[#656D76] mt-1 line-clamp-1">
              {{ line.location || 'Area Produksi' }}
            </p>
          </div>

          <div class="pt-2.5 sm:pt-3 mt-3 sm:mt-4 border-t border-[#D0D7DE] flex items-center justify-between gap-1">
            <span 
              class="text-[10px] sm:text-[11px] text-[#656D76] font-mono flex items-center gap-1 truncate"
              :title="getLineLastEditedTooltip(line)"
            >
              <Clock class="w-3 h-3 text-[#656D76] flex-shrink-0" />
              <span class="truncate">
                <span class="hidden sm:inline">Diperbarui </span>{{ formatLineLastEdited(line) }}
              </span>
            </span>
            <span
              class="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded bg-[#F6F8FA] group-hover:bg-[#EAEFF2] border border-[#D0D7DE] group-hover:border-[#8C959F] text-xs font-medium text-[#1F2328] transition-colors flex-shrink-0"
            >
              <span>Buka</span>
              <ArrowRight class="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
            </span>
          </div>
        </router-link>
      </div>

      <!-- Pagination Controls (Per 12 Production Lines) -->
      <div 
        v-if="filteredLines.length > ITEMS_PER_PAGE" 
        class="pt-4 border-t border-[#D0D7DE] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs"
      >
        <div class="text-[11px] font-mono text-[#656D76]">
          Halaman <span class="text-[#1F2328] font-semibold">{{ currentPage }}</span> dari <span class="text-[#1F2328] font-semibold">{{ totalPages }}</span>
        </div>

        <div class="flex items-center gap-1.5">
          <!-- Tombol Prev -->
          <button
            type="button"
            @click="setPage(currentPage - 1)"
            :disabled="currentPage === 1"
            class="px-2.5 py-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] border border-[#D0D7DE] disabled:opacity-40 disabled:hover:bg-[#F6F8FA] disabled:hover:text-[#1F2328] disabled:cursor-not-allowed transition-colors flex items-center gap-1 text-xs"
            title="Halaman Sebelumnya"
          >
            <ChevronLeft class="w-3.5 h-3.5" />
            <span class="hidden sm:inline">Sebelumnya</span>
          </button>

          <!-- Nomor Halaman -->
          <div class="flex items-center gap-1">
            <button
              v-for="(p, idx) in visiblePages"
              :key="idx"
              type="button"
              @click="typeof p === 'number' && setPage(p)"
              :disabled="typeof p !== 'number'"
              class="min-w-[32px] h-8 px-2 rounded-md text-xs font-mono transition-colors flex items-center justify-center border"
              :class="p === currentPage 
                ? 'bg-[#24338A] border-[#24338A] text-white font-bold' 
                : typeof p === 'number'
                  ? 'bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] border-[#D0D7DE]'
                  : 'bg-transparent border-transparent text-[#656D76] cursor-default'"
            >
              {{ p }}
            </button>
          </div>

          <!-- Tombol Next -->
          <button
            type="button"
            @click="setPage(currentPage + 1)"
            :disabled="currentPage === totalPages"
            class="px-2.5 py-1.5 rounded-md bg-[#F6F8FA] hover:bg-[#EAEFF2] text-[#1F2328] border border-[#D0D7DE] disabled:opacity-40 disabled:hover:bg-[#F6F8FA] disabled:hover:text-[#1F2328] disabled:cursor-not-allowed transition-colors flex items-center gap-1 text-xs"
            title="Halaman Selanjutnya"
          >
            <span class="hidden sm:inline">Selanjutnya</span>
            <ChevronRight class="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
