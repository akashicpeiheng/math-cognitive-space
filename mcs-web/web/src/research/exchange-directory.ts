import type { ReadDirectory } from './exchange-input.ts';

// This store contains only browser-local read handles. No snapshot, directory
// listing or absolute path enters a research package or the research repository.
async function handleOperation(key: string, action: 'get' | 'put' | 'delete', handle?: ReadDirectory) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('mcs-research-directories', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('handles');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Directory storage is busy'));
  });
  try {
    return await new Promise<ReadDirectory | undefined>((resolve, reject) => {
      const tx = db.transaction('handles', action === 'get' ? 'readonly' : 'readwrite');
      const store = tx.objectStore('handles');
      const request = action === 'get' ? store.get(key) : action === 'put' ? store.put(handle, key) : store.delete(key);
      tx.oncomplete = () => resolve(action === 'get' ? request.result : undefined);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export const linkedDirectory = (key: string) => handleOperation(key, 'get');
export const rememberDirectory = (key: string, handle: ReadDirectory) => handleOperation(key, 'put', handle);
export const unlinkDirectory = (key: string) => handleOperation(key, 'delete');

export function directoryPicker() {
  const browser = window as Window & {
    showDirectoryPicker?: (options: { mode: 'read' }) => Promise<ReadDirectory>;
  };
  return browser.showDirectoryPicker?.bind(browser);
}
