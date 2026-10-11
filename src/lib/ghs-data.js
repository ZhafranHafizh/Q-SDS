// GHS (Globally Harmonized System) Metadata - Regulasi Resmi 9 Piktogram Bahaya
// Standar Industri & K3 Manufaktur Alas Kaki (PT ADIS)

export const GHS_DATA = {
  explosive: {
    key: 'explosive',
    code: 'GHS01',
    name: 'Eksplosif',
    svg: '/Eksplosif.svg',
    description: 'Bahan peledak, reaksi spontan, atau peroksida organik yang tidak stabil.',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]',
    accentColor: '#24338A'
  },
  flammable: {
    key: 'flammable',
    code: 'GHS02',
    name: 'Mudah Terbakar',
    svg: '/Mudah Terbakar.svg',
    description: 'Cairan, gas, atau padatan mudah terbakar. Jauhkan dari sumber percikan api dan panas.',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]',
    accentColor: '#24338A'
  },
  oxidizing: {
    key: 'oxidizing',
    code: 'GHS03',
    name: 'Pengoksidasi',
    svg: '/Pengoksidasi.svg',
    description: 'Zat padat, cair, atau gas pengoksidasi yang dapat memicu atau memperhebat pembakaran.',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]',
    accentColor: '#24338A'
  },
  compressed_gas: {
    key: 'compressed_gas',
    code: 'GHS04',
    name: 'Gas Terkompresi',
    svg: '/Gas Terkompresi.svg',
    description: 'Gas dalam tabung bertekanan tinggi (terkompresi, cair, atau terlarut).',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]',
    accentColor: '#24338A'
  },
  corrosive: {
    key: 'corrosive',
    code: 'GHS05',
    name: 'Korosif',
    svg: '/Korosif.svg',
    description: 'Menimbulkan luka bakar kimiawi pada kulit, kerusakan kornea mata, atau korosi logam.',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]',
    accentColor: '#24338A'
  },
  toxic: {
    key: 'toxic',
    code: 'GHS06',
    name: 'Beracun',
    svg: '/Beracun.svg',
    description: 'Toksisitas akut parah atau fatal jika terhirup, tertelan, atau kontak langsung dengan kulit.',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]',
    accentColor: '#24338A'
  },
  harmful: {
    key: 'harmful',
    code: 'GHS07',
    name: 'Berbahaya',
    svg: '/Berbahaya.svg',
    description: 'Menimbulkan iritasi kulit, mata berair, sensitisasi kulit, atau gangguan pernapasan ringan.',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]',
    accentColor: '#24338A'
  },
  health_hazard: {
    key: 'health_hazard',
    code: 'GHS08',
    name: 'Bahaya Kesehatan',
    svg: '/Bahaya Kesehatan.svg',
    description: 'Dapat menyebabkan sensitisasi pernapasan, karsinogenisitas, atau kerusakan organ jangka panjang.',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]',
    accentColor: '#24338A'
  },
  environmental: {
    key: 'environmental',
    code: 'GHS09',
    name: 'Bahaya Bagi Lingkungan',
    svg: '/Bahaya Lingkungan.svg',
    description: 'Beracun bagi lingkungan perairan dengan dampak jangka panjang.',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]',
    accentColor: '#24338A'
  }
};

// Alias untuk kompatibilitas data lama (misal: 'irritant' -> 'harmful')
GHS_DATA.irritant = GHS_DATA.harmful;

// Daftar 9 piktogram resmi berurutan sesuai regulasi
export const GHS_LIST = [
  GHS_DATA.explosive,
  GHS_DATA.flammable,
  GHS_DATA.oxidizing,
  GHS_DATA.compressed_gas,
  GHS_DATA.corrosive,
  GHS_DATA.toxic,
  GHS_DATA.harmful,
  GHS_DATA.health_hazard,
  GHS_DATA.environmental
];

/**
 * Normalisasi dan dapatkan metadata resmi Piktogram GHS
 * Mendukung pencarian via key ('flammable', 'irritant'), kode ('GHS02'), maupun nama Indonesia ('Mudah Terbakar')
 */
export function getGhsInfo(rawKey) {
  if (!rawKey) return null;

  const keyStr = String(rawKey).trim().toLowerCase();

  // 1. Cek pencocokan langsung
  if (GHS_DATA[keyStr]) return GHS_DATA[keyStr];

  // 2. Pemetaan Kode GHS & Kata Kunci Regulasi
  if (keyStr === 'ghs01' || keyStr === 'ghs1' || keyStr.includes('eksplosif') || keyStr.includes('meledak')) {
    return GHS_DATA.explosive;
  }
  if (keyStr === 'ghs02' || keyStr === 'ghs2' || keyStr.includes('flammable') || keyStr.includes('terbakar') || keyStr.includes('menyala')) {
    return GHS_DATA.flammable;
  }
  if (keyStr === 'ghs03' || keyStr === 'ghs3' || keyStr.includes('oxidiz') || keyStr.includes('pengoksidasi') || keyStr.includes('oksidator')) {
    return GHS_DATA.oxidizing;
  }
  if (keyStr === 'ghs04' || keyStr === 'ghs4' || keyStr.includes('compressed') || keyStr.includes('terkompresi') || keyStr.includes('bertekanan')) {
    return GHS_DATA.compressed_gas;
  }
  if (keyStr === 'ghs05' || keyStr === 'ghs5' || keyStr.includes('corros') || keyStr.includes('korosif')) {
    return GHS_DATA.corrosive;
  }
  if (keyStr === 'ghs06' || keyStr === 'ghs6' || keyStr.includes('toxic') || keyStr.includes('beracun') || keyStr.includes('akut')) {
    return GHS_DATA.toxic;
  }
  if (keyStr === 'ghs07' || keyStr === 'ghs7' || keyStr.includes('harmful') || keyStr.includes('irritan') || keyStr.includes('berbahaya') || keyStr.includes('iritasi')) {
    return GHS_DATA.harmful;
  }
  if (keyStr === 'ghs08' || keyStr === 'ghs8' || keyStr.includes('health') || keyStr.includes('kesehatan')) {
    return GHS_DATA.health_hazard;
  }
  if (keyStr === 'ghs09' || keyStr === 'ghs9' || keyStr.includes('environ') || keyStr.includes('lingkungan')) {
    return GHS_DATA.environmental;
  }

  // Fallback standar bila ada format tak dikenal
  return {
    key: keyStr,
    code: 'GHS',
    name: keyStr.replace(/^custom_/, '').replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
    svg: '/Berbahaya.svg',
    description: 'Piktogram bahaya keselamatan terdaftar.',
    badgeClass: 'bg-[#F6F8FA] text-[#1F2328] border border-[#D0D7DE]',
    accentColor: '#24338A'
  };
}

// Fungsi stub untuk mencegah error dependensi lama
export function addCustomGhs() {
  return null;
}

export function deleteCustomGhs() {
  return false;
}

export function registerKnownGhsKeys() {
  // Tidak lagi menggunakan custom keys dinamis sesuai regulasi resmi
}
