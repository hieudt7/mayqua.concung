/** Statue textures are too big for localStorage, so drafts live in IndexedDB (best effort: no storage → no resume). */
const DB = 'kd-statue';
const STORE = 'textures';

function open(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') return resolve(null);
    try {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const db = await open();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export const draftKey = (childId: string, statueId: string) => `${childId}:${statueId}`;
export const loadDraft = (key: string) => run<Blob | undefined>('readonly', (s) => s.get(key)).then((b) => b ?? null);
export const saveDraft = (key: string, blob: Blob) => run('readwrite', (s) => s.put(blob, key));
export const deleteDraft = (key: string) => run('readwrite', (s) => s.delete(key));
