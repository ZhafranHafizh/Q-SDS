import { ref, watch } from 'vue';

const STORAGE_KEY = 'msds_dashboard_filter_state';

// Muat state yang tersimpan di sessionStorage jika ada (agar tetap bertahan saat refresh maupun back)
const loadSavedState = () => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    console.warn('Gagal membaca filter state dari sessionStorage:', e);
    return null;
  }
};

const saved = loadSavedState() || {};

// Module-level reactive singleton state (tidak terhapus saat unmount/pindah rute SPA)
export const rawSearch = ref(saved.rawSearch || '');
export const searchQuery = ref(saved.searchQuery || '');
export const isFilterOpen = ref(saved.isFilterOpen !== undefined ? saved.isFilterOpen : false);
export const sortOption = ref(saved.sortOption || 'default');
export const selectedAreas = ref(Array.isArray(saved.selectedAreas) ? saved.selectedAreas : []);
export const selectedHazards = ref(Array.isArray(saved.selectedHazards) ? saved.selectedHazards : []);
export const currentPage = ref(typeof saved.currentPage === 'number' ? saved.currentPage : 1);
export const isStatsExpanded = ref(saved.isStatsExpanded !== undefined ? saved.isStatsExpanded : false);

// Sinkronisasi otomatis ke sessionStorage setiap kali ada filter yang berubah
if (typeof window !== 'undefined') {
  const saveState = () => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
        rawSearch: rawSearch.value,
        searchQuery: searchQuery.value,
        isFilterOpen: isFilterOpen.value,
        sortOption: sortOption.value,
        selectedAreas: selectedAreas.value,
        selectedHazards: selectedHazards.value,
        currentPage: currentPage.value,
        isStatsExpanded: isStatsExpanded.value
      }));
    } catch (e) {
      console.warn('Gagal menyimpan filter state ke sessionStorage:', e);
    }
  };

  watch(
    [rawSearch, searchQuery, isFilterOpen, sortOption, selectedAreas, selectedHazards, currentPage, isStatsExpanded],
    saveState,
    { deep: true }
  );
}

// Helper untuk reset filter
export const resetAllFilters = () => {
  sortOption.value = 'default';
  selectedAreas.value = [];
  selectedHazards.value = [];
  currentPage.value = 1;
};

export const clearAllSearchAndFilters = () => {
  rawSearch.value = '';
  searchQuery.value = '';
  resetAllFilters();
};
