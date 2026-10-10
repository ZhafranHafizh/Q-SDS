// GHS (Globally Harmonized System) Metadata - GitHub Light / ADF Blue Standard
import { reactive } from 'vue';

const DEFAULT_GHS_DATA = {
  flammable: {
    key: 'flammable',
    name: 'Mudah Menyala',
    code: 'GHS02',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]',
    accentColor: '#24338A',
    description: 'Cairan atau uap mudah menyala. Jauhkan dari sumber panas dan percikan api.',
    symbol: '🔥'
  },
  toxic: {
    key: 'toxic',
    name: 'Toksisitas Akut',
    code: 'GHS06',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]',
    accentColor: '#24338A',
    description: 'Berbahaya jika terhirup, tertelan, atau kontak langsung dengan kulit.',
    symbol: '☠️'
  },
  health_hazard: {
    key: 'health_hazard',
    name: 'Bahaya Kesehatan',
    code: 'GHS08',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]',
    accentColor: '#24338A',
    description: 'Dapat menyebabkan sensitisasi pernapasan atau kerusakan organ.',
    symbol: '⚕️'
  },
  corrosive: {
    key: 'corrosive',
    name: 'Korosif',
    code: 'GHS05',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]',
    accentColor: '#24338A',
    description: 'Menimbulkan luka bakar kimiawi pada kulit dan kerusakan kornea mata.',
    symbol: '🧪'
  },
  irritant: {
    key: 'irritant',
    name: 'Iritasi',
    code: 'GHS07',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]',
    accentColor: '#24338A',
    description: 'Menimbulkan iritasi kulit, mata berair, atau gangguan pernapasan ringan.',
    symbol: '⚠️'
  },
  environmental: {
    key: 'environmental',
    name: 'Bahaya Lingkungan',
    code: 'GHS09',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]',
    accentColor: '#656D76',
    description: 'Beracun bagi lingkungan perairan dengan dampak jangka panjang.',
    symbol: '🐟'
  },
  explosive: {
    key: 'explosive',
    name: 'Mudah Meledak (Eksplosif)',
    code: 'GHS01',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]',
    accentColor: '#24338A',
    description: 'Bahan kimia atau campuran peledak yang tidak stabil.',
    symbol: '💥'
  },
  oxidizing: {
    key: 'oxidizing',
    name: 'Pengoksidasi (Oksidator)',
    code: 'GHS03',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]',
    accentColor: '#24338A',
    description: 'Zat padat, cair, atau gas pengoksidasi pemicu pembakaran.',
    symbol: '⭕'
  },
  compressed_gas: {
    key: 'compressed_gas',
    name: 'Gas Bertekanan',
    code: 'GHS04',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]',
    accentColor: '#656D76',
    description: 'Gas dalam tabung bertekanan tinggi.',
    symbol: '🛢️'
  }
};

const STORAGE_KEY_GHS = 'qsds_custom_ghs';

function loadSavedCustomGhs() {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY_GHS);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    console.error('Gagal membaca custom GHS dari penyimpanan lokal:', e);
    return {};
  }
}

// Reactive store untuk seluruh opsi GHS (bawaan + kustom)
export const GHS_DATA = reactive({
  ...DEFAULT_GHS_DATA,
  ...loadSavedCustomGhs()
});

/**
 * Tambah opsi piktogram bahaya GHS kustom baru
 */
export function addCustomGhs({ name, code, description, symbol }) {
  if (!name || !name.trim()) return null;
  const cleanName = name.trim();
  
  // Format key unik
  const baseKey = cleanName.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 24);
  const key = GHS_DATA[baseKey] && !GHS_DATA[baseKey].isCustom
    ? `custom_${baseKey}_${Date.now().toString(36)}`
    : (baseKey || `custom_ghs_${Date.now().toString(36)}`);

  const newItem = {
    key,
    name: cleanName,
    code: (code && code.trim()) ? code.trim().toUpperCase() : 'GHS',
    description: (description && description.trim()) ? description.trim() : `Bahaya piktogram ${cleanName}`,
    symbol: symbol || '⚠️',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]',
    accentColor: '#24338A',
    isCustom: true
  };

  GHS_DATA[key] = newItem;

  // Simpan ke localStorage
  try {
    const customList = loadSavedCustomGhs();
    customList[key] = newItem;
    localStorage.setItem(STORAGE_KEY_GHS, JSON.stringify(customList));
  } catch (e) {
    console.error('Gagal menyimpan custom GHS:', e);
  }

  return newItem;
}

/**
 * Hapus opsi piktogram kustom
 */
export function deleteCustomGhs(key) {
  if (!GHS_DATA[key] || !GHS_DATA[key].isCustom) return false;
  delete GHS_DATA[key];
  try {
    const customList = loadSavedCustomGhs();
    delete customList[key];
    localStorage.setItem(STORAGE_KEY_GHS, JSON.stringify(customList));
  } catch (e) {
    console.error('Gagal menghapus custom GHS:', e);
  }
  return true;
}

/**
 * Ambil metadata GHS berdasarkan key
 */
export function getGhsInfo(key) {
  if (!key) return null;
  if (GHS_DATA[key]) return GHS_DATA[key];
  
  const readable = String(key).replace(/^custom_/, '').replace(/_/g, ' ');
  return {
    key,
    name: readable.charAt(0).toUpperCase() + readable.slice(1),
    code: 'GHS',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]',
    accentColor: '#24338A',
    description: 'Bahaya keselamatan kimiawi terdaftar.',
    symbol: '⚠️'
  };
}

/**
 * Sinkronisasi otomatis untuk mengenali key GHS yang tersimpan di data bahan
 */
export function registerKnownGhsKeys(keys) {
  if (!Array.isArray(keys)) return;
  keys.forEach(k => {
    if (k && !GHS_DATA[k]) {
      addCustomGhs({
        name: k.replace(/^custom_/, '').replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
        code: 'GHS'
      });
    }
  });
}
