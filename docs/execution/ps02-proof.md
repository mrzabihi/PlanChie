# PS02 — هویت دوزبانه‌ام را ببینم

> **نقش:** عضو · **هدف:** هویت دوزبانه‌ام را ببینم
> **وقتی:** نام انگلیسی ثبت نشده
> **آنگاه:** آواتار ۳ به ۴، تاریخ معتبر، شهر مجاز و نام واقعی نمایش داده شود؛ جای داده مفقود امکان تکمیل و هیچ شماره ملی یا بانکی نباشد
> **بررسی‌ها:** `ui`, `security`

## What was built

- **Validated identity display** — `apps/web/src/lib/passport/identity-display.ts`
  decides what the passport identity leaf may show:
  - `isValidBirthDate` accepts only a real `YYYY-MM-DD` calendar date that is
    not in the future (rejects `2023-02-31`, future dates, Jalali strings).
  - `allowedCity` returns the canonical city only when it belongs to the chosen
    province (via `@planchie/core/geo/regions`); an unknown province or a city
    outside it is rejected. With no province set, a trimmed city is kept.
  - `missingIdentityFields` reports missing/invalid identity fields
    (`firstNameFa`, `lastNameFa`, `firstNameEn`, `lastNameEn`, `birthDate`,
    `cityFa`) so the leaf can offer completion links.
- **`buildPassportProfile`** now passes only a valid birth date and an allowed
  city to the component, and adds `missing: string[]` to the profile contract
  (`apps/web/src/lib/passport/types.ts`). National id, phone, email and bank
  data are never part of the contract.
- **Completion affordance in the booklet** — `passport.js` renders a
  `.missing` block inside the identity leaf with a «برای تکمیل هویت:» lead and
  a link per missing field to `/profile?field=<field>` (the existing deep link
  that opens the identity edit sheet). The block is hidden when nothing is
  missing.
- **Avatar 3:4** — the identity leaf's `.portrait` already uses
  `aspect-ratio: 3/4` on desktop (the mobile rule caps its width); the avatar
  path is the existing internal-only `avatarUrl` (no external hosts).
- **Tests** — `apps/web/src/lib/passport/identity-display.test.ts` (7 tests)
  covers valid/invalid/future birth dates, allowed/rejected cities, the
  no-province case, missing-field reporting, the complete identity, and the
  completion href.

## Verification

- `npx tsc -b` — clean.
- `npx vitest run` — 118 files passed / 1 skipped; **1264 passed / 19 skipped** (+7).
- `npx eslint` on all changed files — 0 errors, 0 warnings.
- `node scripts/audit-ui-text.mjs` — **466** (unchanged; no new findings).
- `node scripts/audit-security.mjs` — passed.
- `node docs/execution/gate.mjs` — `{ total: 45, claimedVerified: 0, pending: 45, issues: [] }`.
- Production builds: `apps/web` and `apps/admin` both green (`NEXT_DIST_DIR=.next-build`).
- `node --check apps/web/public/planchie-v2/passport.js` — passes.

## Notes

- The completion links reuse the existing `/profile?field=…` deep link that
  opens the identity edit sheet; no new route was added.
- Browser proof at 375px and 1280px (missing-field links visible, birth date
  and city validation) is still pending — the dev server is running on :3000.

## Independent review

Pending — `review: "pending"`, `reviewer: ""`. Browser proof of the completion
links and the validated display is still required; automated tests do not
replace it.
