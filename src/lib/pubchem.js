/**
 * PubChem PUG-REST API Integration & CAS Registry Number Lookup
 * Mengambil nama resmi senyawa kimia, nomor CAS, dan rumus molekul dari NIH PubChem secara otomatis.
 * Mendukung pencarian dua arah (Cari via Nomor CAS atau Cari via Nama Zat).
 * Dilengkapi kamus offline bahan kimia industri pabrik alas kaki untuk kondisi deadzone.
 */

// Kamus instan luring (Offline instant lookup) untuk bahan alas kaki umum
export const COMMON_CAS_LOOKUP = {
  '78-93-3': { name: 'Methyl Ethyl Ketone (MEK / Butanone)', formula: 'C4H8O' },
  '110-54-3': { name: 'n-Hexane', formula: 'C6H14' },
  '141-78-6': { name: 'Ethyl Acetate', formula: 'C4H8O2' },
  '67-64-1': { name: 'Acetone', formula: 'C3H6O' },
  '108-88-3': { name: 'Toluene', formula: 'C7H8' },
  '108-94-1': { name: 'Cyclohexanone', formula: 'C6H10O' },
  '1330-20-7': { name: 'Xylene (Isomer Campuran)', formula: 'C8H10' },
  '67-63-0': { name: 'Isopropanol (Isopropyl Alcohol)', formula: 'C3H8O' },
  '110-82-7': { name: 'Cyclohexane', formula: 'C6H12' },
  '108-10-1': { name: 'Methyl Isobutyl Ketone (MIBK)', formula: 'C6H12O' },
  '101-68-8': { name: "4,4'-Diphenylmethane Diisocyanate (MDI)", formula: 'C15H10N2O2' },
  '9016-87-9': { name: 'Polymethylene Polyphenyl Isocyanate (PAPI)', formula: 'C15H10N2O2' },
  '9009-54-5': { name: 'Polyurethane Resin Prepolymer', formula: '(C25H42N2O6)n' },
  '9010-98-4': { name: 'Polychloroprene (Neoprene Rubber)', formula: '(C4H5Cl)n' },
  '24937-78-8': { name: 'Ethylene-Vinyl Acetate Copolymer (EVA)', formula: '(C4H6O2.C2H4)x' },
  '108-05-4': { name: 'Vinyl Acetate Monomer', formula: 'C4H6O2' },
  '8002-74-2': { name: 'Paraffin Wax', formula: 'CnH2n+2' },
  '1333-86-4': { name: 'Carbon Black', formula: 'C' },
  '1314-13-2': { name: 'Zinc Oxide', formula: 'ZnO' },
  '25038-36-2': { name: 'Ethylene Propylene Diene Terpolymer (EPDM)', formula: 'Unspecified' },
  '68131-77-1': { name: 'Petroleum Hydrocarbon Resin', formula: 'Unspecified' },
  '50-00-0': { name: 'Formaldehyde', formula: 'CH2O' },
  '71-43-2': { name: 'Benzene', formula: 'C6H6' },
  '75-09-2': { name: 'Dichloromethane (Methylene Chloride)', formula: 'CH2Cl2' },
  '57-27-2': { name: 'Morphine', formula: 'C17H19NO3' }
};

/**
 * Validasi sintaks CAS Registry Number: digits(2-7)-digits(2)-digit(1)
 * @param {string} cas 
 * @returns {boolean}
 */
export function isValidCasFormat(cas) {
  if (!cas || typeof cas !== 'string') return false;
  const clean = cas.trim();
  return /^\d{2,7}-\d{2}-\d$/.test(clean);
}

/**
 * Pencarian lokal berdasarkan nama senyawa di kamus offline
 * @param {string} name 
 * @returns {{ cas: string, name: string, formula: string } | null}
 */
