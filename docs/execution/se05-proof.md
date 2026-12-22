# SE05 — مسیرهای پرهزینه پایدار بمانند

| | |
|---|---|
| **نقش** | مسئول سامانه |
| **هدف** | مسیرهای پرهزینه پایدار بمانند |
| **وقتی** | حد مجاز جستجو، OTP، دعوت و upload را در تست کنترل‌شده رد می‌کنم |
| **آنگاه** | محدودیت قابل مشاهده، عدم کار مضاعف و بازیابی بعد از مهلت اثبات شود |
| **بررسی‌ها** | `security`, `api` |

## Gap found

- `rateLimitAllow` returned a bare boolean, so a blocked caller got a generic
  `RATE_LIMITED` with no `Retry-After` header and no wait time in the body.
- The search route, OTP request, invite unlock, and the two photo upload routes
  all checked the limit, but none told the client how long to wait.
- The search card showed a static «درخواست‌ها زیاد شد» message with no wait time.
- Photo uploads (profile + memory media) had **no** rate limit at all, so a
  signed-in account could hammer the decode/strip pipeline.

## What was built

- **`packages/shared/src/errors.ts`** — `Errors.rateLimited(retryAfterSeconds?)` now
  carries `details.retryAfterSeconds` when known (still code `RATE_LIMITED`, 429).
- **`packages/core/src/auth/dev-store.ts`** — `rateLimitRetryAfterSeconds(key, limit, windowMs)`
  (seconds until the oldest hit leaves the window, rounded up, ≥ 1) and
  `rateLimitCheck(key, limit, windowMs)` → `{ allowed, retryAfterSeconds }`, plus
  `devResetRateLimits()` for tests.
- **`apps/web/src/lib/http/error-response.ts`** — `appErrorResponse(err)` turns an
  `AppError` into JSON and adds `Retry-After` + `Cache-Control: no-store` for a
  rate limit.
- **Search** (`apps/web/src/app/api/search/route.ts`) — uses `rateLimitCheck`
  before any search work; blocked callers get `Retry-After`.
- **OTP request** (`packages/core/src/auth/otp.usecase.ts`) — `rateLimitCheck`
  before the dev/DB path; `Errors.rateLimited(retryAfterSeconds)`.
- **Invite unlock** (`packages/core/src/invite/invite.usecase.ts`) — `rateLimitCheck`
  before loading the invite; `Errors.rateLimited(retryAfterSeconds)`.
- **Uploads** — `apps/web/src/app/api/profile/photo/route.ts` and
  `apps/web/src/app/api/magazine/memories/[id]/media/route.ts` now cap uploads
  per user (10/min) **before** reading the multipart body, returning 429 +
  `Retry-After`.
- **Search UI** (`apps/web/src/components/discover/search-card.tsx`,
  `apps/web/src/lib/search-status.ts`) — `parseRetryAfter` reads the header and
  the rate-limited state shows the wait in Persian digits.

## Tests

- `packages/core/src/auth/rate-limit.test.ts` (6 tests) — allows up to the limit,
  blocks with a positive retry-after, retry-after counts down, recovers after the
  window, keys are independent, `Errors.rateLimited` details.
- `apps/web/src/lib/http/error-response.test.ts` (4 tests) — 429 + `Retry-After`
  header + body details; omitted when unknown; not added for other errors;
  `parseRetryAfter` parsing.

## Verification

- `npx vitest run packages/core/src/auth/rate-limit.test.ts apps/web/src/lib/http/error-response.test.ts` → **10 tests passed**.
- `npx tsc -b` → clean.
- `npx eslint` on the changed files → 0 errors, 0 warnings.
- Full suite → see the run recorded in the session log.

## Notes

- The limit is checked before any expensive work (search query, OTP send, invite
  load, multipart read/decode), so a blocked caller does no extra work.
- Recovery is automatic: once the window passes the same key is allowed again.
- Other existing `rateLimitAllow` callers (discovery, passport, username, …) keep
  their current behaviour; they can adopt `rateLimitCheck` the same way.

## Independent review — Pending
