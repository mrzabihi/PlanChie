# PR08 — «ویرایشم با قطع شبکه از بین نرود»: proof

Story: «ویرایشم با قطع شبکه از بین نرود» — given two tabs hold different
versions, when the second tab saves, then the conflict is handled with a review
option and the user's input is preserved; an error never produces a false
success.

## What was built

- **Optimistic-concurrency profile update** —
  `packages/core/src/profile/usecase.ts`
  - `updateUserProfileIfUnchanged(userId, patch, expectedUpdatedAt)` returns
    `{ status: "updated", profile, rejected }` or
    `{ status: "conflict", current }`.
  - Dev path: compares the stored `updatedAt` before writing; a mismatch
    returns the current profile and writes nothing.
  - Prod path: the upsert carries `setWhere: eq(userProfile.updatedAt, new
    Date(expectedUpdatedAt))`; an empty `.returning()` means the row changed
    underneath → conflict, never a silent overwrite.
  - `updateUserProfile` keeps its existing signature and behaviour (delegates
    to the same internal `applyProfilePatch`).
- **Server action carries the loaded version** —
  `apps/web/src/app/(product)/profile/identity-actions.ts`
  - Reads `expectedUpdatedAt` from the form; on conflict returns
    `{ ok: false, message, rejected: [], conflict: { currentUpdatedAt, current } }`
    — never `ok: true`.
- **Form preserves input and offers review** —
  `apps/web/src/app/(product)/profile/identity-form.tsx`
  - `IdentityFormInitial.updatedAt` is passed from
    `apps/web/src/app/(product)/profile/page.tsx` (`profile.updatedAt`).
  - A hidden `expectedUpdatedAt` input carries the loaded version.
  - On conflict a `role="alert"` banner explains the situation and offers
    «نمایش نسخهٔ تازه» (`adoptServerVersion`), which re-seeds the form from the
    server's current values and bumps the version so the next save succeeds.
    The user's typed input stays in the fields until they choose to adopt.
- **Tests** — `packages/core/src/profile/profile-conflict.test.ts` (5 tests):
  saves when current; refuses a stale write and returns the current version;
  retry after review succeeds; a conflict is never success and never overwrites
  the other tab; rejected fields are still reported on a successful conditional
  save.

## Verification

- `npx tsc -b` — clean.
- `npx vitest run` — 113 files passed / 1 skipped; **1207 passed / 19 skipped**
  (+5 new PR08 tests).
- `npx eslint` on the changed files — 0 errors, 0 warnings.
- `node scripts/audit-ui-text.mjs` — 484 violations, unchanged from baseline.
- `node docs/execution/gate.mjs` — `{ total: 45, claimedVerified: 0, pending: 45, issues: [] }`.
- Production builds (`NEXT_DIST_DIR=.next-build npx next build`) — web + admin
  green.

## Independent review

Pending — `review: "pending"`, `reviewer: ""`. Browser proof (two tabs with
different versions → second save shows the conflict banner, input preserved,
«نمایش نسخهٔ تازه» adopts the server version) is still to be captured.

## Re-review fix (2026-12-22, second pass)

Independent review FAIL gap closed — **residual false conflict on consecutive
saves**: after a successful save the settings form kept the pre-save version, so
the next save from the same mounted form sent a stale `expectedUpdatedAt` and
falsely reported a conflict.

- `apps/web/src/app/(product)/profile/identity-actions.ts` now returns
  `updatedAt` (the saved profile's version) on success.
- `settings-client.tsx` and `identity-form.tsx` sync `version` from
  `state.updatedAt` via a `useEffect` and use a separate `formKey` for the
  remount on «نمایش نسخهٔ تازه» (adopt), not on a normal save.
- New test in `packages/core/src/profile/profile-conflict.test.ts`:
  «consecutive saves from the same form succeed when the version advances from
  the saved profile».

Verification: `npx vitest run packages/core/src/profile/profile-conflict.test.ts`
→ 7 passed; full suite 153 files / 1547 tests passed; `npx tsc -b` clean.

## Re-review round 2 (2026-12-22, third pass)

The re-review (`docs/execution/review-st03-st05-pr08-rereview.md`) found the
same class of false conflict on the partial-save branch: `updateIdentityAction`
writes the profile (new `updatedAt`) and then returns `ok:false` with the
rejected fields, but both clients gated the version sync on `state.ok`, so the
hidden `expectedUpdatedAt` stayed stale and the next submit falsely conflicted.

- `settings-client.tsx` and `identity-form.tsx` now advance `version` whenever
  `typeof state.updatedAt === "number"` — regardless of `state.ok` — so the
  partial-save branch also syncs the persisted version.

Verification: `npx tsc -b` clean; `npx vitest run packages/core/src/profile/profile-conflict.test.ts`
→ 7 passed.
