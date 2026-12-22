# SR01 — از خانه به جستجو برسم

> **نقش:** بازدیدکننده · **هدف:** از خانه به جستجو برسم
> **وقتی:** فید را اسکرول کرده‌ام
> **آنگاه:** مکان فید برگردد، موبایل نمای تمام‌قد و دسکتاپ کادر قابل گسترش داشته باشد؛ لندینگ فقط عمومی باشد
> **بررسی‌ها:** `mobile`, `desktop`

## What was built

- **Home search entry** — `apps/web/src/app/(product)/home/home-search-entry.tsx`
  (new, client): a solid search box on the app home with the brief §6
  placeholder «پلن، کانال یا #موضوع رو پیدا کن». Submitting navigates to
  `/discover?q=…` (or `/discover` for an empty query) so the URL stays the
  single source of truth. Escape closes the expanded state. Mounted on `/home`
  only — the landing page (`apps/web/src/app/(marketing)/page.tsx`) has no
  search entry and stays public-only.
- **Pure navigation helper** — `apps/web/src/lib/home-search.ts` (new):
  `homeSearchHref(rawQuery)` trims and URL-encodes the query; empty → `/discover`.
- **Scroll restoration** — `apps/web/src/lib/scroll-restore.ts` (new): the
  `useScrollRestore(key, prefix)` hook lifted out of the relations hub
  (`apps/web/src/app/(product)/friends/scroll-restore.ts` now delegates to it
  with its existing `planchie:relations:scroll:` namespace). Saves the window
  scroll offset in `sessionStorage` while scrolling and restores it once on the
  next mount. `parseScrollPosition` is exported and unit-tested.
- **Home scroll mount** — `apps/web/src/app/(product)/home/home-scroll-restore.tsx`
  (new): mounts `useScrollRestore("home")` on `/home`, so after opening search
  and pressing back the feed returns to the same position.
- **Mobile full-screen / desktop expandable** — `apps/web/src/app/(product)/app.css`:
  - `.home-search--open` becomes a fixed full-viewport sheet at ≤640px (the
    keyboard never hides the field or submit button); on desktop the box grows
    on focus with a stronger border/shadow.
  - `.search-card--open` (the discover search card) becomes a fixed full-screen
    surface at ≤640px with the suggestions list in normal flow; on ≥900px it
    expands with an accent border and shadow.
- **Search card open state** — `apps/web/src/components/discover/search-card.tsx`:
  adds `search-card--open` while the input is focused/open.
- **Tests** — `apps/web/src/lib/home-search.test.ts` (4 tests) and
  `apps/web/src/lib/scroll-restore.test.ts` (3 tests).

## Verification

- `npx tsc -b` and `npx tsc -p apps/web --noEmit` — clean.
- `npx vitest run apps/web/src/lib/home-search.test.ts apps/web/src/lib/scroll-restore.test.ts`
  — 7 passed.
- `npx eslint` on the changed files — 0 errors, 0 warnings.
- `node scripts/audit-ui-text.mjs` — **466** (unchanged; new files add zero).
- Landing page grep for search entry — 0 matches (public-only preserved).

## Notes

- The home entry is a plain form (no client-side suggestion fetch yet); the
  suggestion pipeline, debounce, tabs and counts are SR02–SR04.
- Scroll restoration is per-tab (`sessionStorage`) and best-effort: private
  mode or disabled storage never breaks the page.
- The discover search card keeps its existing `?q=` URL sync; SR01 only adds
  the responsive open state.

## Independent review

Pending — `review: "pending"`, `reviewer: ""`. A mobile + desktop visual
walkthrough (scroll → search → back, full-screen sheet at ≤640px, expandable
box at ≥900px) is still required; automated tests do not replace it.
