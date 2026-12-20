# PR06 — «محل و علاقه‌هایم پیشنهادها را بهتر کنند»: proof

Story: «محل و علاقه‌هایم پیشنهادها را بهتر کنند» — given GPS is denied, when I
save province + city and a few interests in one card, then an invalid city for
the province is rejected, editing and deleting are possible, and the
recommender receives the change without needing coordinates.

## What was built

- **Offline Iran province → city catalog (no coordinates, no network)** —
  `packages/core/src/geo/iran-regions.ts`
  - All 31 provinces with their cities; `normalizeRegionName` folds Arabic
    yeh/kaf, teh marbuta, ZWNJ (→ space), tatweel and extra spaces so
    «بستان آباد» and «بستان‌آباد» match.
  - `findProvince`, `isValidProvince`, `citiesOfProvince`, `isCityInProvince`,
    `canonicalCityInProvince`.
  - Exported from the geo barrel and as the pure subpath
    `@planchie/core/geo/regions` (client-safe, no node imports).
- **Validation in the profile use-case** — `packages/core/src/profile/usecase.ts`
  - A supplied province must be one of the 31; a supplied city must belong to
    the supplied province. Rejected values are reported in `rejected`
    (`"provinceFa"` / `"cityFa"`) and are NOT written.
  - A lone city without a province is still accepted (partial updates keep
    working); valid pairs are stored in canonical Persian form.
- **Recommender receives the change** —
  - `packages/core/src/discovery/types.ts`: `DiscoveryFilters.city` (soft
    preference, documented as never a hard filter).
  - `packages/core/src/discovery/readmodel.ts`: `filterAndRank` now orders
    live → liked world (`interests`) → saved city → soonest → nearest. Hard
    filters still run first and nothing is ever removed by a soft preference.
  - `packages/core/src/discovery/query.ts`: `?city=` parsed as a soft lens.
  - `apps/web/src/app/(product)/discover/page.tsx`: reads the signed-in
    owner's saved `cityFa` (and existing consented interests) and passes both
    into `collectDiscoveryPlans`; a profile read failure never breaks discovery.
- **UI — one card for city + interests, edit and delete** —
  - `apps/web/src/app/(product)/profile/identity-form.tsx`: province `<select>`
    + dependent city `<select>` (cities follow the chosen province), inline
    Persian errors wired through `fieldError("provinceFa"/"cityFa")`.
  - `apps/web/src/app/(product)/profile/location-card.tsx` +
    `location-actions.ts`: «شهر و علاقه‌ها» card on `/profile` that saves
    province + city in one place through the same use-case (server action,
    auth-checked, revalidates `/profile` and `/discover`).
  - `apps/web/src/app/(product)/profile/interests.tsx`: «پاک کردن همه» clears
    and persists an empty interest list (delete is possible, not just edit).
  - `apps/web/src/app/(product)/profile/page.tsx`: section retitled
    «شهر و علاقه‌ها» with the location card above the interest picker.

## Verification

- `npx tsc -b` — clean.
- `npx vitest run` — 111 files passed / 1 skipped; **1194 passed / 19 skipped**
  (+13 new PR06 tests: 6 catalog, 3 profile validation, 3 recommender soft
  preference, 1 personalization edit/delete).
- `npx eslint` on the changed files — 0 errors.
- `node scripts/audit-ui-text.mjs` — 484 violations, unchanged from baseline.
- `node docs/execution/gate.mjs` — `{ total: 45, claimedVerified: 0, pending: 45, issues: [] }`.
- Production builds (`NEXT_DIST_DIR=.next-build npx next build`) — web + admin
  green.

## Independent review

Pending — `review: "pending"`, `reviewer: ""`. Automated tests do not replace
the independent review required for profile surfaces; browser proof at mobile +
desktop (GPS denied, pick province → city, invalid pair rejected, save, edit,
clear interests, discover order changes) is still to be captured.
