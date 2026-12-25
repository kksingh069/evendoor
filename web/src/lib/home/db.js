// The browser's own database (IndexedDB). Homes and photos live here first, so the
// report works in a flat with no internet.
let opening;
function open() {
  opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open("evendoor", 2);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const name of ["homes", "photos", "papers", "gone"]) if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: "id" });
      if (db.objectStoreNames.contains("pdfs")) db.deleteObjectStore("pdfs"); // the first day's version
    };
    req.onsuccess = () => {
      req.result.onversionchange = () => req.result.close();
      resolve(req.result);
    };
    req.onerror = () => {
      opening = null;
      reject(req.error);
    };
  });
  return opening;
}

// Resolves only when the change is really written, not just asked for.
async function run(stores, mode, work) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    let result;
    const req = work(...stores.map((s) => tx.objectStore(s)));
    if (req) req.onsuccess = () => (result = req.result);
    tx.oncomplete = () => resolve(result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

export const all = (store) => run([store], "readonly", (s) => s.getAll());
export const put = (store, value) => run([store], "readwrite", (s) => void s.put(value));
export const remove = (store, id) => run([store], "readwrite", (s) => void s.delete(id));
export const removeHome = (id, photoIds, paperIds) =>
  run(["homes", "photos", "papers"], "readwrite", (homes, photos, papers) => {
    homes.delete(id);
    photoIds.forEach((p) => photos.delete(p));
    paperIds.forEach((p) => papers.delete(p));
  });
