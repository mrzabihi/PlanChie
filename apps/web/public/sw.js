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

/* ── Web Push (ST03) ───────────────────────────────────────────────────────
 *
 * The delivery worker sends a JSON payload `{ title, body, href, tag }`.
 * `push` shows the notification; `notificationclick` focuses an existing tab
 * on the target path or opens a new one; `pushsubscriptionchange` re-subscribes
 * and re-registers the new endpoint with the server.
 *
 * A push payload is untrusted input: only a relative in-app path is accepted
 * for `href`, so a crafted payload can never navigate the user off-origin.
 */

function safeHref(raw) {
  if (typeof raw !== "string") return "/notifications";
  if (!raw.startsWith("/") || raw.startsWith("//")) return "/notifications";
  return raw;
}

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : "" };
  }
  const title = typeof payload.title === "string" && payload.title ? payload.title : "پلن‌چیه؟";
  const body = typeof payload.body === "string" ? payload.body : "";
  const href = safeHref(payload.href);
  const tag = typeof payload.tag === "string" ? payload.tag : undefined;
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      data: { href },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const href = safeHref(event.notification.data && event.notification.data.href);
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        try {
          const url = new URL(client.url);
          if (url.origin === self.location.origin) {
            if ("focus" in client) return client.focus();
            if ("navigate" in client) return client.navigate(href);
          }
        } catch {
          // ignore malformed client URLs
        }
      }
      return self.clients.openWindow(href);
    }),
  );
});

self.addEventListener("pushsubscriptionchange", (event) => {
  const oldSub = event.oldSubscription;
  const key = oldSub && oldSub.options ? oldSub.options.applicationServerKey : null;
  if (!key) return;
  event.waitUntil(
    self.registration.pushManager
      .subscribe({ userVisibleOnly: true, applicationServerKey: key })
      .then((sub) => {
        const json = sub.toJSON();
        return fetch("/api/notifications/subscription", {
          method: "POST",
          headers: { "content-type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            endpoint: json.endpoint,
            p256dh: json.keys ? json.keys.p256dh : "",
            auth: json.keys ? json.keys.auth : "",
            platform: "web",
          }),
        });
      })
      .catch(() => {}),
  );
});
