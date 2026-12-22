# ST01 — یک تنظیم را با عبارت فارسی پیدا کنم

| | |
|---|---|
| **نقش** | عضو |
| **هدف** | یک تنظیم را با عبارت فارسی پیدا کنم |
| **وقتی** | «نشست»، «ورود» یا «اعلان» را جستجو می‌کنم |
| **آنگاه** | نتیجه مستقیماً بخش مجاز را باز کند؛ Back مرا به جستجو بازگرداند |
| **بررسی‌ها** | `mobile`, `desktop` |

## What was built

- **`apps/web/src/lib/settings-search.ts`** — a pure, Persian-aware search index
  over the settings sections (`account`, `appearance`, `interests`,
  `notifications`, `visibility`, `security`, `data`, `soon`). Each entry has a
  label plus keywords; `searchSettings(query)` normalizes Arabic yeh/kaf and
  half-space, ranks an exact label match first, and returns `[]` for no match.
- **`apps/web/src/app/(product)/settings/settings-client.tsx`** — a search
  input (`type="search"`, `aria-label` via a visually-hidden label) that shows
  a `role="listbox"` of matching sections; choosing a result calls
  `openFromSearch(id)` which opens that section directly and hides the list.
  A «بازگشت به جست‌وجو» button (`backToSearch`) returns to the results and
  refocuses the input. `Enter` opens the first result; `Escape` clears.
- **`apps/web/src/app/(product)/app.css`** — styles for the search box, the
  results list and the back button.

## Tests

- `apps/web/src/lib/settings-search.test.ts` — **11 tests**: empty query returns
  every section in order; «نشست» and «ورود» find `security`; «اعلان» finds
  `notifications`; Arabic yeh / missing half-space still match; no-match returns
  `[]`; exact label ranks first; «حریم خصوصی» / «عمومی» find `visibility`;
  «راه ورود» / «تغییر شماره» find `security`; «تاریخچه» / «شخصی‌سازی» find
  `interests`.

## Verification

- `npx vitest run apps/web/src/lib/settings-search.test.ts` → **11 tests passed**.
- `npx tsc -b` → clean.
- Browser proof (mobile + desktop) and independent review remain pending.
