import { createClient } from '@supabase/supabase-js';
import { 
  INITIAL_CHEMICALS, 
  INITIAL_PRODUCTION_LINES, 
  INITIAL_NOTIFICATIONS, 
  INITIAL_RAW_SDS,
  INITIAL_SUPPLIERS,
  INITIAL_SDS_VERSIONS,
  INITIAL_USERS
} from './mock-seed';
import { 
  normalizeChemical, 
  getComplianceStatus, 
  sortSdsVersions, 
  isExpired, 
  isNearExpiry, 
  isProhibited, 
  formatComplianceDate, 
  formatComplianceDateTime,
  sortAuditTrailVersions,
  LIFECYCLE_STAGE_ORDER,
  getDaysRemaining 
} from './compliance';

// Re-export compliance helpers untuk kemudahan impor di komponen
export { 
  normalizeChemical, 
  getComplianceStatus, 
  sortSdsVersions, 
  isExpired, 
  isNearExpiry, 
  isProhibited, 
  formatComplianceDate, 
  formatComplianceDateTime,
  sortAuditTrailVersions,
  LIFECYCLE_STAGE_ORDER,
  getDaysRemaining 
};

// Baca konfigurasi dari variabel lingkungan Vite
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://xyzcompany.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'dummy_anon_key';

// Inisialisasi klien Supabase resmi
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
  db: {
    schema: 'public',
  },
});

// Cek apakah Supabase sudah dihubungkan ke project nyata
export function isSupabaseConfigured() {
  return (
    supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('xyzcompany') &&
    !supabaseUrl.includes('your-project-id') &&
    !supabaseAnonKey.includes('dummy')
  );
}

// -----------------------------------------------------------------------------
// LOCAL / OFFLINE-FIRST REPOSITORY LAYER
// Menjaga data tetap sinkron di localStorage saat perangkat berada di deadzone
// atau ketika Supabase belum dihubungkan.
// -----------------------------------------------------------------------------
export const STORAGE_KEYS = {
  CHEMICALS: 'msds_cached_chemicals_v1',
  LINES: 'msds_cached_lines_v1',
  PIVOT: 'msds_cached_pivot_v1',
  NOTIFICATIONS: 'msds_cached_notifications_v1',
  RAW_SDS: 'msds_cached_raw_sds_v1',
  SUPPLIERS: 'msds_cached_suppliers_v1',
  SDS_VERSIONS: 'msds_cached_sds_versions_v1',
  USERS: 'msds_cached_users_v1'
};

// Inisialisasi penyimpanan lokal
function initLocalStorage() {
  if (!localStorage.getItem(STORAGE_KEYS.CHEMICALS)) {
    localStorage.setItem(STORAGE_KEYS.CHEMICALS, JSON.stringify(INITIAL_CHEMICALS));
  }
  if (!localStorage.getItem(STORAGE_KEYS.LINES)) {
    localStorage.setItem(STORAGE_KEYS.LINES, JSON.stringify(INITIAL_PRODUCTION_LINES));
  }
  if (!localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS)) {
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(INITIAL_NOTIFICATIONS));
  }
  if (!localStorage.getItem(STORAGE_KEYS.RAW_SDS)) {
    localStorage.setItem(STORAGE_KEYS.RAW_SDS, JSON.stringify(INITIAL_RAW_SDS));
  }
  if (!localStorage.getItem(STORAGE_KEYS.SUPPLIERS)) {
    localStorage.setItem(STORAGE_KEYS.SUPPLIERS, JSON.stringify(INITIAL_SUPPLIERS));
  }
  if (!localStorage.getItem(STORAGE_KEYS.SDS_VERSIONS)) {
    localStorage.setItem(STORAGE_KEYS.SDS_VERSIONS, JSON.stringify(INITIAL_SDS_VERSIONS));
  }
  if (!localStorage.getItem(STORAGE_KEYS.USERS)) {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(INITIAL_USERS));
  }
}
initLocalStorage();

// --- 1. RAW SDS LOCAL HELPERS ---
export function getLocalRawSds() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.RAW_SDS);
    const list = raw ? JSON.parse(raw) : INITIAL_RAW_SDS;
    const suppliers = getLocalSuppliers();
    return list.map(r => ({
      ...r,
      supplier: r.supplier || (r.supplier_id ? (suppliers.find(s => s.id === r.supplier_id) || null) : null)
    }));
  } catch (e) {
    console.warn('Gagal membaca cache lokal raw_sds:', e);
    return INITIAL_RAW_SDS;
  }
}

export function saveLocalRawSds(rawItem) {
  const list = getLocalRawSds();
  const existingIdx = list.findIndex(r => r.id === rawItem.id);
  if (existingIdx >= 0) {
    list[existingIdx] = { ...list[existingIdx], ...rawItem };
  } else {
    list.unshift(rawItem);
  }
  localStorage.setItem(STORAGE_KEYS.RAW_SDS, JSON.stringify(list));
  return rawItem;
}

export function deleteLocalRawSds(id) {
  const list = getLocalRawSds().filter(r => r.id !== id);
  localStorage.setItem(STORAGE_KEYS.RAW_SDS, JSON.stringify(list));
  // Lepas relasi di chemicals jika ada
  const chems = getLocalChemicals();
  chems.forEach(c => {
    if (c.raw_sds_id === id) {
      c.raw_sds_id = null;
      c.raw_sds = null;
    }
  });
  localStorage.setItem(STORAGE_KEYS.CHEMICALS, JSON.stringify(chems));
}

// --- 2. NOTIFICATIONS LOCAL HELPERS ---
export function getLocalNotifications() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
    return raw ? JSON.parse(raw) : INITIAL_NOTIFICATIONS;
  } catch (e) {
    console.warn('Gagal membaca cache lokal notifications:', e);
    return INITIAL_NOTIFICATIONS;
  }
}

export function saveLocalNotification(notification) {
  const list = getLocalNotifications();
  const existingIdx = list.findIndex(n => n.id === notification.id);
  if (existingIdx >= 0) {
    list[existingIdx] = { ...list[existingIdx], ...notification };
  } else {
    list.unshift(notification);
  }
  localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(list));
  return notification;
}

// --- 3. SUPPLIERS LOCAL HELPERS ---
export function getLocalSuppliers() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SUPPLIERS);
    return raw ? JSON.parse(raw) : INITIAL_SUPPLIERS;
  } catch (e) {
    console.warn('Gagal membaca cache lokal suppliers:', e);
    return INITIAL_SUPPLIERS;
  }
}

export function saveLocalSupplier(supplier) {
  const list = getLocalSuppliers();
  const existingIdx = list.findIndex(s => s.id === supplier.id || (s.code && s.code === supplier.code));
  if (existingIdx >= 0) {
    list[existingIdx] = { ...list[existingIdx], ...supplier };
  } else {
    list.unshift(supplier);
  }
  localStorage.setItem(STORAGE_KEYS.SUPPLIERS, JSON.stringify(list));
  return supplier;
}

export function deleteLocalSupplier(supplierId) {
  const list = getLocalSuppliers().filter(s => s.id !== supplierId);
  localStorage.setItem(STORAGE_KEYS.SUPPLIERS, JSON.stringify(list));
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.RAW_SDS);
    if (raw) {
      const rawList = JSON.parse(raw);
      rawList.forEach(r => {
        if (r.supplier_id === supplierId) {
          r.supplier_id = null;
          r.supplier = null;
        }
      });
      localStorage.setItem(STORAGE_KEYS.RAW_SDS, JSON.stringify(rawList));
    }
  } catch (err) {
    console.warn('Gagal membersihkan relasi raw_sds saat supplier dihapus:', err);
  }
  return list;
}

// --- 4. SDS VERSIONS LOCAL HELPERS ---
export function getLocalSdsVersions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SDS_VERSIONS);
    return raw ? JSON.parse(raw) : INITIAL_SDS_VERSIONS;
  } catch (e) {
    console.warn('Gagal membaca cache lokal sds_versions:', e);
    return INITIAL_SDS_VERSIONS;
  }
}

export function saveLocalSdsVersion(version) {
  const list = getLocalSdsVersions();
  const existingIdx = list.findIndex(v => v.id === version.id);
  if (existingIdx >= 0) {
    list[existingIdx] = { ...list[existingIdx], ...version };
  } else {
    list.unshift(version);
  }
  localStorage.setItem(STORAGE_KEYS.SDS_VERSIONS, JSON.stringify(list));
  return version;
}

export function deleteLocalSdsVersion(versionId) {
  const list = getLocalSdsVersions().filter(v => v.id !== versionId);
  localStorage.setItem(STORAGE_KEYS.SDS_VERSIONS, JSON.stringify(list));
  return list;
}

// --- 4.5 USERS LOCAL HELPERS ---
export function getLocalUsers() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.USERS);
    return raw ? JSON.parse(raw) : INITIAL_USERS;
  } catch (e) {
    console.warn('Gagal membaca cache lokal users:', e);
    return INITIAL_USERS;
  }
}

export function saveLocalUser(user) {
  const list = getLocalUsers();
  const existingIdx = list.findIndex(u => u.id === user.id || (u.username && u.username.toLowerCase() === (user.username || '').toLowerCase()));
  if (existingIdx >= 0) {
    list[existingIdx] = { ...list[existingIdx], ...user };
  } else {
    list.push(user);
  }
  localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(list));
  return user;
}

