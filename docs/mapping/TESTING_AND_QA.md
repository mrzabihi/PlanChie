# Testing & QA

## 1. What is tested (and how)

| Area | Test file | Type |
|---|---|---|
| Coordinates, request builders, parsers, error mapping, config gate | `packages/core/src/geo/geo.test.ts` | Unit (pure, no network) |
| Provider interfaces, Neshan adapter, registry, failover | `packages/core/src/geo/providers.test.ts` | Unit (injected fake transport) |
| Governance: budget, usage, circuit breaker | `packages/core/src/geo/providers.test.ts` (`describe("geo governance")`) | Unit |
| Cache TTL + pruning | `packages/core/src/geo/providers.test.ts` (`describe("geo cache")`) | Unit |
| Admin geo bridge routes | not unit-tested; verified live with the service token (see §3) | Manual probe |
| Admin panel «نقشه و مکان» render | not yet covered by a browser snapshot | Gap |

## 2. Mock vs live — explicit

- **Unit tests use injected fake transports.** They prove the request shape,
  parsing, error mapping, budget/circuit logic, and failover behavior. They do
  **not** prove live Neshan connectivity.
- **No live Neshan call has been made in this environment** because
  `NESHAN_SERVICE_API_KEY` and `NEXT_PUBLIC_NESHAN_MAP_API_KEY` are not
  configured. Every live route returns the honest 503 `NOT_CONFIGURED`.
- The map component's unconfigured fallback is verified in the browser; the
  live map render is **not** verified (no key).

## 3. How to verify locally

```bash
# pure geo layer
npx vitest run packages/core/src/geo

# full gates
npx tsc -b --pretty false
npx tsc -p apps/admin --noEmit
npx eslint apps packages
node scripts/audit-security.mjs
node scripts/audit-design-tokens.mjs
node scripts/audit-ui-text.mjs
```

## 4. Live verification checklist (when keys are obtained)

1. Set `NESHAN_SERVICE_API_KEY` and `NEXT_PUBLIC_NESHAN_MAP_API_KEY` in
   `apps/web/.env.local` (never commit).
2. Restart the web dev server.
3. `GET /api/neshan/config` → `configured: true`, `map.keyPresent: true`.
4. `GET /api/neshan/search?term=…&lat=35.6892&lng=51.389` → real results.
5. `GET /api/neshan/direction?origin=…&destination=…` → real routes.
6. Open `/map` → real tiles render (WebGL2 required).
7. Open `/admin/neshan` and the admin panel `/maps` → usage counters increment.
8. Confirm Search and Region services are activated on the key (otherwise they
   return `SERVICE_FORBIDDEN`).

## 5. Known test gaps

- No browser E2E for the live map (blocked on keys).
- No load test for the proxy (Phase 3).
- The admin panel `/maps` page has no dedicated unit test or browser snapshot
  yet; its bridge endpoint was probed live with the service token and returned
  the real snapshot (configured: false, zero usage).
- The `/api/geo/*` route handlers have no route-level unit tests; the pure
  registry/adapter logic they call is covered by `providers.test.ts`.
