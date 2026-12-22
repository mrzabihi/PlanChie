# SR03 — نتیجه کهنه نبینم

| | |
|---|---|
| **نقش** | کاربری که سریع تایپ می‌کند و جست‌وجو را عوض می‌کند |
| **هدف** | نتیجهٔ کهنه نبینم |
| **وقتی** | پاسخ اول کند است |
| **آنگاه** | عبارت دوم، paste، composition، Enter و پاک‌کردن را امتحان می‌کنم |
| **بررسی‌ها** | فقط آخرین جستجو نمایش یابد، وسط ترکیب درخواست نرود و Enter باعث درخواست دوگانه نشود |
| **برچسب‌ها** | `ui`, `search` |

## What was built

**Pure request gate** — `apps/web/src/lib/search-request.ts`:

- `SearchRequestGate` — monotonic sequence numbers (`begin()` returns `{ id, signal }`), `isLatest(id)` accepts only the newest response, `begin()` aborts the previous `AbortController`, `abort()` cancels the in-flight request, and `shouldSubmit(query)` / `resetSubmit()` dedupe Enter on the same query (trimmed).
- `isComposing(nativeEvent, flag)` — true while an IME composition is active.
- `shouldFetchQuery(query)` — empty/whitespace queries clear results instead of fetching.
- `SEARCH_DEBOUNCE_MS = 250`.

**Search card wiring** — `apps/web/src/components/discover/search-card.tsx`:

- One `SearchRequestGate` per mounted card (ref).
- Debounced `useEffect` on `query`: aborts on empty query, skips while composing, waits `SEARCH_DEBOUNCE_MS`, then `fetch("/api/search?q=…", { signal })`; the response is applied only when `gate.isLatest(ticket.id)`.
- `onCompositionStart` / `onCompositionEnd` track the IME flag; `onKeyDown` ignores keys during composition; `onChange` clears stale remote results.
- `submit()` returns early when `gate.shouldSubmit(query)` is false (no double request on Enter).
- Clear button aborts the in-flight request, resets the submit guard and clears remote results.
- Unmount aborts any in-flight request.
- Remote results replace local suggestions only when they arrived for the current query; otherwise the instant local suggestions stay visible.

## Verification

- `npx vitest run apps/web/src/lib/search-request.test.ts` → **11 tests passed** (ordering, abort, monotonic ids, Enter dedupe, trim, reset, composition, empty query, debounce).
- `npx tsc -p apps/web --noEmit` → clean.
- `npx eslint` on the three changed files → clean.
- `node scripts/audit-ui-text.mjs` → **466** (baseline unchanged).

## Notes

- The gate is framework-free so the stale-response rules are unit-tested directly rather than inferred from a component.
- The remote fetch is best-effort: an aborted or offline request leaves the local suggestions working.

## Independent review — Pending
