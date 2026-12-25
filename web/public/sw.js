// Makes the move-in report work without internet.
//
// /app is one page, so keeping that page and the files it uses is enough. Photos and
// notes are not here: they are in the browser's database (src/lib/home/db.js).
const CACHE = "evendoor-app";
const SHELL = "/app";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.add(new Request(SHELL, { cache: "reload" }))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

// The page sends the list of files it needs. Files from older versions are thrown away.
self.addEventListener("message", (e) => {
  if (e.data?.type !== "keep") return;
  const keep = new Set([SHELL, ...e.data.files]);
  e.waitUntil(
    caches.open(CACHE).then(async (c) => {
      const have = new Set();
      for (const r of await c.keys()) {
        const { pathname } = new URL(r.url);
        if (keep.has(pathname)) have.add(pathname);
        else await c.delete(r);
      }
      const results = await Promise.allSettled([...keep].filter((f) => !have.has(f)).map((f) => c.add(f)));
      e.source?.postMessage({ type: "kept", all: results.every((r) => r.status === "fulfilled") });
    }),
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;

  // The page itself: newest first, the kept copy when there is no internet (or it is very slow).
  if (e.request.mode === "navigate" && url.pathname === SHELL) {
    e.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const kept = await cache.match(SHELL);
        try {
          const res = await fetch(e.request, kept ? { signal: AbortSignal.timeout(4000) } : {});
          if (res.ok) await cache.put(SHELL, res.clone());
          return res;
        } catch (err) {
          if (kept) return kept;
          throw err;
        }
      })(),
    );
    return;
  }
  // Its files have the version in their name, so a kept copy is always right.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/app/") || url.pathname === "/real/paper.webp") {
    e.respondWith(caches.open(CACHE).then((c) => c.match(url.pathname)).then((hit) => hit || fetch(e.request)));
  }
});
