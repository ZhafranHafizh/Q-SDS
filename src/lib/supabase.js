import { createClient } from '@supabase/supabase-js';
import { INITIAL_CHEMICALS, INITIAL_PRODUCTION_LINES, INITIAL_NOTIFICATIONS, INITIAL_RAW_SDS } from './mock-seed';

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
const STORAGE_KEYS = {
  CHEMICALS: 'msds_cached_chemicals_v1',
  LINES: 'msds_cached_lines_v1',
  PIVOT: 'msds_cached_pivot_v1',
  NOTIFICATIONS: 'msds_cached_notifications_v1',
  RAW_SDS: 'msds_cached_raw_sds_v1'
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
}
initLocalStorage();

export function getLocalRawSds() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.RAW_SDS);
    return raw ? JSON.parse(raw) : INITIAL_RAW_SDS;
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
  return chemical;
}

export function deleteLocalChemical(chemicalId) {
  const list = getLocalChemicals();
  const filtered = list.filter(c => c.id !== chemicalId);
  localStorage.setItem(STORAGE_KEYS.CHEMICALS, JSON.stringify(filtered));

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
   * Mengikuti pola spesifikasi:
   * supabase.from('production_lines').select('*, chemicals(*)').eq('slug', slug).single()
   */
  async getLineBySlug(slug) {
    // 1. Coba fetch dari Supabase jika dikonfigurasi & ada koneksi
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { data, error } = await supabase
          .from('production_lines')
          .select('*, chemicals(*)')
          .eq('slug', slug)
          .single();

        if (!error && data) {
          if (Array.isArray(data.chemicals)) {
            data.chemical_ids = data.chemicals.map(c => typeof c === 'object' && c !== null ? c.id : c).filter(Boolean);
            data.chemicals.forEach(c => saveLocalChemical(c));
          }
          // Sinkronkan ke cache lokal untuk akses offline di kemudian hari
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

    const compiledData = {
      ...line,
      chemicals: lineChemicals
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
          .select('*, chemicals(*)')
          .order('name', { ascending: true });

        if (!error && data) {
          data.forEach(line => {
            if (Array.isArray(line.chemicals)) {
              line.chemical_ids = line.chemicals.map(c => typeof c === 'object' && c !== null ? c.id : c).filter(Boolean);
              line.chemicals.forEach(c => saveLocalChemical(c));
            } else {
              line.chemical_ids = line.chemical_ids || [];
            }
          });

          // SANGAT KRUSIAL: Simpan seluruh lini beserta relasi bahan kimianya ke cache lokal!
          localStorage.setItem(STORAGE_KEYS.LINES, JSON.stringify(data));

          return { data, error: null, source: 'supabase' };
        }
      } catch (err) {
        console.warn('Supabase getAllLines fallback to cache:', err);
      }
    }

    const lines = getLocalProductionLines();
    const chemicals = getLocalChemicals();
    const mapped = lines.map(line => {
      let chems = [];
      if (Array.isArray(line.chemicals) && line.chemicals.length > 0 && typeof line.chemicals[0] === 'object' && line.chemicals[0].id) {
        chems = line.chemicals;
      } else if (Array.isArray(line.chemical_ids)) {
        chems = (line.chemical_ids || []).map(id => chemicals.find(c => c.id === id)).filter(Boolean);
      }
      return {
        ...line,
        chemicals: chems,
        chemical_ids: chems.map(c => c.id)
      };
    });

    return { data: mapped, error: null, source: 'cache' };
  },

  /**
   * Mengambil semua daftar bahan kimia (dan menyimpan ke cache lokal)
   */
  async getAllChemicals() {
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { data, error } = await supabase
          .from('chemicals')
          .select('*, raw_sds(*)')
          .order('name', { ascending: true });

        if (!error && data) {
          localStorage.setItem(STORAGE_KEYS.CHEMICALS, JSON.stringify(data));
          return { data, error: null, source: 'supabase' };
        }
      } catch (err) {
        console.warn('Supabase getAllChemicals fallback to cache:', err);
      }
    }

    const rawList = getLocalRawSds();
    const chems = getLocalChemicals();
    const mapped = chems.map(c => ({
      ...c,
      raw_sds: c.raw_sds || rawList.find(r => r.id === c.raw_sds_id) || null
    }));
    return { data: mapped, error: null, source: 'cache' };
  },

  /**
   * Mengambil data detail satu bahan kimia beserta lini produksi yang menggunakannya
   */
  async getChemicalById(idOrCode) {
    if (!idOrCode) return { data: null, error: new Error('ID atau kode bahan kimia tidak valid') };

    // 1. Coba dari Supabase jika online
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrCode);
        let query = supabase.from('chemicals').select('*, raw_sds(*)');
        if (isUuid) {
          query = query.eq('id', idOrCode);
        } else {
          query = query.or(`code.ilike.${idOrCode},id.eq.${idOrCode}`);
        }

        const { data: chemData, error: chemError } = await query.maybeSingle();

        if (!chemError && chemData) {
          saveLocalChemical(chemData);

          // Ambil relasi lini produksi yang menggunakan bahan ini
          const { data: pivotRows } = await supabase
            .from('line_chemicals')
            .select('line_id, production_lines(*)')
            .eq('chemical_id', chemData.id);

          const lines = (pivotRows || [])
            .map(p => p.production_lines)
            .filter(Boolean);

          const compiled = {
            ...chemData,
            production_lines: lines
          };
          return { data: compiled, error: null, source: 'supabase' };
        }
      } catch (err) {
        console.warn('Supabase getChemicalById fallback to cache:', err);
      }
    }

    // 2. Fallback Cache Lokal
    const cachedChems = getLocalChemicals();
    const cachedLines = getLocalProductionLines();
    const cachedRaw = getLocalRawSds();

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

    return {
      data: {
        ...chem,
        raw_sds: rawSds,
        production_lines: matchedLines
      },
      error: null,
      source: 'cache'
    };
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
        
        const { data, error } = await supabase.storage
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

    const newChemical = {
      id: crypto.randomUUID ? crypto.randomUUID() : `chm-${Date.now()}`,
      name: chemicalPayload.name,
      code: chemicalPayload.code,
      category: chemicalPayload.category || 'Pelarut / Perekat',
      raw_sds_id: chemicalPayload.raw_sds_id || null,
      ghs_symbols: chemicalPayload.ghs_symbols || [],
      first_aid: chemicalPayload.first_aid,
      ppe_required: chemicalPayload.ppe_required || [],
      pdf_url: pdfUrl,
      created_at: new Date().toISOString()
    };

    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { data, error } = await supabase
          .from('chemicals')
          .insert([newChemical])
          .select('*, raw_sds(*)')
          .single();

        if (!error && data) {
          saveLocalChemical(data);
          if (data.pdf_url) {
            import('./pdf-cache').then(m => m.cachePdf(data.pdf_url)).catch(console.warn);
          }
          return { data, error: null };
        }
      } catch (err) {
        console.warn('Insert Supabase chemicals gagal, disimpan ke cache lokal:', err);
      }
    }

    saveLocalChemical(newChemical);
    if (newChemical.pdf_url) {
      import('./pdf-cache').then(m => m.cachePdf(newChemical.pdf_url)).catch(console.warn);
    }
    return { data: newChemical, error: null };
  },

  /**
   * Memperbarui data bahan kimia (Update ke Supabase + Cache Lokal)
   */
  async updateChemical(chemicalId, chemicalPayload, newPdfFile = null) {
    const updateFields = {
      name: chemicalPayload.name,
      code: chemicalPayload.code,
      category: chemicalPayload.category || 'Primer & Lem',
      raw_sds_id: chemicalPayload.raw_sds_id !== undefined ? (chemicalPayload.raw_sds_id || null) : undefined,
      ghs_symbols: chemicalPayload.ghs_symbols || [],
      first_aid: chemicalPayload.first_aid,
      ppe_required: chemicalPayload.ppe_required || []
    };

    if (updateFields.raw_sds_id === undefined) {
      delete updateFields.raw_sds_id;
    }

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
          .select('*, raw_sds(*)')
          .single();

        if (error) throw error;

        if (data) {
          saveLocalChemical(data);
          return { data, error: null };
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
    saveLocalChemical(updated);
    return { data: updated, error: null };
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
  /**
   * Mengambil semua daftar berkas SDS Mentah
   */
  async getAllRawSds() {
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { data, error } = await supabase
          .from('raw_sds')
          .select('*')
          .order('created_at', { ascending: false });

        if (!error && data) {
          localStorage.setItem(STORAGE_KEYS.RAW_SDS, JSON.stringify(data));
          return { data, error: null, source: 'supabase' };
        }
      } catch (err) {
        console.warn('Supabase getAllRawSds fallback to cache:', err);
      }
    }

    return { data: getLocalRawSds(), error: null, source: 'cache' };
  },

  /**
   * Mengambil satu data SDS Mentah berdasarkan ID
   */
  async getRawSdsById(id) {
    if (!id) return { data: null, error: new Error('ID Raw SDS tidak valid') };

    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        const { data, error } = await supabase
          .from('raw_sds')
          .select('*')
          .eq('id', id)
          .maybeSingle();

        if (!error && data) {
          saveLocalRawSds(data);
          return { data, error: null, source: 'supabase' };
        }
      } catch (err) {
        console.warn('Supabase getRawSdsById fallback to cache:', err);
      }
    }

    const list = getLocalRawSds();
    const found = list.find(r => r.id === id);
    return { data: found || null, error: found ? null : new Error('Raw SDS tidak ditemukan'), source: 'cache' };
  },

  /**
   * Menyimpan dokumen SDS Mentah baru
   */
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
          .select()
          .single();

        if (!error && data) {
          saveLocalRawSds(data);
          if (data.pdf_url) {
            import('./pdf-cache').then(m => m.cachePdf(data.pdf_url)).catch(console.warn);
          }
          return { data, error: null };
        }
      } catch (err) {
        console.warn('Insert Supabase raw_sds gagal, disimpan ke cache lokal:', err);
      }
    }

    saveLocalRawSds(newRaw);
    if (newRaw.pdf_url) {
      import('./pdf-cache').then(m => m.cachePdf(newRaw.pdf_url)).catch(console.warn);
    }
    return { data: newRaw, error: null };
  },

  /**
   * Memperbarui dokumen SDS Mentah
   */
  async updateRawSds(id, rawPayload, newPdfFile = null) {
    const updateFields = {
      title: rawPayload.title,
      description: rawPayload.description || ''
    };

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
          .select()
          .single();

        if (error) throw error;

        if (data) {
          saveLocalRawSds(data);
          return { data, error: null };
        }
      } catch (err) {
        console.warn('Update Supabase raw_sds gagal, fallback update cache lokal:', err);
      }
    }

    const list = getLocalRawSds();
    const existing = list.find(r => r.id === id);
    const updated = {
      ...(existing || {}),
      id,
      ...updateFields
    };
    saveLocalRawSds(updated);
    return { data: updated, error: null };
  },

  /**
   * Menghapus dokumen SDS Mentah
   */
  async deleteRawSds(id) {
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
    return { success: true, error: null };
  },

  /**
   * Membuat lini produksi baru beserta pemetaan bahan kimianya
   */
  async createProductionLine(linePayload, chemicalIds = []) {
    const lineId = crypto.randomUUID ? crypto.randomUUID() : `line-${Date.now()}`;
    const allChemicals = getLocalChemicals();
    const mappedChems = (chemicalIds || []).map(id => allChemicals.find(c => c.id === id)).filter(Boolean);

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
        const { data: lineData, error: lineError } = await supabase
          .from('production_lines')
          .insert([{
            id: lineId,
            name: linePayload.name,
            slug: linePayload.slug,
            location: linePayload.location,
            created_at: nowIso,
            updated_at: nowIso
          }])
          .select()
          .single();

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

  /**
   * Mengubah data lini produksi dan mapping bahan kimianya
   */
  async updateProductionLine(lineId, linePayload, chemicalIds = null) {
    const allChemicals = getLocalChemicals();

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
          // Hapus pivot lama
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
        const mappedChems = activeChemIds.map(id => allChemicals.find(c => c.id === id)).filter(Boolean);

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
    const mappedChems = activeChemIds.map(id => allChemicals.find(c => c.id === id)).filter(Boolean);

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

  /**
   * Menghapus lini produksi beserta relasi pivotnya
   */
  async deleteProductionLine(lineId) {
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        // Karena CASCADE, line_chemicals otomatis terhapus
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

  /**
   * Menghubungkan bahan kimia ke lini produksi tertentu
   */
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

      // Pastikan array objek line.chemicals juga diperbarui
      const allChemicals = getLocalChemicals();
      const chemObj = allChemicals.find(c => c.id === chemicalId);
      if (chemObj) {
        if (!Array.isArray(line.chemicals)) line.chemicals = [];
        if (!line.chemicals.some(c => c.id === chemicalId)) {
          line.chemicals.push(chemObj);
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

  /**
   * Melepas bahan kimia dari lini produksi tertentu
   */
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

  /**
   * Mengambil semua notifikasi sistem (terbaru terlebih dahulu)
   */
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

  /**
   * Menyimpan notifikasi baru (Insert ke Supabase + Cache Lokal)
   */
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

  /**
   * Menghapus notifikasi
   */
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
  }
};

