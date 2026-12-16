# ADR-0019 — Provider-agnostic mapping & location intelligence

- **Status:** Accepted
- **Date:** 2026-12-15
- **Deciders:** Owner directive (Mapping & Location Intelligence, 2026-12-15)
- **Supersedes:** the Neshan-specific framing in `docs/neshan/INTEGRATION_PLAN.md`
  (that document remains the Phase 1 history; `docs/mapping/` is the authority)

## Context

The existing geo layer (`packages/core/src/geo/*`, `/api/neshan/*`,
`NeshanMap`) is Neshan-specific: naming, the `Api-Key` header, error codes, and
the config gate all assume Neshan. The owner directive requires:

1. Map **display** separated from location **intelligence**.
2. Provider-agnostic interfaces (`MapProvider`, `TileProvider`,
   `GeocodingProvider`, `RoutingProvider`, …).
3. An explicit renderer decision (MapLibre vs Leaflet) so display is not tied
   to a paid Neshan service.
4. Caching, cost governance, and provider failover from day one.
5. Admin map settings + usage monitoring.
6. No fabricated provider responses; honest not-configured states.

Three Neshan resources were audited (`docs/mapping/PROVIDER_AND_REPOSITORY_AUDIT.md`):
`SepehrGhr/Neshan-MCP-Server` (no license), `sepehr071/neshan-mcp` (PolyForm
Noncommercial — commercial use prohibited), and `li.neshan.org/mcp` (hosted
commercial MCP). None of their code is reused.

## Decision

1. **Renderer: MapLibre GL JS** via the official
   `@neshan-maps-platform/maplibre-sdk` (already installed). Leaflet is
   rejected for now: no official Neshan SDK, raster-only labels, and it would
   be a rewrite. MapLibre is BSD-3-Clause and supports vector styles + RTL.
2. **Provider-agnostic layer** in `packages/core/src/geo/`:
   - `providers.ts` — interfaces + `GeoError` + `ProviderResult`.
   - `neshan-adapter.ts` — implements `LocationProvider` over the existing
     pure request builders/parsers.
   - `governance.ts` — cost classes, daily budgets, usage counters, circuit
     breaker.
   - `cache.ts` — TTL cache (search/geocode/reverse 1 h, region 7 d, routing
     never cached).
   - `registry.ts` — provider registry + failover across configured providers.
3. **Server execution** in `apps/web/src/lib/geo/execute.ts` wires registry →
   governance → cache → transport. `/api/neshan/*` routes delegate to it, and
   new `/api/geo/*` routes expose the provider-agnostic contract.
4. **Admin bridge** `/api/internal/admin/geo/status` + `/geo/config` (service
   token) and an admin panel «نقشه و مکان» page showing real config, toggles,
   usage, cache, and circuit state.
5. **Fail-closed:** no key → 503 `NOT_CONFIGURED`; disabled service → 503
   `SERVICE_DISABLED`; budget exhausted → 429 `BUDGET_EXCEEDED`; circuit open
   → 503 `CIRCUIT_OPEN`. Never a fake success.
6. **No code reuse** from the two MCP repositories (license constraints).
7. **Public OSM tile servers are not a production fallback** (tile usage
   policy). A future tile provider is an explicit `TileProvider` entry.

## Consequences

- The existing Neshan-specific modules remain as the adapter's pure builders;
  no breaking change to `/api/neshan/*` consumers.
- Adding a second provider (e.g. OSM/Valhalla) is a new adapter + registry
  entry, not a rewrite.
- Live map/search/routing remain blocked until the owner obtains the Neshan
  keys and activates Search/Region; all surfaces report «پیکربندی‌نشده»
  honestly.
- In-process cache/usage reset on server restart in dev-no-DB; production
  persistence is deferred.

## Related

- `docs/mapping/README.md` (index)
- `docs/mapping/MAP_PROVIDER_ARCHITECTURE.md`
- `docs/mapping/PROVIDER_AND_REPOSITORY_AUDIT.md`
- `docs/neshan/INTEGRATION_PLAN.md` (Phase 1 history)
- `docs/decisions/ADR-0015-geo-bbox-before-postgis.md`
