/**
 * Helper modul offline caching untuk berkas PDF MSDS.
 * Menggunakan CacheStorage API agar dokumen tersimpan di memori ponsel
 * dan dapat diakses saat offline/deadzone tanpa koneksi internet.
 */

const CACHE_NAME = 'msds-offline-pdf-cache';

/**
 * Normalisasi URL dokumen agar konsisten
 */
export function normalizePdfUrl(url) {
  if (!url) return '/sample-msds.pdf';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:')) {
    return url;
  }
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin.replace(/\/$/, '')}${url.startsWith('/') ? '' : '/'}${url}`;
}

/**
 * Cek apakah berkas PDF sudah tersimpan di cache offline perangkat
 */
export async function isPdfCached(url) {
  if (typeof window === 'undefined' || !('caches' in window)) return false;
  try {
    const fullUrl = normalizePdfUrl(url);
    const cache = await caches.open(CACHE_NAME);
    const match = await cache.match(fullUrl);
    return !!match;
  } catch (err) {
    console.warn('Gagal memeriksa status cache PDF:', err);
    return false;
  }
}

/**
 * Mengunduh dan menyimpan berkas PDF ke dalam CacheStorage perangkat
 */
export async function cachePdf(url) {
  if (typeof window === 'undefined' || !('caches' in window)) return false;
  try {
    const fullUrl = normalizePdfUrl(url);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s max
    
    const response = await fetch(fullUrl, { mode: 'cors', signal: controller.signal });
    clearTimeout(timeoutId);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    
    const cache = await caches.open(CACHE_NAME);
    await cache.put(fullUrl, response);
    return true;
  } catch (err) {
    console.warn(`Gagal meng-cache PDF (${url}):`, err);
    return false;
  }
}

/**
 * Mengambil data ArrayBuffer PDF (Cek CacheStorage dahulu, fallback ke Network)
 * Digunakan oleh PDF.js untuk rendering canvas offline
 */
export async function getPdfData(url) {
  const fullUrl = normalizePdfUrl(url);

  // 1. Coba ambil dari CacheStorage ponsel (Sangat cepat & 100% offline)
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await caches.open(CACHE_NAME);
      const cachedResponse = await cache.match(fullUrl);
      if (cachedResponse) {
        const buffer = await cachedResponse.arrayBuffer();
        return { data: buffer, fromCache: true };
      }
    } catch (cacheErr) {
      console.warn('Cache lookup failed, trying network:', cacheErr);
    }
  }

  // 2. Jika belum ada di cache dan sedang online, ambil via network & simpan ke cache
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000); // 15 detik batas tunggu

    let response;
    try {
      // Coba dengan CORS terlebih dahulu (diperlukan untuk membaca body)
      response = await fetch(fullUrl, { signal: controller.signal });
    } catch (corsErr) {
      // Jika CORS gagal untuk URL eksternal, coba ulang tanpa mode eksplisit
      console.warn('Fetch awal gagal, mencoba ulang:', corsErr.message);
      response = await fetch(fullUrl, { mode: 'no-cors', signal: controller.signal });
    }
    clearTimeout(timeoutId);

    if (!response.ok && response.type !== 'opaque') {
      throw new Error(`Gagal mengunduh berkas (HTTP ${response.status})`);
    }

    const clone = response.clone();
    // Simpan otomatis ke cache untuk penggunaan offline berikutnya
    if (typeof window !== 'undefined' && 'caches' in window) {
      caches.open(CACHE_NAME).then(c => c.put(fullUrl, clone)).catch(console.warn);
    }

    const buffer = await response.arrayBuffer();
    
    // Verifikasi bahwa data yang diterima adalah PDF valid (minimal punya header %PDF)
    if (buffer.byteLength > 4) {
      const header = new Uint8Array(buffer, 0, 5);
      const headerStr = String.fromCharCode(...header);
      if (!headerStr.startsWith('%PDF')) {
        console.warn('Data yang diunduh bukan berformat PDF:', headerStr);
      }
    }

    return { data: buffer, fromCache: false };
  } catch (netErr) {
    console.warn('Network fetch gagal:', netErr.message);

    throw new Error(
      'Dokumen PDF belum tersimpan di memori perangkat atau gagal diunduh dari server. Silakan pastikan koneksi internet aktif lalu coba kembali.'
    );
  }
}

/**
 * Menyimpan seluruh daftar PDF pada lini tertentu untuk penggunaan offline
 */
export async function cacheLinePdfs(chemicals = [], onProgress = null) {
  if (!Array.isArray(chemicals) || chemicals.length === 0) return { total: 0, cached: 0 };

  const validUrls = chemicals
    .map(c => c.pdf_url)
    .filter(Boolean);

  let successCount = 0;
  for (let i = 0; i < validUrls.length; i++) {
    const url = validUrls[i];
    const ok = await cachePdf(url);
    if (ok) successCount++;
    if (typeof onProgress === 'function') {
      onProgress({ current: i + 1, total: validUrls.length, success: ok });
    }
  }

  return { total: validUrls.length, cached: successCount };
}

/**
 * Menyinkronkan seluruh database (Lini, Bahan Kimia, dan semua berkas PDF) ke memori lokal HP/perangkat
 */
export async function syncAllAppData(onProgress = null) {
  // 1. Ambil data master lini dan bahan kimia terbaru dari Supabase
  if (typeof onProgress === 'function') {
    onProgress({ stage: 'data', message: 'Menghubungkan ke server dan memperbarui master data...', percent: 15 });
  }

  const { msdsService } = await import('./supabase');
  const [linesRes, chemsRes] = await Promise.all([
    msdsService.getAllLines(),
    msdsService.getAllChemicals()
  ]);

  const chemicals = chemsRes.data || [];
  const lines = linesRes.data || [];

  // 2. Kumpulkan seluruh URL PDF bahan kimia yang valid
  const pdfTargets = [];
  chemicals.forEach(c => {
    if (c.pdf_url) {
      pdfTargets.push({ name: c.name, url: c.pdf_url });
    }
  });

  // Tambahkan sample-msds.pdf bawaan
  pdfTargets.push({ name: 'Lembar Sampel MSDS Pabrik', url: '/sample-msds.pdf' });

  // Hilangkan duplikasi URL
  const uniqueTargets = [];
  const seenUrls = new Set();
  for (const item of pdfTargets) {
    const norm = normalizePdfUrl(item.url);
    if (!seenUrls.has(norm)) {
      seenUrls.add(norm);
      uniqueTargets.push(item);
    }
  }

  let downloadedCount = 0;
  const total = uniqueTargets.length;

  for (let i = 0; i < total; i++) {
    const item = uniqueTargets[i];
    const pct = 20 + Math.round(((i + 1) / total) * 75);
    if (typeof onProgress === 'function') {
      onProgress({ 
        stage: 'pdf', 
        current: i + 1, 
        total, 
        currentName: item.name,
        message: `Mengunduh berkas (${i + 1}/${total}): ${item.name}`,
        percent: pct 
      });
    }

    try {
      const ok = await cachePdf(item.url);
      if (ok) downloadedCount++;
    } catch (e) {
      console.warn(`Gagal mengunduh ${item.url}:`, e);
    }
  }

  // 3. Simpan timestamp sinkronisasi
  const now = new Date().toISOString();
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('msds_last_full_sync', now);
  }

  if (typeof onProgress === 'function') {
    onProgress({
      stage: 'done',
      message: 'Seluruh data keselamatan dan berkas PDF berhasil disinkronkan!',
      percent: 100,
      totalLines: lines.length,
      totalChemicals: chemicals.length,
      downloadedPdfs: downloadedCount
    });
  }

  return {
    success: true,
    totalLines: lines.length,
    totalChemicals: chemicals.length,
    downloadedPdfs: downloadedCount,
    timestamp: now
  };
}