export function findLocalByName(name) {
  if (!name || typeof name !== 'string') return null;
  const q = name.trim().toLowerCase();
  for (const [cas, item] of Object.entries(COMMON_CAS_LOOKUP)) {
    const itemName = item.name.toLowerCase();
    if (itemName === q || itemName.includes(q) || q.includes(itemName)) {
      return { cas, ...item };
    }
  }
  return null;
}

/**
 * Mencari nama senyawa kimia berdasarkan CAS Number via PubChem PUG REST API
 * @param {string} casNumber - Nomor CAS (contoh: "78-93-3" atau "57-27-2")
 * @param {Object} [options]
 * @param {number} [options.timeout=6000] - Batas waktu fetch (ms)
 * @returns {Promise<{ success: boolean, name?: string, cas?: string, formula?: string, iupacName?: string, cid?: number, source: string, error?: string }>}
 */
export async function fetchCompoundByCas(casNumber, options = {}) {
  const timeoutMs = options.timeout || 6000;
  if (!casNumber || typeof casNumber !== 'string' || !casNumber.trim()) {
    return {
      success: false,
      error: 'Nomor CAS tidak boleh kosong.',
      source: 'none'
    };
  }

  const cleanCas = casNumber.trim();
  if (!isValidCasFormat(cleanCas)) {
    return {
      success: false,
      error: 'Format CAS tidak valid (Gunakan format: [2-7 digit]-[2 digit]-[1 digit], misal: 78-93-3).',
      source: 'validation'
    };
  }

  // 1. Cek kamus lokal terlebih dahulu jika offline
  if (COMMON_CAS_LOOKUP[cleanCas]) {
    const localMatch = COMMON_CAS_LOOKUP[cleanCas];
    if (!navigator.onLine) {
      return {
        success: true,
        name: localMatch.name,
        cas: cleanCas,
        formula: localMatch.formula,
        source: 'local_offline'
      };
    }
  }

  // 2. Fetch via PubChem PUG REST API jika ada koneksi
  if (navigator.onLine) {
    const encoded = encodeURIComponent(cleanCas);
    const props = 'Title,IUPACName,MolecularFormula';
    const endpoints = [
      // Pencarian berdasarkan nama/sinonim (CAS terdaftar sebagai sinonim di PubChem)
      `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encoded}/property/${props}/JSON`,
      // Cross-reference Registry Number (rn)
      `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/xref/rn/${encoded}/property/${props}/JSON`
    ];

    for (const url of endpoints) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetch(url, {
          signal: controller.signal,
          headers: { 'Accept': 'application/json' }
        });
        if (!response.ok) continue;

        const data = await response.json();
        const first = data?.PropertyTable?.Properties?.[0];
        const resolvedName = first?.Title || first?.IUPACName || null;
        if (resolvedName) {
          return {
            success: true,
            name: resolvedName,
            cas: cleanCas,
            iupacName: first.IUPACName || null,
            formula: first.MolecularFormula || null,
            cid: first.CID || null,
            source: 'pubchem'
          };
        }
      } catch (err) {
        console.warn('PubChem API fetch error:', err.name === 'AbortError' ? 'Timeout request' : err.message);
      } finally {
        clearTimeout(timeoutId);
      }
    }
  }

  // 3. Fallback ke kamus lokal jika API gagal atau timeout
  if (COMMON_CAS_LOOKUP[cleanCas]) {
    const localMatch = COMMON_CAS_LOOKUP[cleanCas];
    return {
      success: true,
      name: localMatch.name,
      cas: cleanCas,
      formula: localMatch.formula,
      source: 'local_fallback'
    };
  }

  return {
    success: false,
    error: `Senyawa dengan CAS ${cleanCas} tidak ditemukan secara otomatis di PubChem. Silakan masukkan Nama dan Nomor CAS secara manual.`,
    source: 'not_found'
  };
}

