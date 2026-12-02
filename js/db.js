// IndexedDB storage. Everything the app saves lives on this device only.
window.Db = (function () {
  const DB_NAME = 'biobuzz-scout';
  const DB_VERSION = 1;
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('matches')) {
          const s = db.createObjectStore('matches', { keyPath: 'recordId' });
          s.createIndex('dupKey', 'dupKey', { unique: false });
          s.createIndex('scoutId', 'scoutId', { unique: false });
        }
        if (!db.objectStoreNames.contains('pit')) {
          const s = db.createObjectStore('pit', { keyPath: 'recordId' });
          s.createIndex('teamNumber', 'teamNumber', { unique: false });
        }
        if (!db.objectStoreNames.contains('dupReviews')) {
          db.createObjectStore('dupReviews', { keyPath: 'dupKey' });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('partLog')) {
          db.createObjectStore('partLog', { keyPath: 'partKey' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  async function tx(storeNames, mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const t = db.transaction(storeNames, mode);
      const stores = {};
      storeNames.forEach((n) => (stores[n] = t.objectStore(n)));
      let result;
      Promise.resolve(fn(stores))
        .then((r) => (result = r))
        .catch(reject);
      t.oncomplete = () => resolve(result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  }

  function reqToPromise(req) {
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function put(storeName, value) {
    return tx([storeName], 'readwrite', (s) => reqToPromise(s[storeName].put(value)));
  }

  async function get(storeName, key) {
    return tx([storeName], 'readonly', (s) => reqToPromise(s[storeName].get(key)));
  }

  async function getAll(storeName) {
    return tx([storeName], 'readonly', (s) => reqToPromise(s[storeName].getAll()));
  }

  async function getAllByIndex(storeName, indexName, value) {
    return tx([storeName], 'readonly', (s) =>
      reqToPromise(s[storeName].index(indexName).getAll(value))
    );
  }

  async function del(storeName, key) {
    return tx([storeName], 'readwrite', (s) => reqToPromise(s[storeName].delete(key)));
  }

  async function clearStore(storeName) {
    return tx([storeName], 'readwrite', (s) => reqToPromise(s[storeName].clear()));
  }

  async function setMeta(key, value) {
    return put('meta', { key, value });
  }

  async function getMeta(key, fallback) {
    const row = await get('meta', key);
    return row ? row.value : fallback;
  }

  return { open, put, get, getAll, getAllByIndex, del, clearStore, setMeta, getMeta };
})();
