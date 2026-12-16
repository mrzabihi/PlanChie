# Map Provider Architecture

Status: **decided** (ADR-0021). This document describes the architecture that is
implemented in `packages/core/src/geo/` and `apps/web/src/lib/geo/`.

## 1. The core split: display ≠ location intelligence

The directive requires that **map display** and **location intelligence** are
separate concerns with separate provider contracts, so that neither is tied to
a single paid vendor.

```
┌──────────────────────────────────────────────────────────────────────┐
│  Browser (client)                                                    │
│                                                                      │
│  MapView (MapLibre GL JS)  ◄── TileProvider (style URL + public key) │
│  SearchBox / RoutePanel    ◄── /api/geo/* (server proxy)             │
└──────────────────────────────────────────────────────────────────────┘
                              │ HTTP (same-origin, no keys)
┌──────────────────────────────────────────────────────────────────────┐
│  Next.js server (apps/web)                                           │
│                                                                      │
│  /api/geo/*  ──►  executeGeo()  ──►  ProviderRegistry               │
│                     │                  ├─ NeshanProvider (live)      │
│                     │                  └─ (future) OSM/Valhalla/…    │
│                     ├─ Governance (budget, circuit breaker, usage)   │
│                     └─ Cache (TTL, per-service)                      │
└──────────────────────────────────────────────────────────────────────┘
```

- **Display** is the browser renderer + tile/style source. It is a *client*
  concern: the renderer is MapLibre GL JS (BSD-3-Clause), and the tile source
  is described by a `TileProvider` descriptor (style URL + public key).
- **Location intelligence** is search, geocoding, reverse geocoding, routing,
  region, and future transit/traffic. It is a *server* concern: the service key
  never leaves the server, and every call goes through the provider registry.

## 2. Provider interfaces

Defined in `packages/core/src/geo/providers.ts` (pure types, no I/O):

| Interface | Methods | Purpose |
|---|---|---|
| `MapProvider` | `id`, `displayName`, `capabilities` | Describes a map display provider (renderer + style) |
| `TileProvider` | `id`, `styleUrl`, `attribution`, `requiresKey` | Describes a tile/style source for the renderer |
| `GeocodingProvider` | `search`, `geocode`, `reverse` | Place search + forward/reverse geocoding |
| `RoutingProvider` | `directions`, `distanceMatrix?`, `isochrone?` | Routing, matrices, reachability |
| `RegionProvider` | `provinces`, `cities` | Administrative divisions |
| `LocationProvider` | `id`, `displayName`, `services`, `geocoding?`, `routing?`, `region?` | A bundle of the above for one vendor |

Every method returns a `ProviderResult<T>`:

```ts
type ProviderResult<T> =
  | { ok: true; data: T; provider: string; cached: boolean; latencyMs: number }
  | { ok: false; error: GeoError; provider: string; latencyMs: number };
```

`GeoError` is the provider-agnostic error shape (`code`, `status`,
`message_fa`). The existing `NeshanErrorCode` values are a superset that maps
1:1 onto `GeoErrorCode`; the Neshan adapter translates them.

## 3. Provider registry and failover

`packages/core/src/geo/registry.ts`:

- Providers register by service (`search`, `geocoding`, `routing`, `region`).
- Each service has an ordered list of providers (primary first).
- `executeGeo(service, request)` tries providers in order:
  1. Skip providers whose circuit breaker is open.
  2. Skip providers that are not configured (no key) — unless no provider is
     configured, in which case return the honest `NOT_CONFIGURED` error.
  3. On a retryable failure (`TIMEOUT`, `UPSTREAM_ERROR`, `RATE_LIMITED`,
     `LIMIT_EXCEEDED`), record the failure and try the next provider.
  4. On a non-retryable failure (`INVALID_ARGUMENT`, `NO_ROUTE`,
     `KEY_INVALID`, `SERVICE_FORBIDDEN`), stop and return it.
- **Failover is only across *configured* providers.** With only Neshan
  configured, failover is a no-op and the honest error is returned.

## 4. MapLibre vs Leaflet evaluation

| Criterion | MapLibre GL JS | Leaflet |
|---|---|---|
| Rendering | WebGL vector tiles, smooth zoom/rotate/pitch | DOM/Canvas raster tiles |
| RTL / Persian labels | Vector style supports `text-field` with Persian; bidi handled by the style | Raster labels are baked into tiles |
| Neshan SDK | **Official** `@neshan-maps-platform/maplibre-sdk` (already installed) | No official Neshan Leaflet SDK |
| Bundle | ~200 KB gzip (dynamic import) | ~40 KB gzip |
| Offline / PWA | Vector style caching possible | Raster tile caching simpler |
| Weak devices | Needs WebGL2 (guarded; honest fallback) | Works without WebGL |
| License | BSD-3-Clause | BSD-2-Clause |
| Existing code | **Already wired** in `neshan-map.tsx` + `location-picker.tsx` | Would be a rewrite |

**Decision: MapLibre GL JS.** It is the official Neshan web SDK, already
implemented and tested, supports vector styles and RTL, and is license-clean.
Leaflet remains a possible *fallback renderer* for WebGL-less devices, but is
not implemented now (the honest fallback text is shown instead).

## 5. Tile policy

- **Production tiles:** Neshan web-map key (`NEXT_PUBLIC_NESHAN_MAP_API_KEY`,
  domain-restricted). The key is public by design (quota credential).
- **Public OSM tile servers are NOT a production fallback.** The OSM Foundation
  tile usage policy forbids heavy/commercial use and requires a valid
  `User-Agent`/`Referer`; using `tile.openstreetmap.org` as a CDN for a
  commercial app violates that policy. A self-hosted or commercial tile
  provider would be a separate `TileProvider` entry, not a silent fallback.
- **No tiles configured → honest fallback** («نقشه به کلید عمومی نقشه نیاز دارد
  و هنوز پیکربندی نشده است.»), never a blank canvas or fake pins.

## 6. Where the map is used

| Surface | Component | Status |
|---|---|---|
| `/map` | `NeshanMap` + search | Built (honest unconfigured state) |
| Create plan (venue) | `LocationPicker` | Built |
| `/admin/neshan` (web) | `NeshanAdmin` | Built |
| Admin panel «نقشه و مکان» | `apps/admin/.../maps` | Built in Phase 2 |
| Explore map | — | Phase 3 (not started) |
| Event detail map | — | Phase 3 (not started) |
| Routing UI | — | Phase 4 (not started) |

## 7. Migration from the Neshan-specific layer

The existing `packages/core/src/geo/*` modules are **kept** as the Neshan
adapter's pure request builders/parsers. The provider-agnostic layer wraps
them:

- `providers.ts` — interfaces + `GeoError`.
- `neshan-adapter.ts` — implements `LocationProvider` using the existing
  `searchRequestSpec`/`parseSearchResponse`, `reverseRequestSpec`/
  `parseReverseResponse`, `directionRequestSpec`/`parseDirectionResponse`,
  `provincesRequestSpec`/`parseRegionList`.
- `governance.ts` — budget classes, usage counters, circuit breaker.
- `cache.ts` — TTL cache (moved from `apps/web/src/lib/neshan/fetch.ts`).
- `registry.ts` — provider registry + failover.

The existing `/api/neshan/*` routes remain for backward compatibility and are
re-implemented on top of `executeGeo()` so there is one execution path.
