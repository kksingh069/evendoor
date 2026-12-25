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

  // The page itself: newest first. After 4 seconds, or with no internet, the kept copy. A slow
  // answer is still kept when it arrives, so the next visit is never an old version again.
  if (e.request.mode === "navigate" && url.pathname === SHELL) {
    // Our own request: the browser may drop its one as soon as the kept copy is shown.
    const fresh = fetch(url.href, { cache: "no-cache" }).then(async (res) => {
      if (res.ok) await (await caches.open(CACHE)).put(SHELL, res.clone());
      return res;
    });
    e.waitUntil(fresh.catch(() => {}));
    e.respondWith(
      (async () => {
        const kept = await (await caches.open(CACHE)).match(SHELL);
        if (!kept) return fresh;
        const slow = new Promise((done) => setTimeout(done, 4000, kept));
        return Promise.race([fresh, slow]).catch(() => kept);
      })(),
    );
    return;
  }
  // Its files have the version in their name, so a kept copy is always right.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/app/") || url.pathname.startsWith("/real/")) {
    e.respondWith(caches.open(CACHE).then((c) => c.match(url.pathname)).then((hit) => hit || fetch(e.request)));
  }
});