export function deleteLocalUser(userId) {
  const list = getLocalUsers().filter(u => u.id !== userId);
  localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(list));
  return list;
}

// --- 5. CHEMICALS LOCAL HELPERS ---
export function getLocalChemicals() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CHEMICALS);
    return raw ? JSON.parse(raw) : INITIAL_CHEMICALS;
  } catch (e) {
    console.warn('Gagal membaca cache lokal chemicals:', e);
    return INITIAL_CHEMICALS;
  }
}

export function saveLocalChemical(chemical) {
  const list = getLocalChemicals();
  const existingIdx = list.findIndex(c => c.id === chemical.id || c.code === chemical.code);
  if (existingIdx >= 0) {
    list[existingIdx] = { ...list[existingIdx], ...chemical };
  } else {
    list.unshift(chemical);
  }
  localStorage.setItem(STORAGE_KEYS.CHEMICALS, JSON.stringify(list));

  // Jika chemical memuat sds_versions, sinkronkan ke cache versi
  if (Array.isArray(chemical.sds_versions)) {
    const allVersions = getLocalSdsVersions();
    chemical.sds_versions.forEach(v => {
      const vIdx = allVersions.findIndex(item => item.id === v.id);
      if (vIdx >= 0) {
        allVersions[vIdx] = { ...allVersions[vIdx], ...v };
      } else {
        allVersions.unshift(v);
      }
    });
    localStorage.setItem(STORAGE_KEYS.SDS_VERSIONS, JSON.stringify(allVersions));
  }

  // Jika chemical memuat suppliers, sinkronkan ke cache supplier
  if (chemical.suppliers && typeof chemical.suppliers === 'object') {
    saveLocalSupplier(chemical.suppliers);
  }

  return chemical;
}

export function deleteLocalChemical(chemicalId) {
  const list = getLocalChemicals();
  const filtered = list.filter(c => c.id !== chemicalId);
  localStorage.setItem(STORAGE_KEYS.CHEMICALS, JSON.stringify(filtered));

  // Hapus versi dokumen terkait
  const allVersions = getLocalSdsVersions().filter(v => v.chemical_id !== chemicalId);
  localStorage.setItem(STORAGE_KEYS.SDS_VERSIONS, JSON.stringify(allVersions));

  // Lepaskan referensi bahan ini dari seluruh lini produksi lokal
  const lines = getLocalProductionLines();
  let linesUpdated = false;
  lines.forEach(l => {
    if (Array.isArray(l.chemical_ids) && l.chemical_ids.includes(chemicalId)) {
      l.chemical_ids = l.chemical_ids.filter(id => id !== chemicalId);
      linesUpdated = true;
    }
  });
  if (linesUpdated) {
    localStorage.setItem(STORAGE_KEYS.LINES, JSON.stringify(lines));
  }
  return filtered;
}

// --- 6. PRODUCTION LINES LOCAL HELPERS ---
export function getLocalProductionLines() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.LINES);
    return raw ? JSON.parse(raw) : INITIAL_PRODUCTION_LINES;
  } catch (e) {
    console.warn('Gagal membaca cache lokal production_lines:', e);
    return INITIAL_PRODUCTION_LINES;
  }
}

export function saveLocalProductionLine(line) {
  const list = getLocalProductionLines();
  if (Array.isArray(line.chemicals) && (!line.chemical_ids || line.chemical_ids.length === 0)) {
    line.chemical_ids = line.chemicals.map(c => typeof c === 'object' && c !== null ? c.id : c).filter(Boolean);
  }
  const existingIdx = list.findIndex(l => l.id === line.id || l.slug === line.slug);
  if (existingIdx >= 0) {
    list[existingIdx] = { ...list[existingIdx], ...line };
  } else {
    list.unshift(line);
  }
  localStorage.setItem(STORAGE_KEYS.LINES, JSON.stringify(list));
  return line;
}

export function deleteLocalProductionLine(lineId) {
  const list = getLocalProductionLines();
  const filtered = list.filter(l => l.id !== lineId);
  localStorage.setItem(STORAGE_KEYS.LINES, JSON.stringify(filtered));
  return filtered;
}

