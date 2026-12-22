/* PlanChie service worker — ADR-0008.
 *
 * Staleness fix (2026-12-12): the previous worker used a fixed cache name
 * ("planchie-v1") and served /_next/static/* cache-first. Because Next.js
 * content-hashes those files, a *new* build writes new filenames — but the
 * HTML that references them was also cached, so the browser kept loading the
 * old HTML → old chunk names → old UI. Users saw "my changes don't appear".
 *
 * New strategy:
 *   - Cache name is keyed by the build id injected at install time, so every
 *     deploy gets a fresh cache and the old one is deleted on activate.
 *   - Navigations (HTML) are NETWORK-FIRST with a short timeout, so a fresh
 *     deploy is picked up on the next load; offline still falls back to cache.
 *   - /_next/static/* stays cache-first (safe: filenames are content-hashed).
 *   - API and auth are never cached.
 */

const BUILD_ID = new URL(self.location.href).searchParams.get("v") || "dev";
const CACHE = `planchie-${BUILD_ID}`;
const OFFLINE_URL = "/offline";
const PRECACHE = [
  "/offline",
  "/manifest.webmanifest",
  "/brand/splash/knit-v2-bc246b38054b.webp",
];

/* SE04 — private app routes are NEVER cached as HTML.
 *
 * A cached authenticated navigation (e.g. account A's passport) would be
 * served to account B after logout + offline restore. Only public surfaces
 * (landing, magazine, offline) may be cached; every app route is network-only
 * and falls back to the offline page when the network is gone. */
const PRIVATE_PREFIXES = [
  "/home",
  "/discover",
  "/plans",
  "/groups",
  "/profile",
  "/passport",
  "/settings",
  "/notifications",
  "/tickets",
  "/friends",
  "/invites",
  "/albums",
  "/calendar",
  "/map",
  "/scan",
  "/debts",
  "/support",
  "/admin",
  "/magazine/write",
  "/magazine/memory",
  "/auth",
];

function isPrivatePath(pathname) {
  return PRIVATE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Drop every cached navigation (private HTML) — called on logout. */
async function clearPrivateCaches() {
  const keys = await caches.keys();
  await Promise.all(
    keys.map(async (key) => {
      const cache = await caches.open(key);
      const requests = await cache.keys();
      await Promise.all(
        requests
          .filter((req) => {
            try {
              const u = new URL(req.url);
              return req.mode === "navigate" || isPrivatePath(u.pathname);
            } catch {
              return false;
            }
          })
          .map((req) => cache.delete(req)),
      );
    }),
  );
}

self.addEventListener("message", (event) => {
  const data = event.data;
  if (data && data.type === "CLEAR_PRIVATE_CACHES") {
    event.waitUntil(clearPrivateCaches());
  }
});

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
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

/** Network-first with a timeout; falls back to cache, then offline page. */
async function networkFirst(request, fallbackUrl) {
  const cache = await caches.open(CACHE);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const fresh = await fetch(request, { signal: controller.signal });
    clearTimeout(timer);
    if (fresh && fresh.ok) cache.put(request, fresh.clone());
    return fresh;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    if (fallbackUrl) {
      const offline = await cache.match(fallbackUrl);
      if (offline) return offline;
    }
    return new Response("آفلاین", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }
}

/**
 * SE04 — private navigations are network-only: never read from or written to
 * the cache, so account A's HTML can never be replayed to account B. When the
 * network is gone the offline page is shown instead of stale private data.
 */
async function networkOnlyPrivate(request) {
  try {
    return await fetch(request);
  } catch {
    const cache = await caches.open(CACHE);
    const offline = await cache.match(OFFLINE_URL);
    if (offline) return offline;
    return new Response("آفلاین", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache API or auth.
  if (url.pathname.startsWith("/api/")) return;

  // Navigations: private app routes are network-only (SE04); public routes
  // stay network-first so a new deploy is seen immediately.
  if (request.mode === "navigate") {
    if (isPrivatePath(url.pathname)) {
      event.respondWith(networkOnlyPrivate(request));
      return;
    }
    event.respondWith(networkFirst(request, OFFLINE_URL));
    return;
  }

  // Content-hashed build assets: cache-first is safe and fast.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.open(CACHE).then((cache) =>
        cache.match(request).then(
          (cached) =>
            cached ??
            fetch(request).then((res) => {
              if (res.ok) cache.put(request, res.clone());
              return res;
            }),
        ),
      ),
    );
    return;
  }

  // Brand/icon/illustration assets: stale-while-revalidate. Illustrations are
  // included so the recoverable-error art still shows when offline.
  if (
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/brand/") ||
    url.pathname.startsWith("/assets/illustrations/")
  ) {
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const network = fetch(request)
          .then((res) => {
            if (res.ok) cache.put(request, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached ?? network;
      }),
    );
  }
});
