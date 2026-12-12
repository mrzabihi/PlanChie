/* PlanChie service worker — ADR-0008.
 * App shell precache; network-first for fresh data; offline fallback.
 * Ticket/QR caching (stale-while-revalidate) arrives with ticketing in R5.
 */

const CACHE = "planchie-v1";
const OFFLINE_URL = "/offline";
const PRECACHE = [
  "/",
  "/offline",
  "/manifest.webmanifest",
  // Splash asset — the cold-start knitted-pin splash must render offline.
  "/brand/splash/knit-v2-bc246b38054b.webp",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache API or auth.
  if (url.pathname.startsWith("/api/")) return;

  // Navigation requests: network-first, fallback to offline page.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match(OFFLINE_URL).then((r) => r ?? new Response("آفلاین", { status: 503 })),
      ),
    );
    return;
  }

  // Static assets: cache-first.
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/brand/")
  ) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ??
          fetch(request).then((res) => {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(request, copy));
            return res;
          }),
      ),
    );
  }
});