// -----------------------------------------------------------------------------
// UNIFIED DATA SERVICE (Supabase + Offline-First Fallback)
// -----------------------------------------------------------------------------
export const msdsService = {
  /**
   * Mengambil data satu lini produksi beserta daftar bahan kimianya
   * Melakukan relasi bertingkat ke:
   * chemicals -> suppliers, raw_sds, sds_versions
   */
  async getLineBySlug(slug) {
    // 1. Coba fetch dari Supabase jika dikonfigurasi & ada koneksi
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { data, error } = await supabase
          .from('production_lines')
          .select(`
            *,
            chemicals(
              *,
              suppliers(id, name, code, contact_info),
              raw_sds(id, title, description, pdf_url),
              sds_versions(*)
            )
          `)
          .eq('slug', slug)
          .single();

        if (!error && data) {
          // Normalisasi setiap bahan kimia ke struktur terpadu EHS Compliance
          const normalizedChems = (data.chemicals || []).map(c => normalizeChemical(c));

          data.chemicals = normalizedChems;
          data.chemical_ids = normalizedChems.map(c => c.id);

          // Simpan ke cache lokal untuk akses offline
          normalizedChems.forEach(c => saveLocalChemical(c));
          saveLocalProductionLine(data);

          return { data, error: null, source: 'supabase' };
        }
        console.warn('Supabase getLineBySlug query returned error, falling back to cache:', error);
      } catch (err) {
        console.warn('Network error accessing Supabase, falling back to local cache:', err);
      }
    }

    // 2. Fallback offline-first dari Cache Lokal
    const lines = getLocalProductionLines();
    const chemicals = getLocalChemicals();
    const suppliers = getLocalSuppliers();
    const versions = getLocalSdsVersions();
    const line = lines.find(l => l.slug === slug);

    if (!line) {
      return { data: null, error: new Error('Lini produksi tidak ditemukan'), source: 'cache' };
    }

    // Sambungkan bahan kimia berdasarkan line.chemicals atau chemical_ids
    let lineChemicals = [];
    if (Array.isArray(line.chemicals) && line.chemicals.length > 0 && typeof line.chemicals[0] === 'object' && line.chemicals[0].id) {
      lineChemicals = line.chemicals;
    } else if (Array.isArray(line.chemical_ids)) {
      lineChemicals = chemicals.filter(c => line.chemical_ids.includes(c.id));
    } else {
      lineChemicals = [];
    }

    // Normalisasi setiap bahan kimia offline agar selalu memiliki properti active_version & compliance
    const compiledChems = lineChemicals.map(c => normalizeChemical(c, versions, suppliers));

    const compiledData = {
      ...line,
      chemicals: compiledChems,
      chemical_ids: compiledChems.map(c => c.id)
    };

    return { data: compiledData, error: null, source: 'cache' };
  },

  /**
   * Mengambil semua daftar lini produksi (beserta seluruh bahan kimianya)
   * Menyimpan otomatis ke localStorage agar dapat diakses tanpa koneksi internet
   */
  async getAllLines() {
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { data, error } = await supabase
          .from('production_lines')
          .select(`
            *,
            chemicals(
              *,
              suppliers(id, name, code, contact_info),
              raw_sds(id, title, description, pdf_url),
              sds_versions(*)
            )
          `)
          .order('name', { ascending: true });

        if (!error && data) {
          data.forEach(line => {
            const normalizedChems = (line.chemicals || []).map(c => normalizeChemical(c));
            line.chemicals = normalizedChems;
            line.chemical_ids = normalizedChems.map(c => c.id);
            normalizedChems.forEach(c => saveLocalChemical(c));
          });

          // Simpan seluruh lini beserta relasi bahan kimianya ke cache lokal
          localStorage.setItem(STORAGE_KEYS.LINES, JSON.stringify(data));

          return { data, error: null, source: 'supabase' };
        }
      } catch (err) {
        console.warn('Supabase getAllLines fallback to cache:', err);
      }
    }

    const lines = getLocalProductionLines();
    const chemicals = getLocalChemicals();
    const suppliers = getLocalSuppliers();
    const versions = getLocalSdsVersions();

    const mapped = lines.map(line => {
      let chems = [];
      if (Array.isArray(line.chemicals) && line.chemicals.length > 0 && typeof line.chemicals[0] === 'object' && line.chemicals[0].id) {
        chems = line.chemicals;
      } else if (Array.isArray(line.chemical_ids)) {
        chems = (line.chemical_ids || []).map(id => chemicals.find(c => c.id === id)).filter(Boolean);
      }

      const normalizedChems = chems.map(c => normalizeChemical(c, versions, suppliers));

      return {
        ...line,
        chemicals: normalizedChems,
        chemical_ids: normalizedChems.map(c => c.id)
      };
    });

    return { data: mapped, error: null, source: 'cache' };
  },

  /**
   * Mengambil semua daftar bahan kimia (dan menyimpan ke cache lokal)
   * Memuat relasi suppliers, raw_sds, dan seluruh riwayat sds_versions
   */
  async getAllChemicals() {
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { data, error } = await supabase
          .from('chemicals')
          .select(`
            *,
            suppliers(id, name, code, contact_info),
            raw_sds(id, title, description, pdf_url),
            sds_versions(*)
          `)
          .order('name', { ascending: true });

        if (!error && data) {
          const normalized = data.map(c => normalizeChemical(c));
          localStorage.setItem(STORAGE_KEYS.CHEMICALS, JSON.stringify(normalized));
          
          // Sinkronkan versi & supplier ke cache lokal
          data.forEach(c => {
            if (Array.isArray(c.sds_versions)) {
              c.sds_versions.forEach(v => saveLocalSdsVersion(v));
            }
            if (c.suppliers) {
              saveLocalSupplier(c.suppliers);
            }
          });

          return { data: normalized, error: null, source: 'supabase' };
        }
      } catch (err) {
        console.warn('Supabase getAllChemicals fallback to cache:', err);
      }
    }

    const rawList = getLocalRawSds();
    const chems = getLocalChemicals();
    const suppliers = getLocalSuppliers();
    const versions = getLocalSdsVersions();

    const mapped = chems.map(c => {
      const chemWithRaw = {
        ...c,
        raw_sds: c.raw_sds || rawList.find(r => r.id === c.raw_sds_id) || null
      };
      return normalizeChemical(chemWithRaw, versions, suppliers);
    });

    return { data: mapped, error: null, source: 'cache' };
  },

  /**
   * Mengambil data detail satu bahan kimia beserta lini produksi dan riwayat versinya
   */
  async getChemicalById(idOrCode) {
    if (!idOrCode) return { data: null, error: new Error('ID atau kode bahan kimia tidak valid') };

    // 1. Coba dari Supabase jika online
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrCode);
        let query = supabase.from('chemicals').select(`
          *,
          suppliers(id, name, code, contact_info),
          raw_sds(id, title, description, pdf_url),
          sds_versions(*)
        `);

        if (isUuid) {
          query = query.eq('id', idOrCode);
        } else {
          query = query.or(`code.ilike.${idOrCode},id.eq.${idOrCode}`);
        }

        const { data: chemData, error: chemError } = await query.maybeSingle();

        if (!chemError && chemData) {
          // Ambil relasi lini produksi yang menggunakan bahan ini
          const { data: pivotRows } = await supabase
            .from('line_chemicals')
            .select('line_id, production_lines(*)')
            .eq('chemical_id', chemData.id);

          const lines = (pivotRows || [])
            .map(p => p.production_lines)
            .filter(Boolean);

          const normalized = normalizeChemical({
            ...chemData,
            production_lines: lines
          });

          saveLocalChemical(normalized);

          return { data: normalized, error: null, source: 'supabase' };
        }
      } catch (err) {
        console.warn('Supabase getChemicalById fallback to cache:', err);
      }
    }

    // 2. Fallback Cache Lokal
    const cachedChems = getLocalChemicals();
    const cachedLines = getLocalProductionLines();
    const cachedRaw = getLocalRawSds();
    const cachedSuppliers = getLocalSuppliers();
    const cachedVersions = getLocalSdsVersions();

    const chem = cachedChems.find(c => 
      c.id === idOrCode || 
      c.code?.toLowerCase() === idOrCode?.toLowerCase() ||
      c.name?.toLowerCase() === idOrCode?.toLowerCase()
    );

    if (!chem) {
      return { data: null, error: new Error('Bahan kimia tidak ditemukan'), source: 'cache' };
    }

    // Sambungkan lini produksi yang memiliki chemical ini
    const matchedLines = cachedLines.filter(line => {
      if (Array.isArray(line.chemical_ids) && line.chemical_ids.includes(chem.id)) return true;
      if (Array.isArray(line.chemicals) && line.chemicals.some(c => (typeof c === 'object' ? c.id : c) === chem.id)) return true;
      return false;
    });

    const rawSds = chem.raw_sds || cachedRaw.find(r => r.id === chem.raw_sds_id) || null;

    const normalized = normalizeChemical({
      ...chem,
      raw_sds: rawSds,
      production_lines: matchedLines
    }, cachedVersions, cachedSuppliers);

    return {
      data: normalized,
      error: null,
      source: 'cache'
    };
  },

  /**
   * Mengambil SELURUH riwayat versi dokumen SDS (draft, approved, prohibited, archived)
   * Khusus untuk kebutuhan panel admin & audit trail
   */
  async getChemicalVersions(chemicalId) {
    if (!chemicalId) return { data: [], error: new Error('Chemical ID tidak valid') };

    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { data, error } = await supabase
          .from('sds_versions')
          .select('*, raw_sds(*)')
          .eq('chemical_id', chemicalId)
          .order('created_at', { ascending: false });

        if (!error && data) {
          const sorted = sortSdsVersions(data);
          // Sinkronkan ke cache lokal
          data.forEach(v => saveLocalSdsVersion(v));
          return { data: sorted, error: null, source: 'supabase' };
        }
      } catch (err) {
        console.warn('Supabase getChemicalVersions fallback to cache:', err);
      }
    }

    const allVersions = getLocalSdsVersions();
    const matched = allVersions.filter(v => v.chemical_id === chemicalId);
    return { data: sortSdsVersions(matched), error: null, source: 'cache' };
  },

  /**
   * Mengambil semua daftar pemasok resmi (suppliers)
   */
  async getAllSuppliers() {
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { data, error } = await supabase
          .from('suppliers')
          .select('*')
          .order('name', { ascending: true });

        if (!error && data) {
          localStorage.setItem(STORAGE_KEYS.SUPPLIERS, JSON.stringify(data));
          return { data, error: null, source: 'supabase' };
        }
      } catch (err) {
        console.warn('Supabase getAllSuppliers fallback to cache:', err);
      }
    }

    return { data: getLocalSuppliers(), error: null, source: 'cache' };
  },

  /**
   * Menyimpan supplier baru
   */
  async createSupplier(payload) {
    const newSupplier = {
      id: crypto.randomUUID ? crypto.randomUUID() : `sup-${Date.now()}`,
      name: payload.name,
      code: payload.code || null,
      contact_info: payload.contact_info || '',
      created_at: new Date().toISOString()
    };

    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { data, error } = await supabase
          .from('suppliers')
          .insert([newSupplier])
          .select()
          .single();

        if (!error && data) {
          saveLocalSupplier(data);
          return { data, error: null };
        }
      } catch (err) {
        console.warn('Supabase createSupplier fallback to cache:', err);
      }
    }

    saveLocalSupplier(newSupplier);
    return { data: newSupplier, error: null };
  },

  /**
   * Memperbarui supplier
   */
  async updateSupplier(id, payload) {
    const updateFields = {
      name: payload.name,
      code: payload.code || null,
      contact_info: payload.contact_info || ''
    };

    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { data, error } = await supabase
          .from('suppliers')
          .update(updateFields)
          .eq('id', id)
          .select()
          .single();

        if (!error && data) {
          saveLocalSupplier(data);
          return { data, error: null };
        }
      } catch (err) {
        console.warn('Supabase updateSupplier fallback to cache:', err);
      }
    }

    const suppliers = getLocalSuppliers();
    const existing = suppliers.find(s => s.id === id);
    const updated = { ...(existing || {}), id, ...updateFields };
    saveLocalSupplier(updated);
    return { data: updated, error: null };
  },

  /**
   * Menghapus supplier
   */
  async deleteSupplier(id) {
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { error } = await supabase
          .from('suppliers')
          .delete()
          .eq('id', id);

        if (error) throw error;
      } catch (err) {
        console.warn('Supabase deleteSupplier error:', err);
      }
    }

    deleteLocalSupplier(id);
    return { success: true, error: null };
  },

  /**
   * Menambahkan versi dokumen SDS baru untuk suatu bahan kimia (Audit Trail)
   */
  async createSdsVersion(versionPayload, pdfFile = null) {
    let pdfUrl = versionPayload.pdf_url || '/sample-msds.pdf';

    if (pdfFile) {
      try {
        pdfUrl = await this.uploadMsdsPdf(pdfFile);
      } catch (e) {
        console.warn('Gagal upload berkas versi SDS ke Supabase, menggunakan URL lokal:', e);
        pdfUrl = URL.createObjectURL(pdfFile);
      }
    }

    const newVersion = {
      id: crypto.randomUUID ? crypto.randomUUID() : `ver-${Date.now()}`,
      chemical_id: versionPayload.chemical_id,
      raw_sds_id: versionPayload.raw_sds_id || null,
      version_number: versionPayload.version_number || '1.0',
      effective_date: versionPayload.effective_date || new Date().toISOString().split('T')[0],
      expiry_date: versionPayload.expiry_date || null,
      status: versionPayload.status || 'approved',
      pdf_url: pdfUrl,
      notes: versionPayload.notes || '',
      created_at: new Date().toISOString()
    };

    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        // Jika versi baru berstatus 'approved', otomatis arsipkan versi lama yang berstatus 'approved'
        if (newVersion.status === 'approved') {
          await supabase
            .from('sds_versions')
            .update({ status: 'archived' })
            .eq('chemical_id', newVersion.chemical_id)
            .eq('status', 'approved');

          // Sinkronkan juga pdf_url fallback di tabel chemicals
          await supabase
            .from('chemicals')
            .update({ pdf_url: newVersion.pdf_url, updated_at: new Date().toISOString() })
            .eq('id', newVersion.chemical_id);
        }

        const { data, error } = await supabase
          .from('sds_versions')
          .insert([newVersion])
          .select('*, raw_sds(*)')
          .single();

        if (!error && data) {
          // Update cache lokal versi
          if (newVersion.status === 'approved') {
            const allV = getLocalSdsVersions();
            allV.forEach(v => {
              if (v.chemical_id === newVersion.chemical_id && v.status === 'approved') {
                v.status = 'archived';
              }
            });
            localStorage.setItem(STORAGE_KEYS.SDS_VERSIONS, JSON.stringify(allV));
          }

          saveLocalSdsVersion(data);
          if (data.pdf_url) {
            import('./pdf-cache').then(m => m.cachePdf(data.pdf_url)).catch(console.warn);
          }
          return { data, error: null };
        }
      } catch (err) {
        console.warn('Supabase createSdsVersion fallback to cache:', err);
      }
    }

    if (newVersion.status === 'approved') {
      const allV = getLocalSdsVersions();
      allV.forEach(v => {
        if (v.chemical_id === newVersion.chemical_id && v.status === 'approved') {
          v.status = 'archived';
        }
      });
      localStorage.setItem(STORAGE_KEYS.SDS_VERSIONS, JSON.stringify(allV));
    }

    saveLocalSdsVersion(newVersion);
    if (newVersion.pdf_url) {
      import('./pdf-cache').then(m => m.cachePdf(newVersion.pdf_url)).catch(console.warn);
    }
    return { data: newVersion, error: null };
  },

  /**
   * Memperbarui versi dokumen SDS (misal merubah status ke 'archived' atau 'prohibited')
   */
  async updateSdsVersion(versionId, payload, newPdfFile = null) {
    const updateFields = { ...payload };
    delete updateFields.id;
    delete updateFields.created_at;

    if (newPdfFile) {
      try {
        const uploadedUrl = await this.uploadMsdsPdf(newPdfFile);
        if (uploadedUrl) updateFields.pdf_url = uploadedUrl;
      } catch (e) {
        console.warn('Gagal upload update berkas PDF versi SDS:', e);
        updateFields.pdf_url = URL.createObjectURL(newPdfFile);
      }
    }

    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        // Jika status diubah menjadi 'approved', arsipkan versi approved lain untuk chemical yang sama
        if (updateFields.status === 'approved' && updateFields.chemical_id) {
          await supabase
            .from('sds_versions')
            .update({ status: 'archived' })
            .eq('chemical_id', updateFields.chemical_id)
            .neq('id', versionId)
            .eq('status', 'approved');

          if (updateFields.pdf_url) {
            await supabase
              .from('chemicals')
              .update({ pdf_url: updateFields.pdf_url, updated_at: new Date().toISOString() })
              .eq('id', updateFields.chemical_id);
          }
        }

        const { data, error } = await supabase
          .from('sds_versions')
          .update(updateFields)
          .eq('id', versionId)
          .select('*, raw_sds(*)')
          .single();

        if (!error && data) {
          if (updateFields.status === 'approved' && updateFields.chemical_id) {
            const allV = getLocalSdsVersions();
            allV.forEach(v => {
              if (v.chemical_id === updateFields.chemical_id && v.id !== versionId && v.status === 'approved') {
                v.status = 'archived';
              }
            });
            localStorage.setItem(STORAGE_KEYS.SDS_VERSIONS, JSON.stringify(allV));
          }
          saveLocalSdsVersion(data);
          return { data, error: null };
        }
      } catch (err) {
        console.warn('Supabase updateSdsVersion fallback to cache:', err);
      }
    }

    const allVersions = getLocalSdsVersions();
    const existing = allVersions.find(v => v.id === versionId);
    const updated = { ...(existing || {}), id: versionId, ...updateFields };
    if (updateFields.status === 'approved' && updated.chemical_id) {
      allVersions.forEach(v => {
        if (v.chemical_id === updated.chemical_id && v.id !== versionId && v.status === 'approved') {
          v.status = 'archived';
        }
      });
      localStorage.setItem(STORAGE_KEYS.SDS_VERSIONS, JSON.stringify(allVersions));
    }
    saveLocalSdsVersion(updated);
    return { data: updated, error: null };
  },

  /**
   * Menghapus versi dokumen SDS
   */
  async deleteSdsVersion(versionId) {
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { error } = await supabase
          .from('sds_versions')
          .delete()
          .eq('id', versionId);

        if (error) throw error;
      } catch (err) {
        console.warn('Supabase deleteSdsVersion error:', err);
      }
    }

    deleteLocalSdsVersion(versionId);
    return { success: true, error: null };
  },

  /**
   * Upload berkas PDF MSDS ke Supabase Storage (bucket: msds-files)
   */
  async uploadMsdsPdf(file) {
    if (!file) return null;

    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const cleanName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
        const fileName = `${Date.now()}_${cleanName}`;
        
        const { error } = await supabase.storage
          .from('msds-files')
          .upload(fileName, file, {
            cacheControl: '2592000', // 30 hari cache
            upsert: true
          });

        if (error) throw error;

        const { data: publicUrlData } = supabase.storage
          .from('msds-files')
          .getPublicUrl(fileName);

        return publicUrlData.publicUrl;
      } catch (err) {
        console.error('Error saat upload PDF ke Supabase Storage:', err);
        throw err;
      }
    }

    // Jika offline atau mode demo lokal, buat Blob URL object
    return URL.createObjectURL(file);
  },

  /**
   * Menyimpan bahan kimia baru (Insert ke Supabase + Cache Lokal)
   * Menyimpan data master, CAS Number, Supplier, serta versi 1.0 otomatis
   */
  async createChemical(chemicalPayload, pdfFile = null) {
    let pdfUrl = chemicalPayload.pdf_url || '/sample-msds.pdf';

    if (pdfFile) {
      try {
        pdfUrl = await this.uploadMsdsPdf(pdfFile);
      } catch (e) {
        console.warn('Gagal upload ke Supabase, menggunakan file fallback lokal:', e);
        pdfUrl = URL.createObjectURL(pdfFile);
      }
    }

    const chemId = crypto.randomUUID ? crypto.randomUUID() : `chm-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const todayDate = nowIso.split('T')[0];
    
    // Tiga tahun masa berlaku dokumen
    const threeYearsLater = new Date();
    threeYearsLater.setFullYear(threeYearsLater.getFullYear() + 3);
    const expiryDateDefault = threeYearsLater.toISOString().split('T')[0];

    const rawComp = Array.isArray(chemicalPayload.composition) ? chemicalPayload.composition : [];
    const cleanComp = rawComp.filter(c => c && (c.cas_number || c.component_name)).map(c => ({
      component_name: c.component_name || '',
      cas_number: c.cas_number || '',
      percentage: c.percentage || ''
    }));
    const primaryCas = chemicalPayload.cas_number || cleanComp[0]?.cas_number || null;

    const newChemical = {
      id: chemId,
      name: chemicalPayload.name,
      code: chemicalPayload.code,
      category: chemicalPayload.category || 'Pelarut / Perekat',
      cas_number: primaryCas,
      composition: cleanComp,
      supplier_id: chemicalPayload.supplier_id || null,
      raw_sds_id: chemicalPayload.raw_sds_id || null,
      ghs_symbols: chemicalPayload.ghs_symbols || [],
      first_aid: chemicalPayload.first_aid,
      ppe_required: chemicalPayload.ppe_required || [],
      pdf_url: pdfUrl,
      created_at: nowIso
    };

    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        // 1. Simpan master chemical
        const { data, error } = await supabase
          .from('chemicals')
          .insert([newChemical])
          .select(`
            *,
            suppliers(id, name, code, contact_info),
            raw_sds(id, title, description, pdf_url)
          `)
          .single();

        if (!error && data) {
          // 2. Buat otomatis versi 1.0 approved di sds_versions
          const initialVersion = {
            id: crypto.randomUUID ? crypto.randomUUID() : `ver-${Date.now()}`,
            chemical_id: data.id,
            raw_sds_id: data.raw_sds_id || null,
            version_number: chemicalPayload.version_number || '1.0',
            effective_date: chemicalPayload.effective_date || todayDate,
            expiry_date: chemicalPayload.expiry_date || expiryDateDefault,
            status: chemicalPayload.status || 'approved',
            pdf_url: pdfUrl,
            notes: chemicalPayload.notes || 'Initial Release - Disetujui Tim EHS'
          };

          const { data: verData } = await supabase
            .from('sds_versions')
            .insert([initialVersion])
            .select()
            .single();

          if (verData) {
            saveLocalSdsVersion(verData);
            data.sds_versions = [verData];
          }

          const normalized = normalizeChemical(data);
          saveLocalChemical(normalized);

          if (data.pdf_url) {
            import('./pdf-cache').then(m => m.cachePdf(data.pdf_url)).catch(console.warn);
          }
          return { data: normalized, error: null };
        }
      } catch (err) {
        console.warn('Insert Supabase chemicals gagal, disimpan ke cache lokal:', err);
      }
    }

    // Fallback lokal
    const localVersion = {
      id: `ver-${Date.now()}`,
      chemical_id: chemId,
      raw_sds_id: newChemical.raw_sds_id,
      version_number: chemicalPayload.version_number || '1.0',
      effective_date: chemicalPayload.effective_date || todayDate,
      expiry_date: chemicalPayload.expiry_date || expiryDateDefault,
      status: chemicalPayload.status || 'approved',
      pdf_url: pdfUrl,
      notes: chemicalPayload.notes || 'Initial Release - Disetujui Tim EHS',
      created_at: nowIso
    };

    saveLocalSdsVersion(localVersion);
    newChemical.sds_versions = [localVersion];

    const normalized = normalizeChemical(newChemical);
    saveLocalChemical(normalized);

    if (newChemical.pdf_url) {
      import('./pdf-cache').then(m => m.cachePdf(newChemical.pdf_url)).catch(console.warn);
    }
    return { data: normalized, error: null };
  },

  /**
   * Memperbarui data bahan kimia (Update ke Supabase + Cache Lokal)
   */
  async updateChemical(chemicalId, chemicalPayload, newPdfFile = null) {
    const updateFields = {
      name: chemicalPayload.name,
      code: chemicalPayload.code,
      category: chemicalPayload.category || 'Primer & Lem',
      supplier_id: chemicalPayload.supplier_id !== undefined ? (chemicalPayload.supplier_id || null) : undefined,
      raw_sds_id: chemicalPayload.raw_sds_id !== undefined ? (chemicalPayload.raw_sds_id || null) : undefined,
      ghs_symbols: chemicalPayload.ghs_symbols || [],
      first_aid: chemicalPayload.first_aid,
      ppe_required: chemicalPayload.ppe_required || []
    };

    if (chemicalPayload.composition !== undefined) {
      const cleanComp = (Array.isArray(chemicalPayload.composition) ? chemicalPayload.composition : [])
        .filter(c => c && (c.cas_number || c.component_name))
        .map(c => ({
          component_name: c.component_name || '',
          cas_number: c.cas_number || '',
          percentage: c.percentage || ''
        }));
      updateFields.composition = cleanComp;
      updateFields.cas_number = chemicalPayload.cas_number || cleanComp[0]?.cas_number || null;
    } else if (chemicalPayload.cas_number !== undefined) {
      updateFields.cas_number = chemicalPayload.cas_number || null;
    }

    if (updateFields.raw_sds_id === undefined) delete updateFields.raw_sds_id;
    if (updateFields.supplier_id === undefined) delete updateFields.supplier_id;

    if (newPdfFile) {
      try {
        const uploadedUrl = await this.uploadMsdsPdf(newPdfFile);
        if (uploadedUrl) {
          updateFields.pdf_url = uploadedUrl;
        }
      } catch (e) {
        console.warn('Gagal upload berkas PDF baru, menggunakan URL lokal:', e);
        updateFields.pdf_url = URL.createObjectURL(newPdfFile);
      }
    } else if (chemicalPayload.pdf_url) {
      updateFields.pdf_url = chemicalPayload.pdf_url;
    }

    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { data, error } = await supabase
          .from('chemicals')
          .update(updateFields)
          .eq('id', chemicalId)
          .select(`
            *,
            suppliers(id, name, code, contact_info),
            raw_sds(id, title, description, pdf_url),
            sds_versions(*)
          `)
          .single();

        if (error) throw error;

        if (data) {
          const normalized = normalizeChemical(data);
          saveLocalChemical(normalized);
          return { data: normalized, error: null };
        }
      } catch (err) {
        console.warn('Update Supabase chemicals gagal, fallback ke cache lokal:', err);
      }
    }

    // Fallback lokal
    const chemicals = getLocalChemicals();
    const existing = chemicals.find(c => c.id === chemicalId);
    const updated = {
      ...(existing || {}),
      id: chemicalId,
      ...updateFields
    };
    const normalized = normalizeChemical(updated, getLocalSdsVersions(), getLocalSuppliers());
    saveLocalChemical(normalized);
    return { data: normalized, error: null };
  },

  /**
   * Menghapus bahan kimia dari Supabase dan cache lokal
   */
  async deleteChemical(chemicalId) {
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { error } = await supabase
          .from('chemicals')
          .delete()
          .eq('id', chemicalId);

        if (error) throw error;
        deleteLocalChemical(chemicalId);
        return { success: true, error: null };
      } catch (err) {
        console.warn('Delete Supabase chemicals gagal, fallback ke cache lokal:', err);
      }
    }

    deleteLocalChemical(chemicalId);
    return { success: true, error: null };
  },

  // ---------------------------------------------------------------------------
  // MANAJEMEN DOKUMEN SDS MENTAH (RAW SDS DARI VENDOR / SUPPLIER)
  // ---------------------------------------------------------------------------
  async getAllRawSds() {
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { data, error } = await supabase
          .from('raw_sds')
          .select('*, suppliers(id, name, code, contact_info)')
          .order('created_at', { ascending: false });

        if (!error && data) {
          const normalized = data.map(r => ({
            ...r,
            supplier: r.suppliers || null
          }));
          localStorage.setItem(STORAGE_KEYS.RAW_SDS, JSON.stringify(normalized));
          return { data: normalized, error: null, source: 'supabase' };
        }
      } catch (err) {
        console.warn('Supabase getAllRawSds fallback to cache:', err);
      }
    }

    return { data: getLocalRawSds(), error: null, source: 'cache' };
  },

  async getRawSdsById(id) {
    if (!id) return { data: null, error: new Error('ID Raw SDS tidak valid') };

    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { data, error } = await supabase
          .from('raw_sds')
          .select('*, suppliers(id, name, code, contact_info)')
          .eq('id', id)
          .maybeSingle();

        if (!error && data) {
          const normalized = {
            ...data,
            supplier: data.suppliers || null
          };
          saveLocalRawSds(normalized);
          return { data: normalized, error: null, source: 'supabase' };
        }
      } catch (err) {
        console.warn('Supabase getRawSdsById fallback to cache:', err);
      }
    }

    const list = getLocalRawSds();
    const found = list.find(r => r.id === id);
    return { data: found || null, error: found ? null : new Error('Raw SDS tidak ditemukan'), source: 'cache' };
  },

  async createRawSds(rawPayload, pdfFile = null) {
    let pdfUrl = rawPayload.pdf_url || '/sample-msds.pdf';

    if (pdfFile) {
      try {
        pdfUrl = await this.uploadMsdsPdf(pdfFile);
      } catch (e) {
        console.warn('Gagal upload berkas Raw SDS ke Supabase, menggunakan file fallback lokal:', e);
        pdfUrl = URL.createObjectURL(pdfFile);
      }
    }

    const newRaw = {
      id: crypto.randomUUID ? crypto.randomUUID() : `raw-${Date.now()}`,
      supplier_id: rawPayload.supplier_id || null,
      title: rawPayload.title,
      description: rawPayload.description || '',
      pdf_url: pdfUrl,
      created_at: new Date().toISOString()
    };

    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { data, error } = await supabase
          .from('raw_sds')
          .insert([newRaw])
          .select('*, suppliers(id, name, code, contact_info)')
          .single();

        if (!error && data) {
          const normalized = {
            ...data,
            supplier: data.suppliers || null
          };
          saveLocalRawSds(normalized);
          if (normalized.pdf_url) {
            import('./pdf-cache').then(m => m.cachePdf(normalized.pdf_url)).catch(console.warn);
          }
          return { data: normalized, error: null };
        }
      } catch (err) {
        console.warn('Insert Supabase raw_sds gagal, disimpan ke cache lokal:', err);
      }
    }

    const suppliers = getLocalSuppliers();
    const normalizedLocal = {
      ...newRaw,
      supplier: newRaw.supplier_id ? (suppliers.find(s => s.id === newRaw.supplier_id) || null) : null
    };
    saveLocalRawSds(normalizedLocal);
    if (normalizedLocal.pdf_url) {
      import('./pdf-cache').then(m => m.cachePdf(normalizedLocal.pdf_url)).catch(console.warn);
    }

    // Jika sedang offline atau Supabase tidak aktif, buat notifikasi lokal
    if (!isSupabaseConfigured() || !navigator.onLine) {
      saveLocalNotification({
        id: `notif-${Date.now()}`,
        type: 'raw_sds_added',
        title: 'Dokumen SDS Raw Baru',
        message: `Dokumen SDS raw "${normalizedLocal.title}"${normalizedLocal.supplier?.name ? ' dari vendor ' + normalizedLocal.supplier.name : ''} telah ditambahkan ke sistem.`,
        entity_type: 'raw_sds',
        entity_id: normalizedLocal.id,
        metadata: {
          id: normalizedLocal.id,
          title: normalizedLocal.title,
          supplier_id: normalizedLocal.supplier_id,
          supplier_name: normalizedLocal.supplier?.name || null,
          pdf_url: normalizedLocal.pdf_url
        },
        created_at: new Date().toISOString()
      });
    }

    return { data: normalizedLocal, error: null };
  },

  async updateRawSds(id, rawPayload, newPdfFile = null) {
    const updateFields = {
      title: rawPayload.title,
      description: rawPayload.description || ''
    };

    if ('supplier_id' in rawPayload) {
      updateFields.supplier_id = rawPayload.supplier_id || null;
    }

    if (newPdfFile) {
      try {
        const uploadedUrl = await this.uploadMsdsPdf(newPdfFile);
        if (uploadedUrl) {
          updateFields.pdf_url = uploadedUrl;
        }
      } catch (e) {
        console.warn('Gagal upload update berkas Raw SDS ke Supabase:', e);
        updateFields.pdf_url = URL.createObjectURL(newPdfFile);
      }
    } else if (rawPayload.pdf_url) {
      updateFields.pdf_url = rawPayload.pdf_url;
    }

    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { data, error } = await supabase
          .from('raw_sds')
          .update(updateFields)
          .eq('id', id)
          .select('*, suppliers(id, name, code, contact_info)')
          .single();

        if (error) throw error;

        if (data) {
          const normalized = {
            ...data,
            supplier: data.suppliers || null
          };
          saveLocalRawSds(normalized);
          return { data: normalized, error: null };
        }
      } catch (err) {
        console.warn('Update Supabase raw_sds gagal, fallback update cache lokal:', err);
      }
    }

    const list = getLocalRawSds();
    const existing = list.find(r => r.id === id);
    const suppliers = getLocalSuppliers();
    const updated = {
      ...(existing || {}),
      id,
      ...updateFields
    };
    updated.supplier = updated.supplier_id ? (suppliers.find(s => s.id === updated.supplier_id) || null) : null;
    saveLocalRawSds(updated);

    // Jika sedang offline atau Supabase tidak aktif, buat notifikasi lokal
    if (!isSupabaseConfigured() || !navigator.onLine) {
      saveLocalNotification({
        id: `notif-${Date.now()}`,
        type: 'raw_sds_updated',
        title: 'Pembaruan SDS Raw Vendor',
        message: `Dokumen SDS raw "${updated.title}"${updated.supplier?.name ? ' dari vendor ' + updated.supplier.name : ''} telah diperbarui.`,
        entity_type: 'raw_sds',
        entity_id: updated.id,
        metadata: {
          id: updated.id,
          title: updated.title,
          supplier_id: updated.supplier_id,
          supplier_name: updated.supplier?.name || null,
          pdf_url: updated.pdf_url
        },
        created_at: new Date().toISOString()
      });
    }

    return { data: updated, error: null };
  },

  async deleteRawSds(id) {
    const list = getLocalRawSds();
    const existing = list.find(r => r.id === id);

    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { error } = await supabase
          .from('raw_sds')
          .delete()
          .eq('id', id);

        if (error) throw error;
      } catch (err) {
        console.warn('Delete Supabase raw_sds error:', err);
      }
    }

    deleteLocalRawSds(id);

    // Jika sedang offline atau Supabase tidak aktif, buat notifikasi lokal
    if (!isSupabaseConfigured() || !navigator.onLine) {
      saveLocalNotification({
        id: `notif-${Date.now()}`,
        type: 'raw_sds_deleted',
        title: 'Dokumen SDS Raw Dihapus',
        message: `Dokumen SDS raw "${existing?.title || 'Vendor'}" telah dihapus dari sistem.`,
        entity_type: 'raw_sds',
        entity_id: id,
        metadata: {
          id,
          title: existing?.title || ''
        },
        created_at: new Date().toISOString()
      });
    }

    return { success: true, error: null };
  },

  // ---------------------------------------------------------------------------
  // MANAJEMEN LINI PRODUKSI
  // ---------------------------------------------------------------------------
  async createProductionLine(linePayload, chemicalIds = []) {
    const lineId = crypto.randomUUID ? crypto.randomUUID() : `line-${Date.now()}`;
    const allChemicals = getLocalChemicals();
    const versions = getLocalSdsVersions();
    const suppliers = getLocalSuppliers();

    const mappedChems = (chemicalIds || [])
      .map(id => allChemicals.find(c => c.id === id))
      .filter(Boolean)
      .map(c => normalizeChemical(c, versions, suppliers));

    const nowIso = new Date().toISOString();
    const newLine = {
      id: lineId,
      name: linePayload.name,
      slug: linePayload.slug,
      location: linePayload.location || 'Area Pabrik',
      created_at: nowIso,
      updated_at: nowIso,
      chemical_ids: chemicalIds,
      chemicals: mappedChems
    };

    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        // 1. Insert ke production_lines
        const { error: lineError } = await supabase
          .from('production_lines')
          .insert([{
            id: lineId,
            name: linePayload.name,
            slug: linePayload.slug,
            location: linePayload.location,
            created_at: nowIso,
            updated_at: nowIso
          }]);

        if (lineError) throw lineError;

        // 2. Insert ke tabel pivot line_chemicals
        if (chemicalIds.length > 0) {
          const pivotRows = chemicalIds.map(cid => ({
            line_id: lineId,
            chemical_id: cid
          }));

          const { error: pivotError } = await supabase
            .from('line_chemicals')
            .insert(pivotRows);

          if (pivotError) console.warn('Gagal insert pivot line_chemicals:', pivotError);
        }

        saveLocalProductionLine(newLine);
        if (mappedChems.length > 0) {
          import('./pdf-cache').then(m => m.cacheLinePdfs(mappedChems)).catch(console.warn);
        }
        return { data: newLine, error: null };
      } catch (err) {
        console.warn('Insert Supabase production_lines gagal, disimpan lokal:', err);
      }
    }

    saveLocalProductionLine(newLine);
    if (mappedChems.length > 0) {
      import('./pdf-cache').then(m => m.cacheLinePdfs(mappedChems)).catch(console.warn);
    }
    return { data: newLine, error: null };
  },

  async updateProductionLine(lineId, linePayload, chemicalIds = null) {
    const allChemicals = getLocalChemicals();
    const versions = getLocalSdsVersions();
    const suppliers = getLocalSuppliers();

    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const nowIso = new Date().toISOString();
        // 1. Update data pokok lini
        const { data: updatedLine, error: updateError } = await supabase
          .from('production_lines')
          .update({
            name: linePayload.name,
            slug: linePayload.slug,
            location: linePayload.location,
            updated_at: nowIso
          })
          .eq('id', lineId)
          .select()
          .single();

        if (updateError) throw updateError;

        // 2. Update pivot jika chemicalIds disertakan
        if (chemicalIds !== null) {
          await supabase.from('line_chemicals').delete().eq('line_id', lineId);

          if (chemicalIds.length > 0) {
            const pivotRows = chemicalIds.map(cid => ({
              line_id: lineId,
              chemical_id: cid
            }));
            await supabase.from('line_chemicals').insert(pivotRows);
          }
        }

        const lines = getLocalProductionLines();
        const existing = lines.find(l => l.id === lineId);
        const activeChemIds = chemicalIds !== null ? chemicalIds : (existing?.chemical_ids || []);
        const mappedChems = activeChemIds
          .map(id => allChemicals.find(c => c.id === id))
          .filter(Boolean)
          .map(c => normalizeChemical(c, versions, suppliers));

        const merged = {
          ...(existing || {}),
          ...updatedLine,
          chemical_ids: activeChemIds,
          chemicals: mappedChems
        };
        saveLocalProductionLine(merged);
        if (mappedChems.length > 0) {
          import('./pdf-cache').then(m => m.cacheLinePdfs(mappedChems)).catch(console.warn);
        }
        return { data: merged, error: null };
      } catch (err) {
        console.warn('Update Supabase production_lines gagal, fallback ke cache:', err);
      }
    }

    // Fallback lokal
    const lines = getLocalProductionLines();
    const existing = lines.find(l => l.id === lineId);
    if (!existing) {
      return { data: null, error: new Error('Lini tidak ditemukan') };
    }

    const activeChemIds = chemicalIds !== null ? chemicalIds : (existing?.chemical_ids || []);
    const mappedChems = activeChemIds
      .map(id => allChemicals.find(c => c.id === id))
      .filter(Boolean)
      .map(c => normalizeChemical(c, versions, suppliers));

    const updated = {
      ...existing,
      name: linePayload.name,
      slug: linePayload.slug,
      location: linePayload.location,
      chemical_ids: activeChemIds,
      chemicals: mappedChems,
      updated_at: new Date().toISOString()
    };

    saveLocalProductionLine(updated);
    if (mappedChems.length > 0) {
      import('./pdf-cache').then(m => m.cacheLinePdfs(mappedChems)).catch(console.warn);
    }
    return { data: updated, error: null };
  },

  async deleteProductionLine(lineId) {
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { error } = await supabase
          .from('production_lines')
          .delete()
          .eq('id', lineId);

        if (error) throw error;
        deleteLocalProductionLine(lineId);
        return { success: true, error: null };
      } catch (err) {
        console.warn('Delete Supabase production_lines gagal, fallback ke cache:', err);
      }
    }

    deleteLocalProductionLine(lineId);
    return { success: true, error: null };
  },

  async addChemicalToLine(lineId, chemicalId) {
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { error } = await supabase
          .from('line_chemicals')
          .insert([{ line_id: lineId, chemical_id: chemicalId }]);

        if (error && !error.message.includes('duplicate')) throw error;
      } catch (err) {
        console.warn('Gagal insert pivot Supabase, sinkron ke cache:', err);
      }
    }

    const lines = getLocalProductionLines();
    const line = lines.find(l => l.id === lineId);
    if (line) {
      if (!line.chemical_ids) line.chemical_ids = [];
      if (!line.chemical_ids.includes(chemicalId)) {
        line.chemical_ids.push(chemicalId);
      }

      const allChemicals = getLocalChemicals();
      const chemObj = allChemicals.find(c => c.id === chemicalId);
      if (chemObj) {
        if (!Array.isArray(line.chemicals)) line.chemicals = [];
        if (!line.chemicals.some(c => c.id === chemicalId)) {
          const normalized = normalizeChemical(chemObj, getLocalSdsVersions(), getLocalSuppliers());
          line.chemicals.push(normalized);
        }
        if (chemObj.pdf_url) {
          import('./pdf-cache').then(m => m.cachePdf(chemObj.pdf_url)).catch(console.warn);
        }
      }

      line.updated_at = new Date().toISOString();
      saveLocalProductionLine(line);
      if (isSupabaseConfigured() && navigator.onLine) {
        supabase.from('production_lines').update({ updated_at: line.updated_at }).eq('id', lineId).catch(() => {});
      }
    }
    return { success: true };
  },

  async removeChemicalFromLine(lineId, chemicalId) {
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { error } = await supabase
          .from('line_chemicals')
          .delete()
          .eq('line_id', lineId)
          .eq('chemical_id', chemicalId);

        if (error) throw error;
      } catch (err) {
        console.warn('Gagal delete pivot Supabase, sinkron ke cache:', err);
      }
    }

    const lines = getLocalProductionLines();
    const line = lines.find(l => l.id === lineId);
    if (line) {
      if (line.chemical_ids) {
        line.chemical_ids = line.chemical_ids.filter(id => id !== chemicalId);
      }
      if (Array.isArray(line.chemicals)) {
        line.chemicals = line.chemicals.filter(c => c.id !== chemicalId);
      }
      line.updated_at = new Date().toISOString();
      saveLocalProductionLine(line);
      if (isSupabaseConfigured() && navigator.onLine) {
        supabase.from('production_lines').update({ updated_at: line.updated_at }).eq('id', lineId).catch(() => {});
      }
    }
    return { success: true };
  },

  // ---------------------------------------------------------------------------
  // MANAJEMEN NOTIFIKASI SISTEM
  // ---------------------------------------------------------------------------
  async getAllNotifications() {
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { data, error } = await supabase
          .from('notifications')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(60);

        if (!error && data) {
          localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(data));
          return { data, error: null, source: 'supabase' };
        }
      } catch (err) {
        console.warn('Supabase getAllNotifications fallback to cache:', err);
      }
    }

    return { data: getLocalNotifications(), error: null, source: 'cache' };
  },

  async createNotification(payload) {
    const newNotif = {
      id: crypto.randomUUID ? crypto.randomUUID() : `notif-${Date.now()}`,
      type: payload.type,
      title: payload.title,
      message: payload.message,
      entity_type: payload.entity_type,
      entity_id: payload.entity_id || null,
      metadata: payload.metadata || {},
      created_at: new Date().toISOString()
    };

    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { data, error } = await supabase
          .from('notifications')
          .insert([newNotif])
          .select()
          .single();

        if (!error && data) {
          saveLocalNotification(data);
          return { data, error: null };
        }
      } catch (err) {
        console.warn('Insert Supabase notification gagal, fallback ke lokal:', err);
      }
    }

    saveLocalNotification(newNotif);
    return { data: newNotif, error: null };
  },

  async deleteNotification(notifId) {
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { error } = await supabase
          .from('notifications')
          .delete()
          .eq('id', notifId);

        if (error) throw error;
      } catch (err) {
        console.warn('Delete Supabase notification gagal, fallback ke lokal:', err);
      }
    }

    const list = getLocalNotifications().filter(n => n.id !== notifId);
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(list));
    return { success: true };
  },

  // ---------------------------------------------------------------------------
  // MANAJEMEN PEMASOK / SUPPLIERS (EHS COMPLIANCE)
  // ---------------------------------------------------------------------------
  async getAllSuppliers() {
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { data, error } = await supabase
          .from('suppliers')
          .select('*')
          .order('name', { ascending: true });

        if (!error && data) {
          localStorage.setItem(STORAGE_KEYS.SUPPLIERS, JSON.stringify(data));
          return { data, error: null, source: 'supabase' };
        }
      } catch (err) {
        console.warn('Supabase getAllSuppliers gagal, fallback ke cache:', err);
      }
    }

    return { data: getLocalSuppliers(), error: null, source: 'cache' };
  },

  async createSupplier(payload) {
    const supplierId = crypto.randomUUID ? crypto.randomUUID() : `sup-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const newSup = {
      id: supplierId,
      name: payload.name,
      code: payload.code ? payload.code.toUpperCase() : null,
      contact_info: payload.contact_info || null,
      created_at: nowIso
    };

    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { data, error } = await supabase
          .from('suppliers')
          .insert([newSup])
          .select()
          .single();

        if (!error && data) {
          saveLocalSupplier(data);
          return { data, error: null };
        }
        if (error) throw error;
      } catch (err) {
        console.warn('Insert Supabase supplier gagal, simpan ke lokal:', err);
      }
    }

    saveLocalSupplier(newSup);
    return { data: newSup, error: null };
  },

  async updateSupplier(id, payload) {
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const updateFields = {
          name: payload.name,
          code: payload.code ? payload.code.toUpperCase() : null,
          contact_info: payload.contact_info || null
        };

        const { data, error } = await supabase
          .from('suppliers')
          .update(updateFields)
          .eq('id', id)
          .select()
          .single();

        if (!error && data) {
          saveLocalSupplier(data);
          return { data, error: null };
        }
        if (error) throw error;
      } catch (err) {
        console.warn('Update Supabase supplier gagal, fallback ke lokal:', err);
      }
    }

    const list = getLocalSuppliers();
    const existing = list.find(s => s.id === id);
    const updated = {
      ...(existing || {}),
      id,
      name: payload.name,
      code: payload.code ? payload.code.toUpperCase() : null,
      contact_info: payload.contact_info || null
    };
    saveLocalSupplier(updated);
    return { data: updated, error: null };
  },

  async deleteSupplier(id) {
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { error } = await supabase
          .from('suppliers')
          .delete()
          .eq('id', id);

        if (error) throw error;
      } catch (err) {
        console.warn('Delete Supabase supplier gagal:', err);
      }
    }

    deleteLocalSupplier(id);

    // Lepas relasi supplier_id pada cache lokal chemicals
    const chems = getLocalChemicals();
    chems.forEach(c => {
      if (c.supplier_id === id) {
        c.supplier_id = null;
        c.suppliers = null;
        c.supplier = null;
        c.supplier_name = null;
      }
    });
    localStorage.setItem(STORAGE_KEYS.CHEMICALS, JSON.stringify(chems));

    return { success: true, error: null };
  },

  // ---------------------------------------------------------------------------
  // MANAJEMEN RIWAYAT VERSI DOKUMEN (sds_versions - AUDIT TRAIL & LIFECYCLE)
  // ---------------------------------------------------------------------------
  async getChemicalVersions(chemicalId) {
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { data, error } = await supabase
          .from('sds_versions')
          .select(`
            *,
            raw_sds(id, title, description, pdf_url)
          `)
          .eq('chemical_id', chemicalId)
          .order('effective_date', { ascending: false });

        if (!error && data) {
          // Sinkronkan ke cache lokal
          data.forEach(v => saveLocalSdsVersion(v));
          return { data: sortSdsVersions(data), error: null, source: 'supabase' };
        }
      } catch (err) {
        console.warn('Supabase getChemicalVersions gagal, fallback ke cache:', err);
      }
    }

    const allVersions = getLocalSdsVersions();
    const chemVersions = allVersions.filter(v => v.chemical_id === chemicalId);
    return { data: sortSdsVersions(chemVersions), error: null, source: 'cache' };
  },

  async createSdsVersion(payload, pdfFile = null) {
    const versionId = crypto.randomUUID ? crypto.randomUUID() : `ver-${Date.now()}`;
    const nowIso = new Date().toISOString();
    let finalPdfUrl = payload.pdf_url || null;

    // Unggah file jika file fisik disertakan
    if (pdfFile && isSupabaseConfigured() && navigator.onLine) {
      try {
        const fileExt = pdfFile.name.split('.').pop();
        const fileName = `sds-${payload.chemical_id}-v${payload.version_number.replace(/[^a-zA-Z0-9]/g, '_')}-${Date.now()}.${fileExt}`;
        const filePath = `sds-versions/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from('msds-files')
          .upload(filePath, pdfFile, {
            cacheControl: '3600',
            upsert: false
          });

        if (!uploadError) {
          const { data: publicUrlData } = supabase.storage
            .from('msds-files')
            .getPublicUrl(filePath);

          finalPdfUrl = publicUrlData?.publicUrl || null;
        } else {
          console.warn('Gagal upload PDF versi ke Supabase Storage:', uploadError);
        }
      } catch (uploadErr) {
        console.warn('Error uploading version PDF:', uploadErr);
      }
    }

    const newVersion = {
      id: versionId,
      chemical_id: payload.chemical_id,
      raw_sds_id: payload.raw_sds_id || null,
      version_number: payload.version_number,
      effective_date: payload.effective_date || nowIso.split('T')[0],
      expiry_date: payload.expiry_date || null,
      status: payload.status || 'draft',
      pdf_url: finalPdfUrl,
      notes: payload.notes || null,
      pic: payload.pic || 'Tim EHS PT Adis',
      created_at: nowIso
    };

    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        // Otomatisasi: Jika versi baru di-approve, arsipkan versi lama yang saat ini approved
        if (newVersion.status === 'approved') {
          await supabase
            .from('sds_versions')
            .update({ status: 'archived' })
            .eq('chemical_id', payload.chemical_id)
            .eq('status', 'approved');

          // Sinkronkan juga pdf_url di tabel chemicals untuk kompatibilitas mundur
          if (finalPdfUrl) {
            await supabase
              .from('chemicals')
              .update({ pdf_url: finalPdfUrl, updated_at: nowIso })
              .eq('id', payload.chemical_id);
          }
        }

        const { data, error } = await supabase
          .from('sds_versions')
          .insert([newVersion])
          .select(`
            *,
            raw_sds(id, title, description, pdf_url)
          `)
          .single();

        if (!error && data) {
          saveLocalSdsVersion(data);

          // Update cache lokal versi lama
          if (newVersion.status === 'approved') {
            const allVersions = getLocalSdsVersions();
            allVersions.forEach(v => {
              if (v.chemical_id === payload.chemical_id && v.id !== data.id && v.status === 'approved') {
                v.status = 'archived';
              }
            });
            localStorage.setItem(STORAGE_KEYS.SDS_VERSIONS, JSON.stringify(allVersions));

            // Update cache lokal chemical
            const allChems = getLocalChemicals();
            const chem = allChems.find(c => c.id === payload.chemical_id);
            if (chem) {
              chem.pdf_url = finalPdfUrl;
              chem.active_version = data;
              saveLocalChemical(chem);
            }
          }

          return { data, error: null };
        }
        if (error) throw error;
      } catch (err) {
        console.warn('Insert Supabase sds_version gagal, fallback simpan lokal:', err);
      }
    }

    // Fallback lokal
    if (newVersion.status === 'approved') {
      const allVersions = getLocalSdsVersions();
      allVersions.forEach(v => {
        if (v.chemical_id === payload.chemical_id && v.status === 'approved') {
          v.status = 'archived';
        }
      });
      localStorage.setItem(STORAGE_KEYS.SDS_VERSIONS, JSON.stringify(allVersions));

      const allChems = getLocalChemicals();
      const chem = allChems.find(c => c.id === payload.chemical_id);
      if (chem) {
        chem.pdf_url = finalPdfUrl;
        chem.active_version = newVersion;
        saveLocalChemical(chem);
      }
    }

    saveLocalSdsVersion(newVersion);
    return { data: newVersion, error: null };
  },

  async updateSdsVersion(id, payload, pdfFile = null) {
    let finalPdfUrl = payload.pdf_url;

    if (pdfFile && isSupabaseConfigured() && navigator.onLine) {
      try {
        const fileExt = pdfFile.name.split('.').pop();
        const fileName = `sds-${payload.chemical_id || 'chem'}-v${id}-${Date.now()}.${fileExt}`;
        const filePath = `sds-versions/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from('msds-files')
          .upload(filePath, pdfFile, {
            cacheControl: '3600',
            upsert: false
          });

        if (!uploadError) {
          const { data: publicUrlData } = supabase.storage
            .from('msds-files')
            .getPublicUrl(filePath);

          finalPdfUrl = publicUrlData?.publicUrl || null;
        }
      } catch (uploadErr) {
        console.warn('Error uploading version PDF update:', uploadErr);
      }
    }

    const updateFields = {
      ...payload
    };
    if (finalPdfUrl !== undefined) {
      updateFields.pdf_url = finalPdfUrl;
    }

    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        // Jika di-approve, arsipkan versi lain dari bahan yang sama
        if (updateFields.status === 'approved' && payload.chemical_id) {
          await supabase
            .from('sds_versions')
            .update({ status: 'archived' })
            .eq('chemical_id', payload.chemical_id)
            .neq('id', id)
            .eq('status', 'approved');

          if (finalPdfUrl) {
            await supabase
              .from('chemicals')
              .update({ pdf_url: finalPdfUrl, updated_at: new Date().toISOString() })
              .eq('id', payload.chemical_id);
          }
        }

        const { data, error } = await supabase
          .from('sds_versions')
          .update(updateFields)
          .eq('id', id)
          .select(`
            *,
            raw_sds(id, title, description, pdf_url)
          `)
          .single();

        if (!error && data) {
          saveLocalSdsVersion(data);
          return { data, error: null };
        }
        if (error) throw error;
      } catch (err) {
        console.warn('Update Supabase sds_version gagal, fallback simpan lokal:', err);
      }
    }

    const allVersions = getLocalSdsVersions();
    const existing = allVersions.find(v => v.id === id);
    const updated = {
      ...(existing || {}),
      id,
      ...updateFields
    };

    if (updated.status === 'approved' && updated.chemical_id) {
      allVersions.forEach(v => {
        if (v.chemical_id === updated.chemical_id && v.id !== id && v.status === 'approved') {
          v.status = 'archived';
        }
      });
      localStorage.setItem(STORAGE_KEYS.SDS_VERSIONS, JSON.stringify(allVersions));

      const allChems = getLocalChemicals();
      const chem = allChems.find(c => c.id === updated.chemical_id);
      if (chem) {
        chem.pdf_url = updated.pdf_url || chem.pdf_url;
        chem.active_version = updated;
        saveLocalChemical(chem);
      }
    }

    saveLocalSdsVersion(updated);
    return { data: updated, error: null };
  },

  async deleteSdsVersion(id) {
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { error } = await supabase
          .from('sds_versions')
          .delete()
          .eq('id', id);

        if (error) throw error;
      } catch (err) {
        console.warn('Delete Supabase sds_version gagal:', err);
      }
    }

    deleteLocalSdsVersion(id);
    return { success: true, error: null };
  },

  // ==========================================
  // USERS MANAGEMENT (MANAJEMEN AKUN ADMIN)
  // ==========================================
  async getAllUsers() {
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { data, error } = await supabase.rpc('get_all_users');
        if (!error && Array.isArray(data)) {
          localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(data));
          return { data, error: null };
        }
        if (error) console.warn('Supabase rpc get_all_users error:', error);
      } catch (err) {
        console.warn('Gagal memuat users dari Supabase, fallback ke cache lokal:', err);
      }
    }
    return { data: getLocalUsers(), error: null };
  },

  async createAdminUser({ username, name, email, password, is_active = true }) {
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { data, error } = await supabase.rpc('create_admin_user', {
          p_username: username,
          p_name: name,
          p_email: email || null,
          p_password: password,
          p_is_active: is_active
        });

        if (error) throw error;
        if (data && data.success === false) {
          throw new Error(data.error || 'Gagal menambahkan akun admin.');
        }

        if (data?.user) {
          saveLocalUser(data.user);
          return { data: data.user, error: null };
        }
      } catch (err) {
        console.error('Error createAdminUser Supabase:', err);
        return { data: null, error: err };
      }
    }

    // Fallback Offline
    const users = getLocalUsers();
    const cleanUser = (username || '').trim().toLowerCase();
    if (users.some(u => u.username.toLowerCase() === cleanUser)) {
      return { data: null, error: new Error(`Username "${cleanUser}" sudah terdaftar di cache lokal.`) };
    }
    const newUser = {
      id: crypto.randomUUID ? crypto.randomUUID() : `user-${Date.now()}`,
      username: cleanUser,
      name: name.trim(),
      email: (email || '').trim() || null,
      role: 'admin',
      is_active: Boolean(is_active),
      created_at: new Date().toISOString()
    };
    saveLocalUser(newUser);
    return { data: newUser, error: null };
  },

  async updateAdminUser(userId, { name, email, is_active }) {
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { data, error } = await supabase.rpc('update_admin_user', {
          p_user_id: userId,
          p_name: name,
          p_email: email || null,
          p_is_active: is_active
        });

        if (error) throw error;
        if (data && data.success === false) {
          throw new Error(data.error || 'Gagal memperbarui akun admin.');
        }
      } catch (err) {
        console.error('Error updateAdminUser Supabase:', err);
        return { data: null, error: err };
      }
    }

    // Update local cache
    const users = getLocalUsers();
    const target = users.find(u => u.id === userId);
    if (target) {
      target.name = name.trim();
      target.email = (email || '').trim() || null;
      if (typeof is_active === 'boolean') target.is_active = is_active;
      target.updated_at = new Date().toISOString();
      saveLocalUser(target);
      return { data: target, error: null };
    }
    return { data: { id: userId, name, email, is_active }, error: null };
  },

  async resetAdminPassword(userId, newPassword) {
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { data, error } = await supabase.rpc('reset_admin_password', {
          p_user_id: userId,
          p_new_password: newPassword
        });

        if (error) throw error;
        if (data && data.success === false) {
          throw new Error(data.error || 'Gagal mereset kata sandi.');
        }
        return { success: true, error: null };
      } catch (err) {
        console.error('Error resetAdminPassword Supabase:', err);
        return { success: false, error: err };
      }
    }

    return { success: true, error: null };
  },

  async deleteAdminUser(userId, currentUserId) {
    if (userId === currentUserId) {
      return { success: false, error: new Error('Anda tidak dapat menghapus akun Anda sendiri.') };
    }

    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { data, error } = await supabase.rpc('delete_admin_user', {
          p_user_id: userId,
          p_current_user_id: currentUserId
        });

        if (error) throw error;
        if (data && data.success === false) {
          throw new Error(data.error || 'Gagal menghapus akun.');
        }
      } catch (err) {
        console.error('Error deleteAdminUser Supabase:', err);
        return { success: false, error: err };
      }
    }

    deleteLocalUser(userId);
    return { success: true, error: null };
  }
};
