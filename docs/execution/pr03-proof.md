# PR03 — «مشخصات فارسی و انگلیسی را بدون تغییر ناخواسته ثبت کنم»: proof

Story: «مشخصات فارسی و انگلیسی را بدون تغییر ناخواسته ثبت کنم» — given a
multi-part name and a Jalali birth date, when the member opens the profile in
two timezones, the date must not shift by a day; the English name must not be
guessed; and an invalid Esfand must not be accepted.

## What was built

- **Strict Jalali validation** — `packages/core/src/jalali/jalali.ts`
  - `isValidJalaliDate(jy, jm, jd)` rejects non-integers, out-of-range
    months/days, and 30 Esfand in a non-leap year.
  - `jalaliToIsoStrict(jy, jm, jd)` returns `null` for an invalid Jalali date
    instead of silently rolling over; integer-only (no `Date`), so no timezone
    can shift the day.
- **Timezone-safe instant → Jalali** — `packages/core/src/jalali/jalali.ts`
  - `toJalaliTehran(ms)` converts an epoch instant to a Jalali date in
    `Asia/Tehran` civil time via `Intl.DateTimeFormat`, so the day never
    depends on the server's timezone.
  - `apps/web/src/lib/passport/build-profile.ts` (`jalaliNumeric`) and
    `apps/web/src/lib/passport/render-stamp.ts` (`formatStampDate`) now use
    `toJalaliTehran` instead of host-local `getFullYear/getMonth/getDate` or
    UTC getters.
- **Date field never commits an invalid date** —
  `apps/web/src/app/(product)/profile/jalali-date-field.tsx`
  - `commit()` uses `jalaliToIsoStrict`; a `null` result leaves the previous
    valid value in place. Day options are still clamped to the real month
    length.
- **No English-name guessing** — the identity form keeps `firstNameEn` /
  `lastNameEn` as explicit inputs; `normalizeProfilePatch` stores only what was
  typed (no transliteration exists anywhere in the codebase).
- **Tests**
  - `packages/core/src/jalali/jalali.test.ts` — 3 new cases: 30 Esfand
    rejected in 1402 / accepted in 1403 (`2025-03-20`); out-of-range months,
    days and non-integers rejected; timezone-independent round-trip
    (`1400-01-01 → 2021-03-21`, `1368-05-29 → 1989-08-20`).
  - `packages/core/src/profile/profile.test.ts` — 2 new cases: multi-part
    Persian name stored intact with English fields left `null`; date-only birth
    date stored and read back as the exact ISO day.

## Verification

- `npx tsc -b` — clean.
- `npx vitest run` — 108 files passed / 1 skipped; **1166 passed / 17 skipped**
  (+5 new PR03 tests).
- `npx eslint` on the changed files — 0 problems.
- `node scripts/audit-ui-text.mjs` — 484 violations, unchanged from baseline.
- `node docs/execution/gate.mjs` — `{ total: 45, claimedVerified: 0, pending: 45, issues: [] }`.
- Production builds (`NEXT_DIST_DIR=.next-build npx next build`) — web + admin
  green.

## Independent review

Pending — `review: "pending"`, `reviewer: ""`. Automated tests do not replace
the independent review required for profile/privacy surfaces; browser proof at
mobile + desktop is still to be captured.
