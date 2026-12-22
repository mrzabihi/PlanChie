# SR09 — نتایج بیشتر را پیوسته مرور کنم

| | |
|---|---|
| **نقش** | عضو |
| **هدف** | نتایج بیشتر را پیوسته مرور کنم |
| **وقتی** | چند نتیجه با امتیاز برابر دارم |
| **آنگاه** | صفحه بعد و سپس تب دیگر را باز می‌کنم |
| **بررسی‌ها** | کلید فرعی پایدار، عدم تکرار در داده ثابت و عدم استفاده cursor برای درخواست یا حساب دیگر اثبات شود |
| **برچسب‌ها** | `search`, `db` |

## What was built

**Stable tie-breaker** — `packages/core/src/search/typed-search.ts`:

- `planResults`, `channelResults` and `topicResults` now sort by `score desc`, then by `id` (`localeCompare`) — equal-score results have a deterministic, stable order across requests, so pagination never repeats or skips an item.

**Account-bound cursor** — `packages/core/src/search/typed-search.ts`:

- `encodeSearchCursor(type, query, offset, viewerKey)` and `decodeSearchCursor(cursor, type, query, viewerKey)` now bind the HMAC-signed cursor to the viewer (the signed-in `userId`, or the empty key for guests).
- A cursor issued to one account is rejected when replayed by another account or by a guest (falls back to page 1); it is still rejected for another type or another query.
- `searchTyped` accepts `viewerKey` and threads it through `paginate` and cursor decoding.

**API** — `apps/web/src/app/api/search/route.ts`:

- Resolves the current user via `getCurrentUser()` and passes `viewerKey: user?.userId ?? null` into `searchTyped`, so the cursor is bound to the session that requested it.

**Continuous pagination UI** — `apps/web/src/lib/search-pagination.ts` + `apps/web/src/components/discover/search-card.tsx`:

- `canLoadMore(group)` — true only when the group has a `nextCursor`.
- `appendPage(existing, page)` — appends the next page, de-duplicating by `(type, id)` so a replayed or overlapping page can never repeat a row; the cursor always comes from the newest page.
- `nextPageParams(query, scope, cursor)` — builds the next-page request.
- The search card renders a «نتایج بیشتر» button for the active type tab when a next cursor exists; it fetches the next page, appends it to that group, disables while loading («در حال بارگذاری…»), and shows the error copy with a retry on failure.
- Copy keys `search_load_more` and `search_loading_more` added to `discover-copy.ts`.

## Verification

- `npx vitest run packages/core/src/search/sr09.test.ts apps/web/src/lib/search-pagination.test.ts` → **13 tests passed** (8 core + 5 pagination):
  - equal-score plans and channels order by id deterministically across calls;
  - walking every page of equal-score channels (7 items, page size 2 → 4 pages) and plans (5 items → 3 pages) yields each item exactly once;
  - a cursor from one type cannot continue another type; a cursor from one query cannot continue another query;
  - a cursor issued to one account cannot be replayed by another account or a guest, while the same account continues normally;
  - `encodeSearchCursor`/`decodeSearchCursor` round-trip only for the same viewer;
  - `appendPage` de-duplicates by `(type, id)` and keeps the newest cursor; `canLoadMore` and `nextPageParams` behave as specified.
- `npx vitest run` (full) → **135 files / 1415 tests passed** (34 pre-existing skips).
- `npx tsc -b` and `npx tsc -p apps/web --noEmit` → clean.
- `npx eslint` on all changed files → 0 errors, 0 warnings.
- `node scripts/audit-ui-text.mjs` → **466** (baseline unchanged).

## Notes

- The cursor is HMAC-signed and bound to `(type, normalized query, offset, viewer)`; tampering or replaying it against another request/account falls back to the first page rather than leaking another page.
- The tie-breaker is a pure sort key on `id`; it does not change the score or the ranking of unequal scores.
- Pagination is read-only (GET) and idempotent; the de-duplication makes a repeated page harmless.

## Independent review — Pending
