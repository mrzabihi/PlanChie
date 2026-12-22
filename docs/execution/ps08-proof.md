# PS08 — حتی در خرابی جلوه گرافیکی به سوابق دسترسی داشته باشم

> **نقش:** عضو · **هدف:** حتی در خرابی جلوه گرافیکی به سوابق دسترسی داشته باشم
> **وقتی:** حرکت خاموش یا کد دفترچه مسدود است
> **آنگاه:** نمای فهرستی با همان مجوز، فیلتر و اقدام‌ها کار کند و خطای رندر صفحه را از کار نیندازد
> **بررسی‌ها:** `ui`, `accessibility`

## What was built

- **Pure helpers** — `apps/web/src/lib/passport/records.ts` (new):
  - `buildPassportRecords(data)` — flattens the booklet pages into one stable
    list, newest first with a serial tiebreak.
  - `resolvePassportView({ motion, preference })` — reduced motion defaults to
    the list view; an explicit choice always wins.
- **List view** — `apps/web/src/components/passport/passport-records.tsx`
  (new, client): a plain, keyboard-first list of the same records. No
  animation, no SVG template, no page-turn machinery. Same data and same
  actions (open the related plan, share the experience), plus a text filter
  and a year filter. Each row is a real `<button>` with `aria-expanded` /
  `aria-controls`; the detail panel is a `<dl>`.
- **Error boundary** — `apps/web/src/components/passport/passport-book-boundary.tsx`
  (new): a class error boundary around the animated booklet. If the booklet
  throws during render, the boundary catches it and renders the plain list
  view instead — the page never crashes and the records stay reachable.
- **View switch** — `apps/web/src/components/passport/passport-book-switch.tsx`
  (new): chooses between the booklet and the list view (reduced motion → list
  by default; an explicit toggle always wins; booklet errors fall back to the
  list). Wired into `apps/web/src/app/(product)/passport/page.tsx` in place of
  the bare `<PassportBook>`.
- **Route error boundary** — `apps/web/src/app/(product)/passport/error.tsx`
  (new): the outer safety net if the passport page itself throws — a
  recoverable message with a real retry (`reset()`) and a link home.
- **Styles** — appended to `apps/web/src/app/(product)/passport/passport-book.css`
  (view toggle, records list, filters, detail panel, empty state).
- **Tests** — `apps/web/src/lib/passport/records.test.ts` (5 tests): flatten
  newest-first; serial tiebreak; empty book; reduced motion defaults to list;
  explicit choice wins.

## Verification

- `npx tsc -b` and `npx tsc -p apps/web --noEmit` — clean.
- `npx vitest run apps/web/src/lib/passport/records.test.ts` — 5 passed.
- `npx eslint` on the changed files — 0 errors, 0 warnings.
- `node scripts/audit-ui-text.mjs` — **466** (unchanged; new files add zero).
- Full suite, gate, and production builds recorded in the progress row.

## Notes

- The list view uses the same `PassportBookData` the booklet uses — same
  authorization (the page is owner-only), same records, same actions.
- The booklet's own reduced-motion branch (ST06) is unchanged; the switch adds
  an explicit list view and a render-error fallback on top of it.
- Keyboard: every row is a focusable button; the toggle is a `role="group"`
  with `aria-pressed` buttons; focus-visible outlines are defined in CSS.

## Independent review

Pending — `review: "pending"`, `reviewer: ""`. An independent accessibility
review (keyboard-only walkthrough, screen-reader labels, focus order) is still
required; automated tests do not replace it.
