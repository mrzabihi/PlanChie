# SR02 — نتیجه فارسی مرتبط ببینم

| | |
|---|---|
| **نقش** | کاربری که با املای متفاوت فارسی جست‌وجو می‌کند |
| **هدف** | نتیجهٔ مرتبط فارسی ببینم |
| **وقتی** | نمونهٔ مصوب کتاب‌خوانی وجود دارد |
| **آنگاه** | کتابخوانی، كتاب خوانی، کتاب‌خوانی و کتابخانی را وارد می‌کنم |
| **بررسی‌ها** | سه شکل صحیح به نتیجهٔ هدف مشترک برسند و غلط نزدیک پیشنهاد مجاز بدهد؛ تطابق دقیق بالاتر بماند |
| **برچسب‌ها** | `search`, `api` |

## What was built

**One Persian search pipeline in core** (`packages/core/src/search/`):

- `normalize-search.ts` — `normalizeForSearch` (NFC, Arabic→Persian glyphs, diacritics/tatweel, Persian/Arabic digits → ASCII, ZWNJ removed, lowercase, whitespace collapse) and `normalizeQuery` (also strips a leading `@`/`#`). Added `normalizeForTokens` — the token view where a half-space is a word boundary, keeping `آ`/`ة`/`ؤ` intact so the web search card's existing semantics are preserved.
- `match.ts` — kept the original trigram API (`trigrams`, `trigramSimilarity`, `MIN_MATCH_SCORE = 0.4`, `bestMatchScore`, `matchesQuery`) and added the unified token pipeline: `searchTokens`, `levenshtein`, `wordFuzzyMatch` (4+ chars, ≤ 1 edit), `expandSynonyms` (سینما ↔ فیلم/پردیس), `matchesSearch`, `searchScore` (100 exact > 80 prefix > 60 substring > 40 token-fuzzy > 20 trigram > 0), `scoreFields` (the plan-level predicate), and `suggestQuery` (word-aware «did you mean»).
- `packages/core/src/discovery/readmodel.ts` — `planSearchScore(plan, query)` exposes the score; `matchesQueryFilter` now uses it; `filterAndRank` sorts by score first when a query is present, so an exact match always ranks above a fuzzy one.
- `packages/core/package.json` — new `./search` subpath export so the client search card imports the same pipeline without pulling the core barrel into the browser bundle.

**API** — `apps/web/src/app/api/search/route.ts`: public, rate-limited (`search:ip:<ip>`, 60/min), `Cache-Control: no-store`, returns `{ query, count, suggestion, items, notice_fa }`. Added to `PUBLIC_ROUTES` in `scripts/audit-security.mjs`.

**UI** — `apps/web/src/components/discover/search-card.tsx` now imports `matchesSearch`/`suggestQuery` from `@planchie/core/search`; when nothing matches and a real token is one edit away it shows «شاید منظورت این بود؟» with the corrected token as a button (new copy key `search_did_you_mean` in `discover-copy.ts`, styled in `app.css`). `apps/web/src/lib/persian-text.ts` is now a thin adapter over the core pipeline (no second normalizer).

## Verification

- `npx vitest run packages/core/src/search packages/core/src/discovery` → **8 files / 87 tests passed** (incl. new `sr02.test.ts` 16 tests).
- `npx vitest run apps/web/src/lib/persian-text.test.ts apps/web/src/lib/discover-copy.test.ts` → **27 + 9 passed**.
- `npx vitest run` (full) → **127 files / 1336 tests passed** (34 pre-existing skips).
- `npx tsc -b` and `npx tsc -p apps/web --noEmit` → clean.
- `npx eslint` on all changed files → clean.
- `node scripts/audit-ui-text.mjs` → **466** (baseline unchanged; the new copy key passes the writing rules).
- `node scripts/audit-security.mjs` → passed (only the 4 pre-existing geo routes flagged).

### SR02 acceptance evidence

Against the real demo book-club plan (`دورهمی کتاب: خواندن «ملت عشق» با هم`):

| Query | `collectDiscoveryPlans({ q })` finds the book club | `scoreFields` |
|---|---|---|
| `کتابخوانی` | yes | 60 (substring in summary) |
| `كتاب خواني` | yes | 40 (token match) |
| `کتاب‌خوانی` | yes | 60 |
| `کتاب خوانی` | yes | 40 |
| `کتابخانی` (typo) | yes | 20 (trigram fallback) |

- `suggestQuery("کتابخانی", texts)` → `کتابخوانی`; `suggestQuery("کتابخوانی", texts)` → `null`; `suggestQuery("کوهنوردی", texts)` → `null`; `suggestQuery("کتابخانی در پارک", texts)` → `کتابخوانی در پارک`.
- `searchScore` ordering pinned: exact 100 > prefix 80 > substring 60 > token-fuzzy 40 > trigram 20 > 0.

## Notes

- The suggestion only ever rewrites the user's own tokens to a token that already exists in the result vocabulary — it never invents a plan or a word.
- `normalizeForSearch` removes the ZWNJ (trigram index semantics); `normalizeForTokens` treats it as a space (web token semantics). Both live in one module so index-time and query-time share the glyph/diacritic/digit rules.
- No new UI-text violations; the test derives the demo summary at runtime instead of hardcoding Persian copy.

## Independent review — Pending
