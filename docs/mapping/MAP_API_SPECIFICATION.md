# Map API Specification

## 1. Public proxy routes (web, same-origin)

All routes are `force-dynamic`, return `Cache-Control: no-store`, and never
expose a key. Errors are `{ ok: false, code, message_fa }` with an honest HTTP
status.

| Route | Method | Query | Service | Cache |
|---|---|---|---|---|
| `/api/neshan/config` | GET | — | — | none |
| `/api/neshan/search` | GET | `term`, `lat`, `lng` | search | 1 h |
| `/api/neshan/reverse` | GET | `lat`, `lng` | geocoding | 1 h |
| `/api/neshan/geocode` | GET | `address` | geocoding | 1 h |
| `/api/neshan/direction` | GET | `origin`, `destination`, `type`, `alternative`, `waypoints`, `avoidTrafficZone`, `avoidOddEvenZone` | routing | none (live traffic) |
| `/api/neshan/region/provinces` | GET | — | region | 7 d |
| `/api/neshan/region/[provinceId]/cities` | GET | path param `provinceId` | region | 7 d |

### Provider-agnostic routes (Phase 1)

| Route | Method | Query | Notes |
|---|---|---|---|
| `/api/geo/status` | GET | — | Public readiness snapshot: configured providers, per-service availability, map key presence. No secrets. |
| `/api/geo/search` | GET | `term`, `lat`, `lng` | Same contract as `/api/neshan/search`, executed via `getGeoRegistry().search(...)`. |
| `/api/geo/reverse` | GET | `lat`, `lng` | Via `getGeoRegistry().reverse(...)`. |
| `/api/geo/direction` | GET | same as `/api/neshan/direction` | Via `getGeoRegistry().directions(...)`. |

The `/api/neshan/*` routes are kept for backward compatibility and delegate to
the same `getGeoRegistry()` path, so there is one execution path (registry →
governance → cache → provider).

### Error codes

| Code | HTTP | Meaning |
|---|---|---|
| `NOT_CONFIGURED` | 503 | No service key configured |
| `SERVICE_DISABLED` | 503 | Admin kill-switch is off |
| `BUDGET_EXCEEDED` | 429 | Daily request budget for the cost class is exhausted |
| `CIRCUIT_OPEN` | 503 | Provider circuit breaker is open after repeated failures |
| `INVALID_ARGUMENT` | 400 | Missing/invalid query parameter |
| `COORD_PARSE` | 400 | Coordinate could not be parsed |
| `NO_ROUTE` | 422 | Routing found no route |
| `LIMIT_EXCEEDED` | 429 | Upstream quota exceeded |
| `RATE_LIMITED` | 429 | Upstream rate limit |
| `KEY_INVALID` | 502 | Upstream rejected the key |
| `SERVICE_FORBIDDEN` | 502 | Service not activated on the key |
| `UPSTREAM_ERROR` | 502 | Upstream 5xx / network error |
| `TIMEOUT` | 504 | Upstream timeout |
| `UNKNOWN` | 502 | Unclassified upstream error |

## 2. Admin bridge routes (web, service-token protected)

Called by the admin panel (`apps/admin`) with
`Authorization: Bearer $ADMIN_SERVICE_TOKEN`.

| Route | Method | Purpose |
|---|---|---|
| `/api/internal/admin/geo/status` | GET | Full config snapshot: masked service key, map key presence, base URL, per-service toggles, provider list, usage counters, cache stats, circuit state |
| `/api/internal/admin/geo/config` | POST | Set per-service toggles (`{ services: { search: false } }`), clear cache (`{ clearCache: true }`), reset usage (`{ resetUsage: true }`) |

Both require the service token; the admin panel additionally requires an
authenticated admin session with `admin.settings.read` / `admin.settings.write`
(or the existing admin role gate).

## 3. Request/response shapes

### Search

```
GET /api/geo/search?term=کافه&lat=35.6892&lng=51.389
→ 200 { ok: true, results: [{ title, address, lat, lng }], provider: "neshan", cached: false }
→ 503 { ok: false, code: "NOT_CONFIGURED", message_fa: "سرویس نقشه هنوز پیکربندی نشده است." }
```

### Direction

```
GET /api/geo/direction?origin=35.6892,51.389&destination=35.7,51.4&type=car&alternative=1
→ 200 { ok: true, routes: [{ encodedPolyline, distanceMeters, durationSeconds, durationText }], provider: "neshan" }
```

### Status

```
GET /api/geo/status
→ 200 {
  ok: true,
  configured: false,
  providers: [{ id: "neshan", displayName: "نشان", configured: false, services: { search: true, geocoding: true, routing: true, region: true } }],
  map: { keyPresent: false },
  services: { search: true, geocoding: true, routing: true, region: true }
}
```

## 4. Rate limiting

The proxy routes are same-origin and read-only. Upstream cost is bounded by the
governance budget (see `MAP_COST_AND_CACHING.md`). A per-IP rate limit on the
public `/api/geo/*` routes is a Phase 3 hardening item (the existing app-level
rate limiter can be applied there).
