/**
 * Storage Layer untuk Template Lembar QR Custom (IndexedDB)
 * Menyimpan berkas latar belakang (PDF / Gambar) dan koordinat stempel QR
 * secara offline-first tanpa terhambat batas kuota localStorage.
 */

const DB_NAME = 'MSDS_QR_TEMPLATES_DB';
const DB_VERSION = 1;
const STORE_NAME = 'custom_qr_templates';

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB tidak didukung pada peramban ini.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('name', 'name', { unique: false });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };

    request.onsuccess = (event) => {
      resolve(event.target.result);
    };

    request.onerror = (event) => {
      console.error('Gagal membuka IndexedDB QR Template:', event.target.error);
      reject(event.target.error);
    };
  });
}

/**
 * Mengambil semua template yang tersimpan
 */
export async function getAllTemplates() {
  try {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const request = store.getAll();

      request.onsuccess = () => {
        const templates = (request.result || []).sort((a, b) => 
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        resolve(templates);
      };

      request.onerror = () => {
        reject(request.error);
      };
    });
  } catch (err) {
    console.error('Error getAllTemplates:', err);
    return [];
  }
}

/**
 * Mengambil template berdasarkan ID
 */
export async function getTemplateById(id) {
  try {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const request = store.get(id);

      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error('Error getTemplateById:', err);
    return null;
  }
}

/**
 * Menyimpan template baru atau memperbarui template yang sudah ada
 * @param {Object} templateData
 */
export async function saveTemplate(templateData) {
  const db = await openDb();
  const id = templateData.id || `tpl_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const now = new Date().toISOString();

  const record = {
    id,
    name: templateData.name || 'Template Kustom Tanpa Nama',
    fileType: templateData.fileType || 'image', // 'pdf' | 'image'
    fileName: templateData.fileName || 'document',
    fileData: templateData.fileData, // Blob atau ArrayBuffer atau dataUrl
    pageNumber: templateData.pageNumber || 1,
    stampConfig: {
      xPercent: templateData.stampConfig?.xPercent ?? 70,
      yPercent: templateData.stampConfig?.yPercent ?? 15,
      sizePercent: templateData.stampConfig?.sizePercent ?? 22,
    },
    createdAt: templateData.createdAt || now,
    updatedAt: now
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.put(record);

    request.onsuccess = () => resolve(record);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Menghapus template berdasarkan ID
 */
export async function deleteTemplate(id) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.delete(id);

    request.onsuccess = () => resolve(true);
    request.onerror = () => reject(request.error);
  });
}
