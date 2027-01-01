/* The build replaces these placeholders with the complete, versioned shell. */
const VERSION = "099afc730a023c615b60";
const FILES = ["index.html","assets/app-5XYKMPUW.js","assets/app-JLEIT5ND.css","assets/app-2MY75VPH.js","assets/app-ADSC6WOH.css","manifest.webmanifest","icon-192.png","icon-512.png"];
const ROOT = new URL("./", self.location.href);
const PREFIX = "java-roadmap-shell-" + encodeURIComponent(ROOT.pathname) + "-";
const CACHE = PREFIX + VERSION;
const absolute = (file) => new URL(file, ROOT).href;
const allowed = new Set(FILES.map(absolute));

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    try {
      // Installation is atomic from the application's perspective. An update
      // stays waiting until every local learning material and asset is saved.
      await cache.addAll(FILES.map((file) => new Request(absolute(file), { cache: "reload" })));
    } catch (error) {
      await caches.delete(CACHE);
      throw error;
    }
  })());
});
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = (await caches.keys()).filter((key) => key.startsWith(PREFIX));
    // Keep one older shell for tabs which still have the previous HTML open.
    const previous = keys.filter((key) => key !== CACHE).slice(-1);
    await Promise.all(keys.filter((key) => key !== CACHE && !previous.includes(key)).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener("message", (event) => {
  // Activation is requested only by an explicit update action in the UI.
  if (event.data?.type === "ACTIVATE_UPDATE") self.skipWaiting();
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== ROOT.origin) return;
  const home = url.pathname === ROOT.pathname || url.pathname === new URL("index.html", ROOT).pathname;
  if (request.mode === "navigate" && home) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(absolute("index.html"))) || fetch(request);
    })());
  } else if (allowed.has(url.href)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(request)) || (await caches.match(request)) || fetch(request);
    })());
  }
  // Supabase, auth callbacks, external links and arbitrary API responses are
  // never stored. Progress continues through the existing local/sync pipeline.
});
