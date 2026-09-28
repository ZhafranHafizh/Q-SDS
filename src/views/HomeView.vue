<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { msdsService, getLocalProductionLines, getLocalChemicals } from '../lib/supabase';
import { 
  QrCode, 
  Search, 
  ArrowRight, 
  Layers, 
  FileText, 
  PhoneCall,
  Printer
} from 'lucide-vue-next';
import { isAdmin } from '../lib/auth';

const router = useRouter();

const lines = ref([]);
const chemicals = ref([]);
const loading = ref(true);
const searchQuery = ref('');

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
  if (!searchQuery.value.trim()) return lines.value;
  const q = searchQuery.value.toLowerCase();
  return lines.value.filter(l => 
    l.name.toLowerCase().includes(q) || 
    l.slug.toLowerCase().includes(q) || 
    (l.location && l.location.toLowerCase().includes(q))
  );
});

onMounted(() => {
  loadDashboardData();
});
</script>

<template>
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
    <!-- Top Action & Search Bar (Flat, Crisp, Data-First) -->
    <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#262626]">
      <div>
        <h1 class="text-xl font-bold text-[#FFFFFF] tracking-tight">
          Production Lines
        </h1>
        <p class="text-xs text-[#E5E5E5] mt-1">
          Daftar production line aktif saat ini.
        </p>
      </div>

      <!-- Action Controls -->
      <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <!-- Search Input -->
        <div class="relative min-w-[240px]">
          <Search class="w-4 h-4 text-[#888888] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Cari line atau lokasi..."
            class="w-full bg-[#000000] border border-[#262626] rounded-md pl-9 pr-3 py-1.5 text-xs text-[#FFFFFF] placeholder-[#888888] focus:outline-none focus:border-[#E9543B] transition-colors"
          />
        </div>

        <!-- Quick Scan QR Primary Button -->
        <router-link
          to="/scanner"
          class="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#E9543B] hover:bg-[#D8432A] text-[#FFFFFF] text-xs font-semibold transition-colors"
        >
          <QrCode class="w-3.5 h-3.5" />
          <span>Scan QR</span>
        </router-link>

        <!-- Secondary Button: Panel Admin -->
        <router-link
          v-if="isAdmin"
          to="/admin"
          class="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-[#111111] hover:bg-[#222222] text-[#E5E5E5] hover:text-[#FFFFFF] border border-[#262626] text-xs font-medium transition-colors"
        >
          <Printer class="w-3.5 h-3.5" />
          <span>Cetak Label</span>
        </router-link>
      </div>
    </div>

    <!-- Metrik Operasional Ringkas (GitHub Dark Card Style) -->
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div class="bg-[#111111] border border-[#262626] rounded-md p-3.5">
        <div class="text-[11px] font-mono text-[#888888] uppercase tracking-wider">Production Lines Aktif</div>
        <div class="text-xl font-bold text-[#FFFFFF] mt-1">{{ lines.length }}</div>
      </div>

      <div class="bg-[#111111] border border-[#262626] rounded-md p-3.5">
        <div class="text-[11px] font-mono text-[#888888] uppercase tracking-wider">Total Bahan Kimia</div>
        <div class="text-xl font-bold text-[#FFFFFF] mt-1">{{ chemicals.length }} Bahan</div>
      </div>

      <div class="bg-[#111111] border border-[#262626] rounded-md p-3.5">
        <div class="text-[11px] font-mono text-[#888888] uppercase tracking-wider">Emergency</div>
        <div class="text-xl font-bold text-[#FFFFFF] mt-1">119 (Ambulance) / 113 (Pemadam)</div>
      </div>
    </div>

    <!-- Daftar Kartu Lini Produksi -->
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-semibold text-[#FFFFFF] tracking-tight">
          Production Lines
        </h2>
        <span class="text-xs text-[#888888] font-mono">
          {{ filteredLines.length }} data ditampilkan
        </span>
      </div>

      <!-- Loading State -->
      <div v-if="loading" class="py-12 text-center text-[#888888]">
        <div class="inline-block w-6 h-6 border-2 border-[#E9543B] border-t-transparent rounded-full animate-spin mb-2"></div>
        <p class="text-xs">Memuat data production line...</p>
      </div>

      <!-- Empty State -->
      <div v-else-if="filteredLines.length === 0" class="bg-[#111111] border border-[#262626] rounded-md p-8 text-center text-[#888888] text-xs">
        Tidak ditemukan production line yang sesuai dengan kata kunci "{{ searchQuery }}".
      </div>

      <!-- Grid Lini Produksi -->
      <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        <div
          v-for="line in filteredLines"
          :key="line.id"
          class="bg-[#111111] border border-[#262626] hover:border-[#404040] rounded-md p-4 flex flex-col justify-between transition-colors"
        >
          <div>
            <div class="flex items-center justify-between gap-2 mb-2">
              <span class="text-[10px] font-mono text-[#888888] bg-[#1A1A1A] border border-[#262626] px-1.5 py-0.5 rounded">
                {{ line.slug }}
              </span>
              <span class="text-[11px] text-[#E5E5E5] flex items-center gap-1 font-mono">
                <Layers class="w-3 h-3 text-[#888888]" />
                {{ line.chemicals ? line.chemicals.length : (line.chemical_ids ? line.chemical_ids.length : 0) }} Bahan
              </span>
            </div>

            <h3 class="text-base font-bold text-[#FFFFFF]">
              {{ line.name }}
            </h3>

            <p class="text-xs text-[#E5E5E5] mt-1 line-clamp-1">
              {{ line.location || 'Area Produksi' }}
            </p>
          </div>

          <div class="pt-3 mt-4 border-t border-[#262626] flex items-center justify-between">
            <span class="text-[11px] text-[#888888] font-mono">Safety Data Sheet</span>
            <router-link
              :to="`/line/${line.slug}`"
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#1A1A1A] hover:bg-[#222222] border border-[#262626] text-xs font-medium text-[#E5E5E5] hover:text-[#FFFFFF] transition-colors"
            >
              <span>Buka</span>
              <ArrowRight class="w-3 h-3" />
            </router-link>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
