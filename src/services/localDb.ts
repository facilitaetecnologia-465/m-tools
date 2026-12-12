import { AppState } from '../types';

const DB_NAME = 'mandre_erp_local_db';
const DB_VERSION = 1;
const STORE_NAME = 'erp_state';
const STATE_KEY = 'current_state';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveStateToIndexedDb(state: AppState): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(state, STATE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch (err) {
    console.warn('Falha ao gravar estado no IndexedDB:', err);
  }
}

export async function loadStateFromIndexedDb(): Promise<Partial<AppState> | null> {
  try {
    const db = await openDb();
    const result = await new Promise<Partial<AppState> | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(STATE_KEY);
      req.onsuccess = () => resolve((req.result as Partial<AppState>) || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch (err) {
    console.warn('Falha ao ler estado do IndexedDB:', err);
    return null;
  }
}
