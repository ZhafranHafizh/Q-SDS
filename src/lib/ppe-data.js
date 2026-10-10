// PPE (Personal Protective Equipment / APD) Master Data - Flat & Clean (Nike Palette / GitHub Dark)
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

export function getPpeInfo(key) {
  return PPE_DATA[key] || {
    key,
    name: key.replace(/_/g, ' ').toUpperCase(),
    standard: 'Standar APD Lini',
    category: 'Proteksi Diri',
    icon: 'Shield',
    description: 'Wajib digunakan saat mengoperasikan bahan kimia di area lini.',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]'
  };
}
