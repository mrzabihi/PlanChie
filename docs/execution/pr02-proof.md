# PR02 — «بدانم برای تکمیل چه چیزی مانده»: proof

Story: «بدانم برای تکمیل چه چیزی مانده» — given a verified phone number and
empty profile fields, when the member saves city and name and comes back, the
checklist counts only valid saved fields; national ID and sheba never score,
and skipping the optional step is possible.

## What was built

- **Checklist contract (already server-side, now proven)** —
  `packages/core/src/profile/completion.ts`
  - Six required criteria only: valid username, first name, last name,
    province+city (one item), bio, deliberate image. National ID and sheba are
    not part of the contract at all, so they can never add a point.
  - `getProfileCompletion(userId)` reads the saved account identity + profile
    and computes `completedCount` / `requiredCount` / `percent` / `isComplete`
    / `missingFields` (each with a server-side allow-listed deep link).
- **Owner-scoped checklist API** — `apps/web/src/app/api/profile/completion/route.ts`
  - `GET` returns `{ completion }` for the signed-in member only; 401 with a
    Persian message when unauthenticated; `AppError` mapped to its status;
    unexpected errors logged and returned as 500 INTERNAL.
  - `Cache-Control: private, no-store` on every response so a stale checklist
    is never served from a shared cache after a field is saved.
- **Skippable optional step** — `apps/web/src/app/(product)/profile/completion-bar.tsx`,
  `apps/web/src/app/(product)/profile/completion-skip.ts`
  - The completion bar is now a client component with a «بعداً» button that
    hides it for this browser. The skip is a non-sensitive UI preference in
    `localStorage` (`planchie-completion-skipped`) — never profile data, never
    sent to the server.
  - `isCompletionSkipped` / `markCompletionSkipped` tolerate unavailable or
    throwing storage (private mode / blocked cookies) by simply not skipping.
  - Complete profiles still see the «پروفایل شما تکمیل است» badge and never the
    skip button.
- **Tests**
  - `apps/web/src/app/(product)/profile/completion-skip.test.ts` — 4 cases:
    default not skipped, mark + read back, null/undefined storage, throwing
    storage.
  - `packages/core/src/profile/profile.test.ts` — new case: a fresh user with
    only a national ID saved stays 0/6, `percent: 0`, `isComplete: false`, and
    `nationalId` is not a missing-field key.

## Verification

- `npx tsc -b` — clean.
- `npx vitest run` — 108 files passed / 1 skipped; **1161 passed / 17 skipped**
  (+5 new PR02 tests).
- `npx eslint` on the changed files — 0 problems.
- `node scripts/audit-ui-text.mjs` — 484 violations, unchanged from baseline.
- `node docs/execution/gate.mjs` — `{ total: 45, claimedVerified: 0, pending: 45, issues: [] }`.
- Production builds (`NEXT_DIST_DIR=.next-build npx next build`) — web + admin
  green.

## Independent review

Pending — `review: "pending"`, `reviewer: ""`. Automated tests do not replace
the independent review required for profile/privacy surfaces; browser proof at
mobile + desktop is still to be captured.
