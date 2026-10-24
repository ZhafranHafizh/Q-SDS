/**
 * Compliance & Document Lifecycle Utilities (EHS Compliance)
 * Standar audit keselamatan bahan kimia industri pabrik alas kaki (Q-SDS)
 */

/**
 * Format string tanggal ke format standar Indonesia (contoh: 24 Okt 2026)
 * @param {string|Date} dateVal 
 * @returns {string}
 */
export function formatComplianceDate(dateVal) {
  if (!dateVal) return '-';
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return String(dateVal);
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    }).format(d);
  } catch {
    return String(dateVal);
  }
}

/**
 * Format string tanggal dan waktu ke format standar Indonesia (contoh: 04 Okt 2026, 16:24 WIB)
 * @param {string|Date} dateVal 
 * @returns {string}
 */
export function formatComplianceDateTime(dateVal) {
  if (!dateVal) return '-';
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return String(dateVal);
    const datePart = new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    }).format(d);
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${datePart}, ${hours}:${minutes} WIB`;
  } catch {
    return String(dateVal);
  }
}

/**
 * Menghitung selisih hari dari hari ini ke tanggal kedaluwarsa
 * @param {string|Date} expiryDate 
 * @returns {number|null} Positif = hari tersisa, Negatif = lewat kedaluwarsa, null jika tanggal tidak valid
 */
export function getDaysRemaining(expiryDate) {
  if (!expiryDate) return null;
  const exp = new Date(expiryDate);
  if (isNaN(exp.getTime())) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  exp.setHours(0, 0, 0, 0);

  const diffTime = exp.getTime() - today.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

/**
 * Mendeteksi apakah dokumen SDS sudah lewat tanggal kedaluwarsa (expired)
 * @param {Object|string|Date} target - Objek sds_version, chemical, atau string tanggal
 * @returns {boolean}
 */
export function isExpired(target) {
  if (!target) return false;
  const expiryDate = typeof target === 'string' || target instanceof Date
    ? target
    : (target.expiry_date || target.active_version?.expiry_date);

  if (!expiryDate) return false;
  const days = getDaysRemaining(expiryDate);
  return days !== null && days < 0;
}

/**
 * Mendeteksi apakah dokumen SDS mendekati batas kedaluwarsa dalam N hari ke depan (default 90 hari)
 * @param {Object|string|Date} target - Objek sds_version, chemical, atau string tanggal
 * @param {number} daysThreshold - Ambang batas hari (default: 90)
 * @returns {boolean}
 */
export function isNearExpiry(target, daysThreshold = 90) {
  if (!target) return false;
  const expiryDate = typeof target === 'string' || target instanceof Date
    ? target
    : (target.expiry_date || target.active_version?.expiry_date);

  if (!expiryDate) return false;
  const days = getDaysRemaining(expiryDate);
  return days !== null && days >= 0 && days <= daysThreshold;
}

/**
 * Memeriksa apakah status bahan/dokumen berstatus 'prohibited' (dilarang)
 * @param {Object|string} target 
 * @returns {boolean}
 */
export function isProhibited(target) {
  if (!target) return false;
  if (typeof target === 'string') {
    return target.toLowerCase() === 'prohibited';
  }
  const status = target.status || target.active_version?.status;
  return String(status).toLowerCase() === 'prohibited';
}

/**
 * Evaluasi status kepatuhan dokumen SDS secara komprehensif
 * Menghasilkan metadata status, label bahasa Indonesia, warna badge, dan sisa hari.
 * @param {Object} versionOrChem - Objek versi (sds_version) atau objek bahan (chemical)
 * @returns {Object}
 */
export function getComplianceStatus(versionOrChem) {
  if (!versionOrChem) {
    return {
      key: 'unknown',
      label: 'Belum Ada Versi',
      badgeClass: 'bg-[#F6F8FA] text-[#656D76] border-[#D0D7DE]',
      badgeColor: 'gray',
      isExpired: false,
      isNearExpiry: false,
      isProhibited: false,
      daysRemaining: null,
      expiryDateFormatted: '-'
    };
  }

  // Ekstrak versi aktif jika yang dipassing adalah objek chemical
  const version = versionOrChem.active_version || versionOrChem;
  const status = (version.status || 'approved').toLowerCase();
  const expiryDate = version.expiry_date || null;
  const days = getDaysRemaining(expiryDate);
  const expiryFormatted = formatComplianceDate(expiryDate);

  // 1. Prohibited (Dilarang) - Prioritas tertinggi
  if (status === 'prohibited') {
    return {
      key: 'prohibited',
      label: 'Dilarang (Prohibited)',
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
      badgeColor: 'rose',
      isExpired: false,
      isNearExpiry: false,
      isProhibited: true,
      daysRemaining: days,
      expiryDateFormatted: expiryFormatted
    };
  }

  // 2. Draft
  if (status === 'draft') {
    return {
      key: 'draft',
      label: 'Draft (Dalam Tinjauan)',
      badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
      badgeColor: 'amber',
      isExpired: false,
      isNearExpiry: false,
      isProhibited: false,
      daysRemaining: days,
      expiryDateFormatted: expiryFormatted
    };
  }

  // 3. Archived (Diarsipkan)
  if (status === 'archived') {
    return {
      key: 'archived',
      label: 'Diarsipkan (Archived)',
      badgeClass: 'bg-[#F6F8FA] text-[#656D76] border-[#D0D7DE]',
      badgeColor: 'gray',
      isExpired: false,
      isNearExpiry: false,
      isProhibited: false,
      daysRemaining: days,
      expiryDateFormatted: expiryFormatted
    };
  }

  // 4. Periksa Tanggal Kedaluwarsa untuk Status Approved
  if (days !== null && days < 0) {
    return {
      key: 'expired',
      label: `Kedaluwarsa (${Math.abs(days)} hari lalu)`,
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
      badgeColor: 'rose',
      isExpired: true,
      isNearExpiry: false,
      isProhibited: false,
      daysRemaining: days,
      expiryDateFormatted: expiryFormatted
    };
  }

  if (days !== null && days <= 90) {
    return {
      key: 'near_expiry',
      label: `Segera Kedaluwarsa (${days} hari)`,
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      badgeColor: 'amber',
      isExpired: false,
      isNearExpiry: true,
      isProhibited: false,
      daysRemaining: days,
      expiryDateFormatted: expiryFormatted
    };
  }

  // 5. Approved & Aktif Normal
  return {
    key: 'approved',
    label: 'Resmi Aktif (Approved)',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    badgeColor: 'emerald',
    isExpired: false,
    isNearExpiry: false,
    isProhibited: false,
    daysRemaining: days,
    expiryDateFormatted: expiryFormatted
  };
}

/**
 * Urutkan riwayat versi dari yang paling baru
 * Prioritas: Versi Approved lebih dulu, kemudian tanggal terbit / tanggal dibuat terbaru, kemudian nomor versi tertinggi
 * @param {Array} versions 
 * @returns {Array}
 */
export function sortSdsVersions(versions) {
  if (!Array.isArray(versions) || versions.length === 0) return [];

  return [...versions].sort((a, b) => {
    // 1. Status 'approved' diprioritaskan di atas
    if (a.status === 'approved' && b.status !== 'approved') return -1;
    if (b.status === 'approved' && a.status !== 'approved') return 1;

    // 2. Tanggal efektif / dibuat terbaru
    const dateA = new Date(a.effective_date || a.created_at || 0).getTime();
    const dateB = new Date(b.effective_date || b.created_at || 0).getTime();
    if (dateB !== dateA) return dateB - dateA;

    // 3. Nomor versi numerik tertinggi (misal 2.0 > 1.1 > 1.0)
    const verA = String(a.version_number || '0');
    const verB = String(b.version_number || '0');
    return verB.localeCompare(verA, undefined, { numeric: true });
  });
}

/**
 * Urutan bobot tahapan siklus hidup dokumen SDS untuk Audit Trail
 * Sesuai urutan proses keselamatan industri:
 * 1. Draft (Penerimaan / Peninjauan Awal)
 * 2. Approved (Resmi Disetujui Aktif di Lini)
 * 3. Prohibited (Dilarang / Penarikan Darurat)
 * 4. Archived (Diarsipkan / Riwayat Lampau)
 */
export const LIFECYCLE_STAGE_ORDER = {
  'draft': 1,
  'approved': 2,
  'prohibited': 3,
  'archived': 4
};

/**
 * Urutkan riwayat versi dokumen khusus untuk Audit Trail Karyawan & EHS
 * - 'lifecycle': Menampilkan berurutan dari Draft -> Approved -> Dilarang -> Archived, lalu tanggal dibuat
 * - 'chronological': Menampilkan berurutan dari waktu paling awal ke paling baru (Awal -> Akhir)
 * - 'latest': Menampilkan dari waktu paling baru ke lama
 * @param {Array} versions 
 * @param {'lifecycle'|'chronological'|'latest'} [mode='lifecycle']
 * @returns {Array}
 */
export function sortAuditTrailVersions(versions, mode = 'lifecycle') {
  if (!Array.isArray(versions) || versions.length === 0) return [];

  return [...versions].sort((a, b) => {
    if (mode === 'lifecycle') {
      const weightA = LIFECYCLE_STAGE_ORDER[String(a.status).toLowerCase()] || 99;
      const weightB = LIFECYCLE_STAGE_ORDER[String(b.status).toLowerCase()] || 99;
      if (weightA !== weightB) return weightA - weightB;
      const dateA = new Date(a.created_at || a.effective_date || 0).getTime();
      const dateB = new Date(b.created_at || b.effective_date || 0).getTime();
      return dateA - dateB;
    }

    if (mode === 'chronological') {
      const dateA = new Date(a.created_at || a.effective_date || 0).getTime();
      const dateB = new Date(b.created_at || b.effective_date || 0).getTime();
      return dateA - dateB;
    }

    // Default 'latest'
    const dateA = new Date(a.created_at || a.effective_date || 0).getTime();
    const dateB = new Date(b.created_at || b.effective_date || 0).getTime();
    return dateB - dateA;
  });
}

/**
 * Normalisasi objek bahan kimia (Data Transformer)
 * Menyeragamkan struktur data bahan kimia dengan metadata kepatuhan, relasi vendor,
 * dan objek versi aktif resmi (active_version).
 * 
 * @param {Object} rawChem - Data bahan kimia mentah dari Supabase atau localStorage
 * @param {Array} [allVersions] - Opsional: daftar seluruh versi jika ada
 * @param {Array} [allSuppliers] - Opsional: daftar seluruh supplier jika ada
 * @returns {Object} Objek bahan kimia terstandardisasi
 */
export function normalizeChemical(rawChem, allVersions = null, allSuppliers = null) {
  if (!rawChem || typeof rawChem !== 'object') return null;

  // 1. Ekstrak Relasi Supplier
  let supplierObj = null;
  if (rawChem.suppliers && typeof rawChem.suppliers === 'object') {
    supplierObj = Array.isArray(rawChem.suppliers) ? rawChem.suppliers[0] : rawChem.suppliers;
  } else if (rawChem.supplier && typeof rawChem.supplier === 'object') {
    supplierObj = rawChem.supplier;
  } else if (rawChem.supplier_id && Array.isArray(allSuppliers)) {
    supplierObj = allSuppliers.find(s => s.id === rawChem.supplier_id) || null;
  }

  const supplierName = supplierObj?.name || rawChem.supplier_name || null;
  const supplierCode = supplierObj?.code || rawChem.supplier_code || null;

  // 2. Ekstrak Daftar Versi Dokumen
  let versions = [];
  if (Array.isArray(rawChem.sds_versions)) {
    versions = rawChem.sds_versions;
  } else if (Array.isArray(allVersions)) {
    versions = allVersions.filter(v => v.chemical_id === rawChem.id);
  }

  // 3. Tentukan Objek Versi Aktif (Official Approved Release)
  const sortedVersions = sortSdsVersions(versions);
  const isLatestProhibited = sortedVersions[0]?.status === 'prohibited';
  const approvedVersions = sortedVersions.filter(v => v.status === 'approved');
  const primaryVersion = isLatestProhibited ? sortedVersions[0] : (approvedVersions[0] || sortedVersions[0] || null);

  // Fallback jika belum memiliki baris versi sama sekali:
  // Buat active_version otomatis dari pdf_url tabel chemicals agar tidak ada breaking change!
  const effectiveDateDefault = rawChem.created_at ? rawChem.created_at.split('T')[0] : new Date().toISOString().split('T')[0];
  const activeVersion = primaryVersion ? {
    id: primaryVersion.id || `v-${rawChem.id}`,
    chemical_id: rawChem.id,
    raw_sds_id: primaryVersion.raw_sds_id || null,
    version_number: primaryVersion.version_number || '1.0',
    effective_date: primaryVersion.effective_date || effectiveDateDefault,
    expiry_date: primaryVersion.expiry_date || null,
    status: primaryVersion.status || 'approved',
    pdf_url: primaryVersion.pdf_url || rawChem.pdf_url || '/sample-msds.pdf',
    notes: primaryVersion.notes || 'Versi resmi aktif',
    pic: primaryVersion.pic || 'Tim EHS PT Adis',
    created_at: primaryVersion.created_at || rawChem.created_at || new Date().toISOString()
  } : {
    id: `fallback-${rawChem.id}`,
    chemical_id: rawChem.id,
    raw_sds_id: null,
    version_number: '1.0',
    effective_date: effectiveDateDefault,
    expiry_date: null,
    status: 'approved',
    pdf_url: rawChem.pdf_url || '/sample-msds.pdf',
    notes: 'Dokumen rilis standar (Legacy Fallback)',
    pic: 'Tim EHS PT Adis',
    created_at: rawChem.created_at || new Date().toISOString()
  };

  // Pastikan setiap versi memiliki atribut pic yang konsisten
  const normalizedVersions = versions.map(v => ({
    ...v,
    pic: v.pic || 'Tim EHS PT Adis'
  }));

  // Pastikan pdf_url di level atas selalu merujuk ke active_version
  const resolvedPdfUrl = activeVersion.pdf_url || rawChem.pdf_url || '/sample-msds.pdf';

  // 4. Hitung Status Kepatuhan
  const compliance = getComplianceStatus(activeVersion);

  // 5. Normalisasi Komposisi Kimia Multi-CAS (Seksi 3 MSDS)
  let composition = [];
  if (Array.isArray(rawChem.composition) && rawChem.composition.length > 0) {
    composition = rawChem.composition.map(c => ({
      component_name: c?.component_name || '',
      cas_number: c?.cas_number || '',
      percentage: c?.percentage || ''
    }));
  } else if (rawChem.cas_number && String(rawChem.cas_number).trim() !== '') {
    // Migrasi transparan dari data cas_number tunggal lama
    composition = [
      {
        component_name: rawChem.name || 'Komponen Utama',
        cas_number: String(rawChem.cas_number).trim(),
        percentage: '100%'
      }
    ];
  }

  const primaryCasNumber = rawChem.cas_number || composition[0]?.cas_number || null;

  return {
    id: rawChem.id,
    name: rawChem.name,
    code: rawChem.code,
    category: rawChem.category || 'Bahan Kimia Industri',
    ghs_symbols: Array.isArray(rawChem.ghs_symbols) ? rawChem.ghs_symbols : [],
    first_aid: rawChem.first_aid || {
      inhalation: 'Pindahkan korban ke udara segar. Berikan oksigen jika sulit bernapas.',
      skin: 'Lepas pakaian yang terkontaminasi. Cuci kulit dengan sabun dan air mengalir minimal 15 menit.',
      eyes: 'Bilas mata segera dengan air mengalir minimal 15 menit menggunakan eyewash station.',
      ingestion: 'JANGAN memaksakan muntah. Segera bawa ke IGD pabrik.'
    },
    ppe_required: Array.isArray(rawChem.ppe_required) ? rawChem.ppe_required : [],
    
    // Metadata Kepatuhan EHS & Komposisi Kimia Multi-CAS (Seksi 3 MSDS)
    cas_number: primaryCasNumber,
    composition: composition,
    supplier_id: rawChem.supplier_id || supplierObj?.id || null,
    supplier: supplierObj,
    supplier_name: supplierName,
    supplier_code: supplierCode,

    // Relasi Versi & Dokumen Resmi
    sds_versions: normalizedVersions.length > 0 ? normalizedVersions : [activeVersion],
    active_version: activeVersion,
    pdf_url: resolvedPdfUrl,
    compliance: compliance,
    compliance_status: compliance.key,

    // Relasi Raw SDS
    raw_sds_id: rawChem.raw_sds_id || null,
    raw_sds: rawChem.raw_sds || null,

    created_at: rawChem.created_at || new Date().toISOString(),
    updated_at: rawChem.updated_at || null,

    // Relasi lini produksi (jika disertakan)
    production_lines: Array.isArray(rawChem.production_lines) ? rawChem.production_lines : []
  };
}