/**
 * Mencari nomor CAS dan detail senyawa berdasarkan Nama Zat Kimia via PubChem PUG REST API
 * @param {string} chemicalName - Nama zat kimia (contoh: "Morphine", "Acetone", "Toluene")
 * @param {Object} [options]
 * @param {number} [options.timeout=6000] - Batas waktu fetch (ms)
 * @returns {Promise<{ success: boolean, name?: string, cas?: string, formula?: string, iupacName?: string, cid?: number, source: string, error?: string }>}
 */
export async function fetchCompoundByName(chemicalName, options = {}) {
  const timeoutMs = options.timeout || 6000;
  if (!chemicalName || typeof chemicalName !== 'string' || !chemicalName.trim()) {
    return {
      success: false,
      error: 'Nama senyawa kimia tidak boleh kosong.',
      source: 'none'
    };
  }

  const cleanName = chemicalName.trim();

  // 1. Cek kamus lokal terlebih dahulu jika sedang offline
  const localMatch = findLocalByName(cleanName);
  if (!navigator.onLine && localMatch) {
    return {
      success: true,
      name: localMatch.name,
      cas: localMatch.cas,
      formula: localMatch.formula,
      source: 'local_offline'
    };
  }

  // 2. Fetch via PubChem API jika online
  if (navigator.onLine) {
    const encoded = encodeURIComponent(cleanName);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      // Ambil data properti dan synonyms secara paralel
      const propUrl = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encoded}/property/Title,IUPACName,MolecularFormula/JSON`;
      const synUrl = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encoded}/synonyms/JSON`;

      const [propRes, synRes] = await Promise.all([
        fetch(propUrl, { signal: controller.signal, headers: { 'Accept': 'application/json' } }),
        fetch(synUrl, { signal: controller.signal, headers: { 'Accept': 'application/json' } })
      ]);

      let title = '', iupac = '', formula = '', cid = null;
      if (propRes.ok) {
        const propData = await propRes.json();
        const p = propData?.PropertyTable?.Properties?.[0];
        if (p) {
          title = p.Title || p.IUPACName || cleanName;
          iupac = p.IUPACName || null;
          formula = p.MolecularFormula || null;
          cid = p.CID || null;
        }
      }

      let cas = null;
      const casPattern = /^\d{2,7}-\d{2}-\d$/;

      if (synRes.ok) {
        const synData = await synRes.json();
        const syns = synData?.InformationList?.Information?.[0]?.Synonym || [];
        const matches = syns.filter(s => casPattern.test(s));
        if (matches.length > 0) {
          cas = matches[0];
        }
      }

      // Fallback: Jika synonyms tidak mengembalikan CAS, coba xrefs/RN via CID
      if (!cas && cid) {
        try {
          const rnUrl = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${cid}/xrefs/RN/JSON`;
          const rnRes = await fetch(rnUrl, { signal: controller.signal, headers: { 'Accept': 'application/json' } });
          if (rnRes.ok) {
            const rnData = await rnRes.json();
            const rns = rnData?.InformationList?.Information?.[0]?.RN || [];
            const matches = rns.filter(s => casPattern.test(s));
            if (matches.length > 0) {
              cas = matches[0];
            }
          }
        } catch (_) {}
      }

      clearTimeout(timeoutId);

      if (title || cas) {
        return {
          success: true,
          name: title || cleanName,
          cas: cas || null,
          iupacName: iupac,
          formula: formula,
          cid: cid,
          source: 'pubchem'
        };
      }
    } catch (err) {
      console.warn('PubChem fetchByName error:', err.name === 'AbortError' ? 'Timeout request' : err.message);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  // 3. Fallback ke kamus lokal jika API gagal/tidak menemukan
  if (localMatch) {
    return {
      success: true,
      name: localMatch.name,
      cas: localMatch.cas,
      formula: localMatch.formula,
      source: 'local_fallback'
    };
  }

  return {
    success: false,
    error: `Senyawa "${cleanName}" tidak ditemukan di database PubChem. Silakan masukkan Nama Senyawa dan Nomor CAS secara manual.`,
    source: 'not_found'
  };
}
