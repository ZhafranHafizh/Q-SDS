// GHS (Globally Harmonized System) Metadata - Flat & Clean (Nike Palette / GitHub Dark)
export const GHS_DATA = {
  flammable: {
    key: 'flammable',
    name: 'Mudah Menyala',
    code: 'GHS02',
    badgeClass: 'bg-[#1A1A1A] text-[#E5E5E5] border border-[#262626]',
    accentColor: '#E9543B',
    description: 'Cairan atau uap mudah menyala. Jauhkan dari sumber panas dan percikan api.',
    symbol: '🔥'
  },
  toxic: {
    key: 'toxic',
    name: 'Toksisitas Akut',
    code: 'GHS06',
    badgeClass: 'bg-[#1A1A1A] text-[#E5E5E5] border border-[#262626]',
    accentColor: '#E9543B',
    description: 'Berbahaya jika terhirup, tertelan, atau kontak langsung dengan kulit.',
    symbol: '☠️'
  },
  health_hazard: {
    key: 'health_hazard',
    name: 'Bahaya Kesehatan',
    code: 'GHS08',
    badgeClass: 'bg-[#1A1A1A] text-[#E5E5E5] border border-[#262626]',
    accentColor: '#E9543B',
    description: 'Dapat menyebabkan sensitisasi pernapasan atau kerusakan organ.',
    symbol: '⚕️'
  },
  corrosive: {
    key: 'corrosive',
    name: 'Korosif',
    code: 'GHS05',
    badgeClass: 'bg-[#1A1A1A] text-[#E5E5E5] border border-[#262626]',
    accentColor: '#E9543B',
    description: 'Menimbulkan luka bakar kimiawi pada kulit dan kerusakan kornea mata.',
    symbol: '🧪'
  },
  irritant: {
    key: 'irritant',
    name: 'Iritasi',
    code: 'GHS07',
    badgeClass: 'bg-[#1A1A1A] text-[#E5E5E5] border border-[#262626]',
    accentColor: '#E9543B',
    description: 'Menimbulkan iritasi kulit, mata berair, atau gangguan pernapasan ringan.',
    symbol: '⚠️'
  },
  environmental: {
    key: 'environmental',
    name: 'Bahaya Lingkungan',
    code: 'GHS09',
    badgeClass: 'bg-[#1A1A1A] text-[#E5E5E5] border border-[#262626]',
    accentColor: '#888888',
    description: 'Beracun bagi lingkungan perairan dengan dampak jangka panjang.',
    symbol: '🐟'
  }
};

export function getGhsInfo(key) {
  return GHS_DATA[key] || {
    key,
    name: key,
    code: 'GHS',
    badgeClass: 'bg-[#1A1A1A] text-[#E5E5E5] border border-[#262626]',
    accentColor: '#888888',
    description: 'Bahaya keselamatan kimiawi terdaftar.',
    symbol: '⚠️'
  };
}
