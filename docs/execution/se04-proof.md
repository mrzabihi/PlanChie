# SE04 — خروج از حساب، داده‌های حساب قبلی را لو ندهد

| | |
|---|---|
| **نقش** | عضو |
| **هدف** | بعد از خروج، حساب بعدی روی همان دستگاه حتی یک فریم از داده‌های حساب قبلی را نبیند |
| **وقتی** | خروج، ورود حساب دیگر، Back، یا بازیابی آفلاین PWA رخ می‌دهد |
| **آنگاه** | هیچ داده‌ای از حساب قبلی دیده نشود و پاسخ‌های دیررس هم اعمال نشوند |
| **بررسی‌ها** | `security`, `ui` |

## Leak vectors found

1. **Service worker cached private navigations.** `apps/web/public/sw.js` cached every
   navigation network-first, including authenticated app routes (`/passport`, `/profile`, …).
   After logout + offline restore, account A's HTML could be replayed to account B.
2. **bfcache.** Pressing Back after logout can restore the previous account's page from the
   browser's back-forward cache with no network request.
3. **Late responses.** An in-flight search/profile fetch started under account A could
   resolve after the session switched and render A's data for B.
4. **HTTP cache.** Private app routes had no `Cache-Control: private, no-store`, so the
   browser HTTP cache could store authenticated HTML.
5. **Logout was duplicated** in two components with slightly different cleanup.

## What was built

- **`apps/web/src/lib/auth/session-epoch.ts`** — a monotonic epoch bumped on logout;
  `currentSessionEpoch()` / `isSessionEpochCurrent(captured)` let every async client read
  discard a response that resolves after the session changed.
- **`apps/web/src/lib/auth/logout-client.ts`** — one `performLogout()` path: revoke the
  session (`POST /api/auth/logout`), bump the epoch, purge device traces (ST07), clear
  session-scoped scroll positions, ask the service worker to drop private caches, and
  broadcast `planchie:logout`. Both `logout-button.tsx` and `user-menu.tsx` now call it.
- **`apps/web/public/sw.js`** — `PRIVATE_PREFIXES` + `isPrivatePath`; private navigations
  are **network-only** (`networkOnlyPrivate`, never read from or written to the cache, offline
  falls back to `/offline`); a `CLEAR_PRIVATE_CACHES` message handler drops cached
  navigations and private paths on logout while keeping static assets.
- **`apps/web/src/components/auth/session-guard.tsx`** — mounted in the product layout;
  on `pageshow` with `persisted === true` (bfcache restore) it forces a fresh load so the
  server re-resolves the current session.
- **`apps/web/src/components/discover/search-card.tsx`** — captures the session epoch at
  request start and discards results (initial search and load-more) if the epoch changed;
  on `planchie:logout` it aborts in-flight requests and clears rendered results/query.
- **`apps/web/src/middleware.ts`** — every pass-through on a private app route carries
  `Cache-Control: private, no-store`; public surfaces (landing, magazine, offline) and API
  routes are untouched.

## Tests

- `apps/web/src/lib/auth/session-epoch.test.ts` (4 tests) — epoch invalidation semantics.
- `apps/web/src/lib/auth/sw-private-cache.test.ts` (3 tests) — loads the real `sw.js` in a
  VM sandbox with a fake Cache API: a private navigation is never cached and never replayed
  offline; a public navigation is still cached; `CLEAR_PRIVATE_CACHES` drops cached
  navigations but keeps static assets.
- `apps/web/src/middleware.test.ts` (3 tests) — private routes get `private, no-store`;
  public surfaces and API routes do not.
- `vitest.config.ts` — added the `@/` alias so route/middleware tests import the real modules.

## Verification

- `npx vitest run apps/web/src/lib/auth/session-epoch.test.ts apps/web/src/lib/auth/sw-private-cache.test.ts apps/web/src/middleware.test.ts` → **10 tests passed**.
- `npx tsc -b` → clean.
- `npx eslint` on the changed files → 0 errors, 0 warnings.
- Full suite → see the run recorded in the session log.

## Notes

- The service worker cache name is keyed by build id, so the new worker activates on the
  next deploy and the old cache is deleted.
- `CLEAR_PRIVATE_CACHES` is best-effort: if no worker is active the local purge still runs.

## Independent review — Pending
