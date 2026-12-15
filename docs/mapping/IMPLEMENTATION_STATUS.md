# Implementation Status

Last updated: 2026-12-15.

## Phase 0 — Audit + architecture decision: **DONE**

- Audited the three Neshan resources (two MCP repos + hosted MCP) and recorded
  licensing/reuse decisions (`PROVIDER_AND_REPOSITORY_AUDIT.md`).
- Audited the existing geo layer (`packages/core/src/geo/*`, `/api/neshan/*`,
  `NeshanMap`, `LocationPicker`, `/admin/neshan`).
- Decided MapLibre GL JS as renderer and the provider-agnostic architecture
  (`MAP_PROVIDER_ARCHITECTURE.md`, `ADR-0019-provider-agnostic-mapping.md`).
- Wrote the 11-file `docs/mapping/` set.

## Phase 1 — Provider-agnostic location intelligence layer: **DONE (code + tests)**

- `packages/core/src/geo/providers.ts` — interfaces + `GeoError` +
  `ProviderResult`.
- `packages/core/src/geo/neshan-adapter.ts` — Neshan `LocationProvider`.
- `packages/core/src/geo/governance.ts` — cost classes, budgets, usage,
  circuit breaker.
- `packages/core/src/geo/cache.ts` — TTL cache.
- `packages/core/src/geo/registry.ts` — registry + failover.
- `apps/web/src/lib/geo/execute.ts` — server execution wiring.
- `/api/geo/status`, `/api/geo/search`, `/api/geo/reverse`, `/api/geo/direction`
  routes; `/api/neshan/*` routes delegate to the same path.
- Unit tests for providers/adapter/registry/governance/cache.

**Blocked on owner:** live Neshan credentials (`NESHAN_SERVICE_API_KEY`,
`NEXT_PUBLIC_NESHAN_MAP_API_KEY`) and Search/Region activation tickets. Until
then every live route returns 503 `NOT_CONFIGURED` honestly.

## Phase 2 — Admin map settings + usage monitoring: **DONE**

- Bridge routes `/api/internal/admin/geo/status` and `/geo/config`.
- Admin panel page `/maps` («نقشه و مکان») with real config, toggles, usage,
  cache, circuit state.
- Web admin page `/admin/neshan` retained.

## Phase 3 — Explore map integration: **NOT STARTED**

- Map view on `/discover` with plan pins, clustering, bbox filtering.
- Event detail map.
- Requires live map key for visual verification.

## Phase 4 — Routing UI: **NOT STARTED**

- Route panel (origin/destination, mode, alternatives, polyline).
- Requires live service key.

## Phase 5 — Production excellence: **NOT STARTED**

- Persistent settings/usage tables (DB), Redis cache, per-IP rate limiting,
  observability, load tests.

## Open blockers

| Blocker | Owner action |
|---|---|
| Neshan service key | Obtain from panel.neshan.org, set `NESHAN_SERVICE_API_KEY` |
| Neshan web-map key | Obtain, domain-restrict, set `NEXT_PUBLIC_NESHAN_MAP_API_KEY` |
| Search + Region activation | Open activation tickets in the Neshan panel |
| Live verification | Run the checklist in `TESTING_AND_QA.md` once keys exist |
