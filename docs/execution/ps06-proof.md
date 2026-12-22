# PS06 — بین مهرهایم تجربهای پیدا کنم

> **نقش:** عضو · **هدف:** بین مهرهایم تجربهای پیدا کنم
> **وقتی:** چند صفحه مهر و دو رویداد تکرارشونده دارم
> **آنگاه:** ترتیب پایدار و بدون تکرار باشد؛ آمار کل از صفحه فعلی محاسبه نشود و refresh بیربط صفحه را نپراند
> **بررسیها:** `ui`, `api`

## What was built

- **Experience index usecase** — `packages/core/src/passport/experiences.usecase.ts` (new):
  - `listPassportExperiences(userId, { role, year, world, page, pageSize })`:
    - **Dedupe**: one row per `planId`. A recurring event (same plan, several
      occurrences) appears ONCE, at its latest occurrence, flagged `recurring`.
    - **Stable order**: newest first by `occurredAt`, then `planId` ascending
      as a deterministic tiebreaker — the same filters always produce the same
      order, page after page.
    - **Global total**: `total` is computed over the WHOLE filtered set before
      slicing, never the current page's length; `pageCount` follows.
    - **Filters**: role (`all | hosted | attended`), Jalali year, world/topic.
      Facets (`years`, `worlds`) are computed over the UNFILTERED set so the
      filter controls stay stable while narrowing down.
    - **Owner-scoped**: every read is filtered by the session's `userId`.
    - Sources: stamps (attended), hosted plans (host), active memberships
      (attended; cancelled/refunded/rejected/withdrawn/expired excluded).
    - Page and pageSize are clamped to safe bounds (page ≥ 1, 1 ≤ pageSize ≤ 24).
  - Exported from `packages/core/src/passport/index.ts`.
- **API** — `apps/web/src/app/api/passport/experiences/route.ts` (new):
  - `GET /api/passport/experiences?role=&year=&world=&page=&pageSize=`
  - 401 «برای دیدن تجربهها باید وارد شوی» when unauthenticated; owner from
    the session; `Cache-Control: private, no-store`; returns the full page
    shape (`items`, `total`, `page`, `pageSize`, `pageCount`, `filters`, `facets`).
- **UI** — `apps/web/src/components/passport/experience-index.tsx` (new) wired
  into `apps/web/src/app/(product)/passport/page.tsx`:
  - «جستوجو بین تجربههایم» with role / year / world selects and a pager.
  - **Filters live in the URL query string** (`role`, `year`, `world`, `page`),
    so an unrelated refresh keeps the current filter and page instead of
    resetting them; changing a filter resets to page 1.
  - The total shown is the GLOBAL filtered total from the server, never the
    current page's length.
  - Each row shows title, world, Jalali date, city, role badges, stamp badge,
    recurring badge, and a link to the plan.
  - Styles appended to `apps/web/src/app/(product)/passport/passport.css`.
- **Tests** — `packages/core/src/passport/experiences.test.ts` (7 tests):
  recurring event deduped to one row at its latest occurrence; stable order
  (newest first, planId tiebreak, identical on repeat); global total across
  pages with no overlap; role/year/world filters with unfiltered facets;
  active memberships included and cancelled excluded; owner-scoped isolation;
  page/pageSize clamping.

## Verification

- `npx tsc -b` — clean.
- `npx vitest run packages/core/src/passport/experiences.test.ts` — 7 passed.
- `npx eslint` on the changed files — 0 errors, 0 warnings.
- `node scripts/audit-ui-text.mjs` — **466** (unchanged; new files add zero).
- Full suite, gate, and production builds recorded in the progress row.

## Notes

- The index is a pure read — it never mutates stamps, claims, or plans.
- The labeled demo stamp has no real plan behind it, so it is skipped by the
  index (no fabricated row).
- The API route is owner-scoped and returns only the member's own experiences.

## Independent review

Pending — `review: "pending"`, `reviewer: ""`. An independent review of the
filter/pagination contract (global total, stable order, URL-persisted filters,
owner scoping) is still required; automated tests do not replace it.
