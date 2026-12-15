# Map Cost & Caching

## 1. Cost classes

Every provider call is assigned a cost class:

| Class | Services | Default daily budget |
|---|---|---|
| `cheap` | search, geocoding (reverse/geocode), region | 500 |
| `standard` | routing (direction) | 200 |
| `expensive` | distance matrix, isochrone, trip/TSP | 50 |

Budgets are configurable via env:

- `GEO_DAILY_BUDGET_CHEAP` (default 500)
- `GEO_DAILY_BUDGET_STANDARD` (default 200)
- `GEO_DAILY_BUDGET_EXPENSIVE` (default 50)

The budget resets at local midnight (server time). When a class budget is
exhausted, calls in that class return `BUDGET_EXCEEDED` (429) **without**
calling upstream. Other classes are unaffected.

## 2. Cache TTLs

| Service | TTL | Rationale |
|---|---|---|
| search | 1 hour | Place results change slowly |
| reverse geocoding | 1 hour | Address of a coordinate is stable |
| forward geocoding | 1 hour | Same |
| region (provinces/cities) | 7 days | Administrative divisions rarely change |
| routing (direction) | **not cached** | Live traffic is time-sensitive |

Cache key = endpoint path + serialized query params (never the API key).
Cache entries older than `4 × TTL` are pruned on write. The cache is
in-process (`globalThis`) in dev-no-DB; production maps to Redis or a DB table
(deferred).

## 3. Circuit breaker

Per provider + service:

- Opens after `GEO_CIRCUIT_FAILURE_THRESHOLD` (default 5) consecutive retryable
  failures (`TIMEOUT`, `UPSTREAM_ERROR`, `RATE_LIMITED`, `LIMIT_EXCEEDED`).
- Stays open for `GEO_CIRCUIT_COOLDOWN_MS` (default 60 000 ms).
- While open, calls return `CIRCUIT_OPEN` (503) without calling upstream.
- A successful call resets the failure count and closes the circuit.
- Non-retryable failures (`INVALID_ARGUMENT`, `NO_ROUTE`, `KEY_INVALID`,
  `SERVICE_FORBIDDEN`) do **not** trip the breaker.

## 4. Usage metrics

`packages/core/src/geo/governance.ts` tracks per service:

- `calls` — total attempts
- `successes` / `failures`
- `cacheHits` / `cacheMisses`
- `budgetRejected`
- `circuitRejected`
- `lastCallAt`

These counters are exposed to the admin panel via
`/api/internal/admin/geo/status` and rendered in the «نقشه و مکان» page. They
are **real** counters (incremented on every call), not estimates. They reset on
server restart in dev-no-DB.

## 5. Cost governance flow

```
request
  → validate input
  → gate (configured? service enabled?)
  → cache lookup (if cacheable) ── hit → return cached
  → budget check (cost class) ── exhausted → 429 BUDGET_EXCEEDED
  → circuit check ── open → 503 CIRCUIT_OPEN
  → upstream call (timeout)
  → record usage (success/failure)
  → cache store (if cacheable)
  → return
```

## 6. Admin controls

- Per-service kill-switches (search/geocoding/routing/region) — persisted in
  the server-process dev store, genuinely gate the proxy.
- Clear cache — empties the in-process cache.
- Reset usage — zeroes the usage counters.
- Budget values are env-configured (not editable from the UI in Phase 2; a
  settings table is deferred).
