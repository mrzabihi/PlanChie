# Admin Map Configuration

## 1. Surfaces

There are two admin surfaces for mapping:

1. **Web admin page** `/admin/neshan` (in `apps/web`) — the original Phase 1
   page: masked service key, map key presence, per-service toggles, cache
   stats, clear cache.
2. **Admin panel page** `/maps` (in `apps/admin`, «نقشه و مکان») — the Phase 2
   surface that reads the same state through the service-token bridge and adds
   provider status, usage counters, circuit state, and budget display.

## 2. Admin panel «نقشه و مکان» (`apps/admin/src/app/(panel)/maps/page.tsx`)

Data source: `GET /api/internal/admin/geo/status` on the web app via the
bridge (`apps/admin/src/lib/admin/bridge.ts`).

Displayed sections:

- **وضعیت کلی** — configured / not configured, base URL, map key present.
- **کلیدها** — service key masked, map key present/absent.
- **سرویس‌ها** — per-service toggle (search, geocoding, routing, region) with
  a real switch that POSTs to `/api/internal/admin/geo/config`.
- **مصرف** — per-service usage counters (calls, successes, failures, cache
  hits/misses, budget/circuit rejections) and the daily budget per cost class.
- **حافظهٔ موقت** — cache size, clear-cache button.
- **مدار قطع** — circuit breaker state per service.

All values are real server state. When no key is configured the page shows the
honest «پیکربندی‌نشده» state and the toggles still work (they gate the proxy).

## 3. Bridge endpoints

| Endpoint | Method | Body | Effect |
|---|---|---|---|
| `/api/internal/admin/geo/status` | GET | — | Returns the full snapshot |
| `/api/internal/admin/geo/config` | POST | `{ services?: Partial<Record<Service, boolean>>, clearCache?: boolean, resetUsage?: boolean }` | Applies toggles / clears cache / resets usage |

Both require `Authorization: Bearer $ADMIN_SERVICE_TOKEN`.

## 4. Persistence

- Toggles and usage live on `globalThis` in the web server process (dev-no-DB
  convention). They survive a browser refresh but not a server restart.
- Production persistence maps to a settings table (deferred to production
  excellence, same as the existing Neshan Phase 1 note).

## 5. Permissions

The admin panel page is behind the existing admin session gate. The bridge
requires the service token. No new permission key is introduced in Phase 2;
the page is visible to authenticated admins like the other panel pages.
