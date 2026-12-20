# PS01 — گذرنامه‌ام را مثل یک دفترچه باز کنم

> **نقش:** عضو · **هدف:** گذرنامه‌ام را مثل یک دفترچه باز کنم
> **وقتی:** در زندگی من هستم
> **آنگاه:** یک دفترچه باز شود؛ در دسکتاپ دو صفحه و در موبایل یک صفحه خوانا با دسترسی به صفحه بعد و بازگشت فوکوس داشته باشم
> **بررسی‌ها:** `mobile`, `desktop`

## What was built

- **Open-on-arrival from «زندگی من»** — the passport cover card on `/profile`
  now links to `/passport?open=1`; `PassportPage` reads the query through
  `isPassportOpenParam` (`apps/web/src/lib/passport/open-param.ts`) and passes
  `open` to `<PassportElement>`. After the profile is bound, the wrapper calls
  the web component's `toggleBook(true, true)` so the booklet opens immediately
  and focus moves into it.
- **Desktop two-page spread** — the `<planchie-passport>` component already
  renders two `.leaf` pages side by side (identity leaf + stamps leaf) with a
  spine; the open state keeps that spread.
- **Mobile single readable page** — added a `@container(max-width:675px)` rule
  that collapses the open book to one leaf at a time (`.leaf.is-active`), hides
  the spine, and shows a `.mobile-pager` (prev / «۱ از ۲» / next) with 44px
  targets. The pager buttons move focus to the newly shown leaf's header
  (`tabindex="-1"`), so keyboard/screen-reader users land on the new page.
- **Focus return** — closing the booklet (`Escape` or «بستن گذرنامه») returns
  focus to the «مشاهده گذرنامه من» action button (existing `toggleBook`
  behaviour); opening resets to the first leaf.
- **Tests** — `apps/web/src/lib/passport/open-param.test.ts` (2 tests) covers
  the query parsing (`1`, `true`, arrays, empty/invalid).

## Verification

- `npx tsc -b` — clean.
- `npx vitest run` — 117 files passed / 1 skipped; **1257 passed / 19 skipped** (+2).
- `npx eslint` on all changed files — 0 errors, 0 warnings.
- `node scripts/audit-ui-text.mjs` — **466** (baseline 467; no new findings).
- `node scripts/audit-security.mjs` — passed (4 pre-existing public geo routes).
- `node docs/execution/gate.mjs` — `{ total: 45, claimedVerified: 0, pending: 45, issues: [] }`.
- Production builds: `apps/web` and `apps/admin` both green (`NEXT_DIST_DIR=.next-build`).
- Dev server on :3000 serves the patched `/planchie-v2/passport.js` (18893 bytes,
  contains `mobile-pager` + `setLeaf`); `node --check` passes.

## Notes

- The booklet is the existing `<planchie-passport>` web component; PS01 adds the
  open-on-arrival path, the mobile single-page mode, and the mobile pager. The
  vintage `PassportBook` below it is unchanged.
- Browser proof at 375px and 1280px (open from `/profile`, next page, focus
  return) is still pending — the dev server is running on :3000 for that check.

## Independent review

Pending — `review: "pending"`, `reviewer: ""`. Browser proof of the mobile
single-page mode + focus return is still required; automated tests do not
replace it.
