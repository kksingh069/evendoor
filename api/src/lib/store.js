// Where photos and papers are kept: a private Vercel Blob store. Nobody can open a photo by its
// address; every photo goes through our own check first (routes/homes.js).
//
// On Vercel the store is found through BLOB_STORE_ID, which Vercel adds by itself when
// the store is connected to the project. There is no key to copy.
import { del, get, put } from "@vercel/blob";

let store = {
  ready: () => Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN),
  save: (path, data, contentType) => put(path, data, { access: "private", contentType, allowOverwrite: true }),
  async open(path) {
    const found = await get(path, { access: "private" });
    return found?.statusCode === 200 ? found.stream : null;
  },
  remove: (paths) => del(paths),
};

export const photoStore = {
  ready: () => store.ready(),
  save: (path, data, contentType = "image/jpeg") => store.save(path, data, contentType),
  open: (path) => store.open(path),
  remove: (paths) => (paths.length ? store.remove(paths) : null),
};

// For tests and `npm run dev:memory`: keeps photos in memory.
export function useMemoryStore() {
  const files = new Map();
  store = {
    ready: () => true,
    save: async (path, data) => void files.set(path, data),
    open: async (path) => (files.has(path) ? new Blob([files.get(path)]).stream() : null),
    remove: async (paths) => paths.forEach((p) => files.delete(p)),
  };
  return files;
}
