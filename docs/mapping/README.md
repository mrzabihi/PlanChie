# PlanChie? — Mapping & Location Intelligence

This directory is the documentation set for the Mapping & Location Intelligence
platform. It describes the **actual implementation** in this repository, the
provider-agnostic architecture, the honest credential-blocked status, and the
remaining phases.

## Documents

| File | Contents |
|---|---|
| `PROVIDER_AND_REPOSITORY_AUDIT.md` | Audit of the three Neshan resources (two MCP repos + hosted MCP), licensing, reuse decision |
| `MAP_PROVIDER_ARCHITECTURE.md` | Architecture decision: display vs location intelligence, provider interfaces, MapLibre vs Leaflet, hybrid strategy |
| `GEOLOCATION_DATA_MODEL.md` | Coordinate conventions, existing `plan_location`/`place` schema, logical entities, geospatial querying |
| `MAP_API_SPECIFICATION.md` | Existing `/api/neshan/*` proxy + provider-agnostic execution layer + admin bridge endpoints |
| `ROUTING_AND_NAVIGATION.md` | Routing request/response contract, modes, alternatives, waypoints, limitations |
| `MAP_SECURITY_AND_PRIVACY.md` | Key handling, fail-closed proxy, private location visibility, geolocation consent |
| `MAP_COST_AND_CACHING.md` | Cache TTLs, request budget, circuit breaker, usage metrics, cost governance |
| `ADMIN_MAP_CONFIGURATION.md` | Admin «نقشه و مکان» panel: provider status, toggles, usage, cache |
| `TESTING_AND_QA.md` | Unit/integration/browser test coverage and what is mock vs live |
| `IMPLEMENTATION_STATUS.md` | Phase-by-phase status, blockers, remaining work |

## Quick facts

- **Renderer:** MapLibre GL JS via `@neshan-maps-platform/maplibre-sdk` (already
  installed and wired in `apps/web/src/components/map/neshan-map.tsx`).
- **Provider abstraction:** `packages/core/src/geo/providers.ts` (interfaces),
  `packages/core/src/geo/neshan-adapter.ts` (Neshan adapter),
  `packages/core/src/geo/governance.ts` (budget/usage/circuit breaker),
  `packages/core/src/geo/cache.ts` (TTL cache), `packages/core/src/geo/registry.ts`
  (provider registry + failover).
- **Server execution:** `apps/web/src/lib/geo/execute.ts` wires the registry,
  governance, cache and the existing `neshanFetch` transport.
- **Credentials:** `NESHAN_SERVICE_API_KEY` (server-only) and
  `NEXT_PUBLIC_NESHAN_MAP_API_KEY` (public, domain-restricted) are **not yet
  configured**. Every live surface reports «پیکربندی‌نشده» honestly (503
  `NOT_CONFIGURED`); no fabricated map, route, or search result exists.
- **Earlier phase tracker:** `docs/neshan/INTEGRATION_PLAN.md` (Neshan Phase 1
  infrastructure). This directory supersedes it as the mapping authority.

## Environment variables

| Variable | Scope | Purpose |
|---|---|---|
| `NESHAN_SERVICE_API_KEY` | server only | Service key for search/geocode/reverse/routing/region |
| `NEXT_PUBLIC_NESHAN_MAP_API_KEY` | client (public) | Web-map key for the MapLibre SDK (domain-restricted) |
| `NESHAN_BASE_URL` | server | Override upstream base URL (default `https://api.neshan.org`) |
| `NESHAN_TIMEOUT_MS` | server | Upstream timeout (default 6000) |
| `NESHAN_SEARCH_ENABLED` / `NESHAN_GEOCODING_ENABLED` / `NESHAN_ROUTING_ENABLED` / `NESHAN_REGION_ENABLED` | server | Per-service kill-switches (`0`/`1`) |
| `GEO_DAILY_BUDGET_CHEAP` / `GEO_DAILY_BUDGET_STANDARD` / `GEO_DAILY_BUDGET_EXPENSIVE` | server | Daily request budget per cost class (defaults 500/200/50) |
| `GEO_CIRCUIT_FAILURE_THRESHOLD` / `GEO_CIRCUIT_COOLDOWN_MS` | server | Circuit breaker tuning (defaults 5 failures / 60s) |

## Known limitations

- No live Neshan credentials are configured in this environment; all live
  provider calls are blocked by the fail-closed gate.
- Search and Region services additionally require activation tickets in the
  Neshan panel (owner action).
- The in-process cache and usage counters live on `globalThis` (dev-no-DB);
  they reset on server restart and are not shared across processes.
- Public OSM tile servers are **not** used as a production fallback (see
  `MAP_PROVIDER_ARCHITECTURE.md` for the tile policy analysis).
