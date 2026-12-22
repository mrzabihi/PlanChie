# SR08 — خطای جستجو را از نبود نتیجه تشخیص دهم

| | |
|---|---|
| **نقش** | عضو |
| **هدف** | خطای جستجو را از نبود نتیجه تشخیص دهم |
| **وقتی** | سرویس کند یا قطع است |
| **آنگاه** | تلاش مجدد و تغییر فیلتر را می‌زنم |
| **بررسی‌ها** | وضعیت خالی، خطا و محدودیت درخواست جدا باشند؛ متن ورودی و فیلتر حفظ شوند |
| **برچسب‌ها** | `ui`, `api` |

## What was built

**Pure status rules** — `apps/web/src/lib/search-status.ts`:

- `classifySearchResponse(status)` — `429` → `rate_limited`, `2xx` → `ok`, anything else → `error`.
- `classifySearchError(err)` — an `AbortError` is ignored (`aborted`); any other rejection is `error`.
- `isFailureState(status)` / `isEmptyState(status, count)` — only a successful zero-result answer is «no results»; `error` and `rate_limited` are distinct failure states.
- `buildRetryParams(query, scope)` — a retry re-issues the exact same query and scope; a failure never clears the input text or the active filter.

**Search card** — `apps/web/src/components/discover/search-card.tsx`:

- The remote search now tracks a `SearchStatus` (`idle` / `loading` / `ready` / `error` / `rate_limited`) and classifies every response and rejection.
- Three separate UI states:
  - **empty** (`status === "ready"` and zero matches) → «نتیجه‌ای پیدا نشد»;
  - **error** → «جست‌وجو انجام نشد؛ دوباره تلاش کن» with a «تلاش دوباره» button (`role="alert"`);
  - **rate limited** (429) → «درخواست‌ها زیاد شد؛ کمی صبر کن و دوباره تلاش کن» with a retry button (`role="alert"`).
- Retry bumps a nonce that re-runs the same debounced request with the same `query` and `scope`; the input text and the active scope chip are preserved.
- The did-you-mean suggestion is suppressed while a failure state is showing.

**Copy** — `apps/web/src/lib/discover-copy.ts`: added `search_error` and `search_rate_limited` (labels, no terminal period, no dashes).

**API** — `apps/web/src/app/api/search/route.ts`: an unexpected failure now returns a JSON 500 (`{ code: "INTERNAL", message_fa: … }`, `Cache-Control: no-store`) and logs the error, instead of throwing an HTML error page — so the client can reliably classify it as `error`. The existing 429 path (`Errors.rateLimited()`) already returns JSON with status 429.

## Verification

- `npx vitest run apps/web/src/lib/search-status.test.ts apps/web/src/lib/discover-copy.test.ts` → **17 tests passed** (8 status + 9 copy).
- `npx vitest run` (full) → **133 files / 1402 tests passed** (34 pre-existing skips).
- `npx tsc -p apps/web --noEmit` → clean.
- `npx eslint` on all changed files → 0 errors, 0 warnings.
- `node scripts/audit-ui-text.mjs` → **466** (baseline unchanged).

## Notes

- The three states are mutually exclusive by construction: `isEmptyState` requires `status === "ready"`, and the error/rate-limited blocks render only for their own status.
- Retry is idempotent and read-only (a GET to `/api/search`); it never mutates state.
- Changing the scope chip or the query text clears the failure state and starts a fresh request.

## Independent review — Pending
