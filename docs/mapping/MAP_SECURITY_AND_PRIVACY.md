# Map Security & Privacy

## 1. Key handling

| Key | Where | Exposure |
|---|---|---|
| `NESHAN_SERVICE_API_KEY` | server env only | Never sent to the browser, never logged, never in a URL. Injected as the `Api-Key` header by `buildNeshanRequest` inside the server proxy. |
| `NEXT_PUBLIC_NESHAN_MAP_API_KEY` | client bundle | Public by design (web-map quota credential). Must be **domain-restricted** in the Neshan panel. |

- The admin panel shows the service key **masked** (`maskKey`: first 4 + last 4
  or `••••`), never the full value.
- `audit-security.mjs` scans for secrets; no key is committed.
- The service key is read from `process.env` at call time (`readNeshanConfig`),
  never from user input or a request body.

## 2. Fail-closed proxy

Every `/api/neshan/*` and `/api/geo/*` route:

1. Validates input (coordinates, required params) → 400 on bad input.
2. Checks `neshanGate(config, service)` → 503 `NOT_CONFIGURED` or
   `SERVICE_DISABLED` before any network call.
3. Checks the governance budget → 429 `BUDGET_EXCEEDED`.
4. Checks the circuit breaker → 503 `CIRCUIT_OPEN`.
5. Calls upstream with a timeout (`AbortSignal.timeout`).
6. Maps upstream status to a stable error code + Persian message.

No route ever returns a fabricated success, a cached fake result, or a raw
upstream stack trace.

## 3. SSRF / injection

- The upstream base URL is env-only (`NESHAN_BASE_URL`), never user input.
- Endpoint paths are fixed constants in the request builders; user input only
  enters query parameter values, which are `encodeURIComponent`-encoded.
- No user-supplied URL is ever fetched.

## 4. Private location visibility

- A plan's exact coordinates are returned only to callers who can see the plan
  (public plan, or member of a private plan). Public discovery shows the
  coarse `address_band`, not the exact pin, for private plans.
- Private plans never appear in search/autocomplete/sitemap (existing
  non-negotiable #7).
- The geo proxy itself is stateless and does not query plan data; visibility
  enforcement stays in the plan read models.

## 5. Geolocation consent

- Browser geolocation (`navigator.geolocation`) is only requested on an
  explicit user action (e.g. «موقعیت من»), never on page load.
- The user's coordinates are sent only to the same-origin proxy for the
  requested search/reverse call; they are not persisted or logged with a user
  id.
- Denying permission leaves the manual search/address path fully functional.

## 6. Logging

- Errors are logged via the app logger with the error code and route, never the
  key or the full upstream URL (which could contain a key if misconfigured).
- Usage counters store only aggregate counts per service/cost class, not
  per-user coordinates.

## 7. Admin authorization

- `/api/admin/neshan/config` (web) requires an authenticated `admin` user.
- `/api/internal/admin/geo/*` (bridge) requires the service token
  (`Authorization: Bearer $ADMIN_SERVICE_TOKEN`), constant-time compared.
- The admin panel «نقشه و مکان» page requires an authenticated admin session.
