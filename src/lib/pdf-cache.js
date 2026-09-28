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
    const match = await caches.match(fullUrl);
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
    const cache = await caches.open(CACHE_NAME);

    // 1. Cek apakah dokumen ini sudah tersimpan sebelumnya di CacheStorage mana pun
    const existing = await caches.match(fullUrl);
    if (existing) {
      return true; // Dokumen sudah tersimpan dan siap offline!
    }

    // 2. Unduh dengan batas tunggu aman
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 25000); // 25 detik batas tunggu

    let response;
    try {
      response = await fetch(fullUrl, { signal: controller.signal });
    } catch (err) {
      clearTimeout(timeoutId);
      throw err;
    }
    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const buffer = await response.arrayBuffer();
    if (buffer.byteLength < 50) {
      throw new Error('Berkas PDF kosong atau korup');
    }

    // Simpan Response sintetis yang bersih agar selalu bisa dibaca secara offline tanpa hambatan CORS
    const cleanResponse = new Response(buffer, {
      status: 200,
      statusText: 'OK',
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Length': String(buffer.byteLength),
        'X-Offline-Cached-At': new Date().toISOString()
      }
    });

    await cache.put(fullUrl, cleanResponse);
    return true;
  } catch (err) {
    console.warn(`Gagal meng-cache PDF (${url}):`, err.message || err);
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
      const cachedResponse = await caches.match(fullUrl);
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
    const timeoutId = setTimeout(() => controller.abort(), 20000);

    const response = await fetch(fullUrl, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Gagal mengunduh berkas (HTTP ${response.status})`);
    }

    const buffer = await response.arrayBuffer();
    
    // Simpan otomatis ke cache untuk penggunaan offline berikutnya
    if (typeof window !== 'undefined' && 'caches' in window) {
      const cleanResponse = new Response(buffer, {
        status: 200,
        statusText: 'OK',
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Length': String(buffer.byteLength),
          'X-Offline-Cached-At': new Date().toISOString()
        }
      });
      caches.open(CACHE_NAME).then(c => c.put(fullUrl, cleanResponse)).catch(console.warn);
    }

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
    onProgress({ stage: 'data', message: 'Menghubungkan ke database dan mengunduh data lini...', percent: 10 });
  }

  const { msdsService } = await import('./supabase');
  const [linesRes, chemsRes] = await Promise.all([
    msdsService.getAllLines(),
    msdsService.getAllChemicals()
  ]);

  const chemicals = chemsRes.data || [];
  const lines = linesRes.data || [];

  if (typeof onProgress === 'function') {
    onProgress({ 
      stage: 'data', 
      message: `Tersimpan ${lines.length} lini & ${chemicals.length} bahan kimia di memori HP...`, 
      percent: 25 
    });
  }

  // 2. Kumpulkan seluruh URL PDF bahan kimia yang valid dari katalog DAN dari relasi lini
  const pdfTargets = [];

  // Dari katalog bahan kimia utama
  chemicals.forEach(c => {
    if (c.pdf_url) {
      pdfTargets.push({ name: c.name, url: c.pdf_url });
    }
  });

  // Dari setiap bahan yang terpasang di lini produksi
  lines.forEach(line => {
    if (Array.isArray(line.chemicals)) {
      line.chemicals.forEach(c => {
        if (c.pdf_url) {
          pdfTargets.push({ name: c.name, url: c.pdf_url });
        }
      });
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
      uniqueTargets.push({ name: item.name, url: item.url, norm });
    }
  }

  let downloadedCount = 0;
  const total = uniqueTargets.length;

  for (let i = 0; i < total; i++) {
    const item = uniqueTargets[i];
    const pct = 25 + Math.round(((i + 1) / total) * 70);
    if (typeof onProgress === 'function') {
      onProgress({ 
        stage: 'pdf', 
        current: i + 1, 
        total, 
        currentName: item.name,
        message: `Menyimpan PDF (${i + 1}/${total}): ${item.name}`,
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

  // 3. Simpan timestamp sinkronisasi dan statistik
  const now = new Date().toISOString();
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('msds_last_full_sync', now);
    localStorage.setItem('msds_sync_stats', JSON.stringify({
      totalLines: lines.length,
      totalChemicals: chemicals.length,
      downloadedPdfs: downloadedCount,
      timestamp: now
    }));
  }

  if (typeof onProgress === 'function') {
    onProgress({
      stage: 'done',
      message: `Sinkronisasi selesai! ${lines.length} Lini, ${chemicals.length} Bahan, dan ${downloadedCount} PDF siap dibuka offline.`,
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
