# 06 — API Audit

> Endpoint inventory, authentication, validation, error handling, rate limits, idempotency.
> 70 route handlers under `apps/web/src/app/api`, 10 under `apps/admin/src/app/api`.

## 1. Inventory

| Surface | Count | Auth |
|---|---|---|
| Web API routes | 70 | session cookie / service token / public |
| Admin API routes | 10 | admin session cookie |
| Internal admin bridge | 9 (`/api/internal/admin/*`) | `ADMIN_SERVICE_TOKEN` |

## 2. Strengths

1. **Consistent error shape** — `AppError.toJSON()` → `{ code, message_fa }` with `.httpStatus`.
2. **Auth marker on every protected route** — `audit:security` verifies this and passes.
3. **Service-token bridge** — internal admin routes require `isInternalAdminAuthorized`.
4. **Validation in usecases** — zod `safeParse` surfaces the Persian reason as 422 (fixed: raw
   `ZodError` was a 500).
5. **No stack traces leaked** — handlers catch and return generic 500 with a Persian message.

## 3. Findings

| ID | Finding | Severity | Evidence |
|---|---|---|---|
| API-1 | **Rate limiting is sparse** — only `/api/discovery` and `/api/reports` throttle. Login, OTP, invites, donations, uploads are not uniformly limited. | HIGH | grep `rateLimit` → 2 routes |
| API-2 | **No request-size / content-type guard** on several POST handlers (`await req.json()` unbounded). | MEDIUM | admin login, staff routes |
| API-3 | **No correlation/request ID** propagated through handlers/logs. | MEDIUM | no `x-request-id` |
| API-4 | **No API versioning strategy** documented. | LOW | — |
| API-5 | **Pagination limits** — present on list routes but not uniformly capped. | LOW | varies |
| API-6 | **DTO discipline** — most routes return explicit shapes; a few return whole rows. | LOW | varies |

## 4. Recommendations

1. **API-1** — add a shared rate-limit helper and apply to auth/OTP/invite/donation/upload.
2. **API-2** — cap body size + require `application/json` on mutations.
3. **API-3** — add a request-id middleware and include it in structured logs.
4. **API-4** — ADR for versioning (recommend: no prefix for v1, additive-only; introduce
   `/api/v2` only on a breaking change).
5. **API-5/6** — standardize pagination caps and response DTOs.

## 5. What must not regress

- `{ code, message_fa }` error contract.
- Auth marker on every protected route.
- Service-token bridge for internal admin.
- 422 (not 500) for validation failures.
