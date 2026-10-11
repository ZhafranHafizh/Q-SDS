// PPE (Personal Protective Equipment / APD) Master Data - Hardcoded Standar Industri Pabrik
// 9 Item APD Resmi Sesuai Regulasi Keselamatan Kerja PT ADIS

// Bersihkan data custom lama dari penyimpanan lokal jika ada
if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
  try {
    localStorage.removeItem('qsds_custom_ppe');
  } catch (e) {
    // ignore
  }
}

export const PPE_DATA = {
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
    name: 'Sarung Tangan Katun',
    standard: 'Standar Industri',
    category: 'Tangan',
    icon: 'Hand',
    description: 'Melindungi kulit tangan dari kotoran dan gesekan mekanis saat pengerjaan.',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]'
  },
  butyl_gloves: {
    key: 'butyl_gloves',
    name: 'Sarung Tangan Latex',
    standard: 'Standar Industri',
    category: 'Tangan',
    icon: 'HandMetal',
    description: 'Proteksi tangan terhadap percikan dan kontak cairan kimia.',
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

// Aliases untuk kompatibilitas data
PPE_DATA.cotton_gloves = PPE_DATA.chemical_res_gloves;
PPE_DATA.latex_gloves = PPE_DATA.butyl_gloves;

// 9 Item APD Resmi Berurutan
export const PPE_LIST = [
  PPE_DATA.respirator_organic_vapor,
  PPE_DATA.respirator_full_face,
  PPE_DATA.chemical_res_gloves,
  PPE_DATA.butyl_gloves,
  PPE_DATA.safety_goggles,
  PPE_DATA.face_shield,
  PPE_DATA.protective_apron,
  PPE_DATA.chemical_suit,
  PPE_DATA.antistatic_shoes
];

/**
 * Normalisasi dan dapatkan metadata resmi APD
 */
export function getPpeInfo(rawKey) {
  if (!rawKey) return null;
  const keyStr = String(rawKey).trim().toLowerCase();

  // Pencocokan langsung
  if (PPE_DATA[keyStr]) return PPE_DATA[keyStr];

  // Normalisasi alias dan teks
  if (keyStr.includes('latex') || keyStr.includes('butil') || keyStr.includes('butyl')) {
    return PPE_DATA.butyl_gloves;
  }
  if (keyStr.includes('katun') || keyStr.includes('cotton') || keyStr.includes('nitril')) {
    return PPE_DATA.chemical_res_gloves;
  }
  if (keyStr.includes('full') && keyStr.includes('respirator')) {
    return PPE_DATA.respirator_full_face;
  }
  if (keyStr.includes('respirator')) {
    return PPE_DATA.respirator_organic_vapor;
  }
  if (keyStr.includes('goggle') || keyStr.includes('kacamata')) {
    return PPE_DATA.safety_goggles;
  }
  if (keyStr.includes('face') || keyStr.includes('wajah')) {
    return PPE_DATA.face_shield;
  }
  if (keyStr.includes('apron') || keyStr.includes('celemek')) {
    return PPE_DATA.protective_apron;
  }
  if (keyStr.includes('suit') || keyStr.includes('baju')) {
    return PPE_DATA.chemical_suit;
  }
  if (keyStr.includes('sepatu') || keyStr.includes('shoe')) {
    return PPE_DATA.antistatic_shoes;
  }

  const readable = keyStr.replace(/^custom_/, '').replace(/_/g, ' ');
  return {
    key: keyStr,
    name: readable.charAt(0).toUpperCase() + readable.slice(1),
    standard: 'Standar Industri',
    category: 'Proteksi Diri',
    icon: 'Shield',
    description: 'Wajib digunakan saat mengoperasikan bahan kimia di area lini.',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]'
  };
}

// Stubs kompatibilitas (tanpa custom APD)
export function addCustomPpe() {
  return null;
}

export function deleteCustomPpe() {
  return false;
}

export function registerKnownPpeKeys() {
  // Tidak lagi menggunakan APD custom dinamis
}
