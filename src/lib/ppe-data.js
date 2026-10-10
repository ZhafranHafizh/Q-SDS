// PPE (Personal Protective Equipment / APD) Master Data - GitHub Light / ADF Blue Standard
import { reactive } from 'vue';

const DEFAULT_PPE_DATA = {
  respirator_organic_vapor: {
    key: 'respirator_organic_vapor',
    name: 'Respirator Uap Organik',
    standard: 'NIOSH / EN 14387 A1/A2 Cartridge',
    category: 'Pernapasan',
    icon: 'ShieldAlert',
    description: 'Masker respirator dengan filter uap hidrokarbon dan pelarut lem.',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]'
  },
  respirator_full_face: {
    key: 'respirator_full_face',
    name: 'Full-Face Respirator',
    standard: 'EN 136 Class 2 / NIOSH',
    category: 'Pernapasan & Wajah',
    icon: 'Shield',
    description: 'Respirator wajah penuh khusus penanganan konsentrat pengeras.',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]'
  },
  chemical_res_gloves: {
    key: 'chemical_res_gloves',
    name: 'Sarung Tangan Nitril Tahan Kimia',
    standard: 'EN 374-1 Type A',
    category: 'Tangan',
    icon: 'Hand',
    description: 'Melindungi kulit tangan dari penetrasi primer pelarut organik dan lem sintetis.',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]'
  },
  butyl_gloves: {
    key: 'butyl_gloves',
    name: 'Sarung Tangan Butil (Butyl Rubber)',
    standard: 'EN 374 High Resistance',
    category: 'Tangan',
    icon: 'HandMetal',
    description: 'Proteksi tingkat tinggi terhadap senyawa isosianat aktif.',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]'
  },
  safety_goggles: {
    key: 'safety_goggles',
    name: 'Kacamata Safety (Splash Goggles)',
    standard: 'ANSI Z87.1 / EN 166',
    category: 'Mata',
    icon: 'Glasses',
    description: 'Kacamata pelindung tertutup dari cipratan cairan kimia.',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]'
  },
  face_shield: {
    key: 'face_shield',
    name: 'Pelindung Wajah (Face Shield)',
    standard: 'EN 166 1B',
    category: 'Wajah',
    icon: 'Eye',
    description: 'Pelindung wajah saat penuangan atau pencampuran cairan kimia.',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]'
  },
  protective_apron: {
    key: 'protective_apron',
    name: 'Apron Tahan Kimia (PVC / Nitril)',
    standard: 'EN 14605 Type PB',
    category: 'Tubuh',
    icon: 'Shirt',
    description: 'Celemek pelindung tubuh dari percikan saat aplikasi primer dan lem.',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]'
  },
  chemical_suit: {
    key: 'chemical_suit',
    name: 'Baju Pelindung Kimia',
    standard: 'EN ISO 13982-1',
    category: 'Tubuh',
    icon: 'ShieldCheck',
    description: 'Baju pelindung khusus saat penanganan tumpahan bahan.',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]'
  },
  antistatic_shoes: {
    key: 'antistatic_shoes',
    name: 'Sepatu Safety Antistatis',
    standard: 'EN ISO 20345 ESD',
    category: 'Kaki',
    icon: 'Footprints',
    description: 'Mencegah muatan listrik statis pemicu percikan uap mudah menyala.',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]'
  }
};

const STORAGE_KEY_PPE = 'qsds_custom_ppe';

function loadSavedCustomPpe() {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PPE);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    console.error('Gagal membaca custom APD dari penyimpanan lokal:', e);
    return {};
  }
}

// Reactive store untuk seluruh opsi APD (bawaan + kustom)
export const PPE_DATA = reactive({
  ...DEFAULT_PPE_DATA,
  ...loadSavedCustomPpe()
});

/**
 * Tambah opsi APD kustom baru
 */
export function addCustomPpe({ name, standard, category, description }) {
  if (!name || !name.trim()) return null;
  const cleanName = name.trim();

  const baseKey = cleanName.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 24);
  const key = PPE_DATA[baseKey] && !PPE_DATA[baseKey].isCustom
    ? `custom_${baseKey}_${Date.now().toString(36)}`
    : (baseKey || `custom_ppe_${Date.now().toString(36)}`);

  const newItem = {
    key,
    name: cleanName,
    standard: (standard && standard.trim()) ? standard.trim() : 'Standar Pabrik',
    category: (category && category.trim()) ? category.trim() : 'Proteksi Kerja',
    icon: 'Shield',
    description: (description && description.trim()) ? description.trim() : `Wajib digunakan saat mengoperasikan bahan ${cleanName}`,
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]',
    isCustom: true
  };

  PPE_DATA[key] = newItem;

  try {
    const customList = loadSavedCustomPpe();
    customList[key] = newItem;
    localStorage.setItem(STORAGE_KEY_PPE, JSON.stringify(customList));
  } catch (e) {
    console.error('Gagal menyimpan custom APD:', e);
  }

  return newItem;
}

/**
 * Hapus opsi APD kustom
 */
export function deleteCustomPpe(key) {
  if (!PPE_DATA[key] || !PPE_DATA[key].isCustom) return false;
  delete PPE_DATA[key];
  try {
    const customList = loadSavedCustomPpe();
    delete customList[key];
    localStorage.setItem(STORAGE_KEY_PPE, JSON.stringify(customList));
  } catch (e) {
    console.error('Gagal menghapus custom APD:', e);
  }
  return true;
}

/**
 * Ambil metadata APD berdasarkan key
 */
export function getPpeInfo(key) {
  if (!key) return null;
  if (PPE_DATA[key]) return PPE_DATA[key];

  const readable = String(key).replace(/^custom_/, '').replace(/_/g, ' ');
  return {
    key,
    name: readable.charAt(0).toUpperCase() + readable.slice(1),
    standard: 'Standar APD Lini',
    category: 'Proteksi Diri',
    icon: 'Shield',
    description: 'Wajib digunakan saat mengoperasikan bahan kimia di area lini.',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]'
  };
}

/**
 * Sinkronisasi otomatis untuk mengenali key APD yang tersimpan di data bahan
 */
export function registerKnownPpeKeys(keys) {
  if (!Array.isArray(keys)) return;
  keys.forEach(k => {
    if (k && !PPE_DATA[k]) {
      addCustomPpe({
        name: k.replace(/^custom_/, '').replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
        standard: 'Standar APD Lini'
      });
    }
  });
}
