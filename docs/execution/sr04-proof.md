# SR04 — نوع نتیجه را تفکیک کنم

| | |
|---|---|
| **نقش** | کاربری که دنبال پلن، کانال یا موضوع است |
| **هدف** | نوع نتیجه را تفکیک کنم |
| **وقتی** | یک نام مشترک بین پلن، کانال و موضوع وجود دارد |
| **آنگاه** | تب‌ها، `@` و `#` را امتحان می‌کنم |
| **بررسی‌ها** | «همه» حداکثر سه مورد از هر نوع نشان دهد؛ شمارش هر نوع مستقل باشد؛ مقصد هر نوع درست باشد |
| **برچسب‌ها** | `ui`, `api` |

## What was built

**Typed search core** — `packages/core/src/search/typed-search.ts` (exported from the core barrel only, because it uses `node:crypto`):

- `searchTyped({ query, scope, cursor, limit, now })` returns three independent groups — `plan`, `channel`, `topic` — each with its own `count`, `items` and `nextCursor`.
- `parseSearchQuery` — `@term` selects channels, `#term` selects topics, anything else is the «همه» scope; `parseSearchScope` whitelists the explicit `scope` param.
- «همه» caps each type at `ALL_SCOPE_PER_TYPE = 3` while keeping the full count; a specific scope returns that type's page (`TYPE_SCOPE_PAGE_SIZE = 10`) and still reports the other types' counts with no items.
- `encodeSearchCursor` / `decodeSearchCursor` — HMAC-signed, bound to `(type, normalized query, offset)`; a cursor from another type or query is rejected and falls back to the first page.
- Channels are filtered to `visibility === "public"` — private/secret channels never appear in results, counts or suggestions.
- Destinations: plan → `/plans/<id>`, channel → `/groups/<handle>`, topic → `/discover?world=<world>`.
- `suggestQuery` runs only when the total is zero, over the combined vocabulary.

**API** — `apps/web/src/app/api/search/route.ts` now returns `{ query, scope, count, suggestion, groups, items, notice_fa }`; accepts `scope`, `cursor`, `limit`; still public, rate-limited (`search:ip:<ip>`, 60/min) and `Cache-Control: no-store`.

**UI** — `apps/web/src/components/discover/search-card.tsx`:

- Tabs: «همه», «تجربه‌ها» (plan), «کانال‌ها» (channel), «موضوع‌ها» (topic); `@`/`#` in the query override the active tab.
- «همه» renders grouped results with a per-type header `label (count)` and a «نمایش همه» button that switches to that type's tab when the count exceeds the three shown.
- Each item shows its type-appropriate subtitle (channel `@handle`) and opens its own destination.
- New copy keys: `scope_channels`, `scope_topics`, `search_show_all`, `search_no_results`; grouped-list styles in `app.css`.

## Verification

- `npx vitest run packages/core/src/search/typed-search.test.ts` → **11 tests passed** (parsing, three separate groups, per-type cap + full count, specific scope, `@`/`#` override, private/secret exclusion, empty query, cursor continuation, cursor type/query binding, tampered cursor fallback).
- `npx vitest run packages/core/src/search apps/web/src/lib/discover-copy.test.ts apps/web/src/lib/search-request.test.ts` → **6 files / 62 tests passed**.
- `npx vitest run` (full) → **129 files / 1358 tests passed** (34 pre-existing skips).
- `npx tsc -b` and `npx tsc -p apps/web --noEmit` → clean.
- `npx eslint` on all changed files → clean.
- `node scripts/audit-ui-text.mjs` → **466** (baseline unchanged).

## Notes

- The typed search lives in core behind the barrel (not the `@planchie/core/search` client subpath) because cursor signing needs `node:crypto`.
- Private and secret channels are excluded at the source, so they cannot leak through counts or suggestions either.

## Independent review — Pending
