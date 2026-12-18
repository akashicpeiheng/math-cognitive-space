import type { Library, Paper, Receipt } from './source-library.ts';

function openLibrary() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('mcs-research-sources', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('papers', { keyPath: 'key' });
      request.result.createObjectStore('receipts', { autoIncrement: true });
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

export async function readLibrary(): Promise<Library> {
  const db = await openLibrary();
  try {
    return await new Promise<Library>((resolve, reject) => {
      const tx = db.transaction(['papers', 'receipts'], 'readonly');
      const papers = tx.objectStore('papers').getAll();
      const receipts = tx.objectStore('receipts').getAll();
      tx.onabort = () => reject(tx.error);
      tx.oncomplete = () => resolve({ papers: papers.result, receipts: receipts.result.reverse() });
    });
  } finally { db.close(); }
}

// An index receipt and all its versions must land together, including zero hits.
// No read-modify-write of the whole library across tabs.
export async function savePapers(papers: Paper[], receipt?: Receipt) {
  const db = await openLibrary();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(['papers', 'receipts'], 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      try {
        const records = tx.objectStore('papers');
        for (const p of papers) records.put(p);
        if (receipt) tx.objectStore('receipts').add(receipt);
      } catch (error) {
        tx.abort();
        reject(error);
      }
    });
  } finally { db.close(); }
}
