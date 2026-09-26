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
 * Cek apakah berkas PDF sudah tersimpan di cache luring perangkat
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
    const response = await fetch(fullUrl, { mode: 'cors' });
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
    const response = await fetch(fullUrl, { mode: 'cors' });
    if (!response.ok) {
      throw new Error(`Gagal mengunduh berkas (HTTP ${response.status})`);
    }

    const clone = response.clone();
    // Simpan otomatis ke cache untuk penggunaan offline berikutnya
    if (typeof window !== 'undefined' && 'caches' in window) {
      caches.open(CACHE_NAME).then(c => c.put(fullUrl, clone)).catch(console.warn);
    }

    const buffer = await response.arrayBuffer();
    return { data: buffer, fromCache: false };
  } catch (netErr) {
    throw new Error(
      'Dokumen PDF belum tersimpan di memori perangkat dan saat ini tidak ada koneksi internet. Silakan hubungkan internet terlebih dahulu untuk menyimpan dokumen ini.'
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
