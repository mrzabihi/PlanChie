# ST09 — blocked users and precise-location consent: proof

Story: «افراد مسدود و مجوز مکان را مدیریت کنم» — with precise location off by
default, the member changes the city manually and un-blocks a person; GPS is
never turned on automatically, and un-blocking does not restore friendship or
membership without fresh consent.

## What was built

- **Schema + migration** — `packages/db/src/schema/block.ts`,
  `packages/db/src/schema/identity.ts`, `packages/db/src/schema/index.ts`,
  `packages/db/migrations/0044_blocking_location_st09.sql`,
  `packages/db/migrations/meta/_journal.json` (idx 44),
  `packages/db/src/invariants.integration.test.ts`
  - `blocked_user` (id, blocker_id FK → user ON DELETE CASCADE, blocked_id FK →
    user ON DELETE CASCADE, created_at) with `blocked_user_pair_uq`
    (blocker_id, blocked_id), `blocked_user_blocker_idx`, and
    `blocked_user_pair_not_self_chk` (blocker_id <> blocked_id). Idempotent SQL.
  - `user.precise_location_consent` boolean NOT NULL DEFAULT false.
  - `blocked_user` added to the invariants TRUNCATE list.
- **Dev store** — `packages/core/src/auth/dev-store.ts`,
  `packages/core/src/profile/dev-store.ts`
  - `DevUser.preciseLocationConsent` (default false) +
    `devGetPreciseLocationConsent` / `devSetPreciseLocationConsent`.
  - `__planchieBlockedUserDevStore` with `devBlockUser` (idempotent),
    `devUnblockUser` (hard delete), `devListBlockedUsers` (newest first),
    `devIsBlocked`; cleared in `devResetProfileStore`.
- **Use-case** — `packages/core/src/profile/blocking.usecase.ts`
  - `blockUser` — owner-scoped, rejects self-block («نمی‌توانی خودت را مسدود
    کنی»), target must exist, idempotent (`onConflictDoNothing` on the pair).
  - `unblockUser` — hard DELETE of the block row; deliberately does NOT touch
    `plan_membership`, `channel_member`, `plan_join_request`, or
    `plan_collaborator` — un-blocking never restores a relationship without
    fresh consent.
  - `listMyBlockedUsers` — owner-scoped, newest first, public identity resolved
    through the ST02 per-field visibility policy.
  - `isBlockedBy`, `getBlockedIdsForUser` (throws on read failure so callers
    fail closed; missing viewer → `[]`).
  - `getMyLocationConsent` / `updateMyLocationConsent` — explicit opt-in,
    default false; `getLocationConsentForUser` fails closed for a guest or
    missing user.
  - Dev + Postgres paths; exported from `packages/core/src/profile/index.ts`.
- **People search filter** — `packages/core/src/plan/collaborator.usecase.ts`,
  `apps/web/src/app/api/people/search/route.ts`
  - `searchPeople` accepts `viewerId` and excludes the viewer's blocked ids
    server-side (both dev and prod branches); the route passes the session
    user's id. A blocked account never appears in the blocker's people search.
- **API** — `apps/web/src/app/api/profile/blocked/route.ts` (GET/POST/DELETE),
  `apps/web/src/app/api/profile/location-consent/route.ts` (GET/PATCH)
  - Session-scoped (`getCurrentUser()` → 401 `UNAUTHENTICATED`), owner-scoped,
    `Cache-Control: private, no-store`, `AppError` → HTTP status, ZodError →
    400 `INVALID`, unexpected → 500 `INTERNAL`.
- **Settings UI** — `apps/web/src/app/(product)/settings/blocking-panel.tsx`
  - Blocked list with un-block (loading/empty/error/unblocked states) and a
    precise-location consent radiogroup (روشن/خاموش, default خاموش, optimistic
    save with revert on failure); wired into the existing «حریم خصوصی» section
    of `settings-client.tsx` under a «مسدودها و مجوز مکان» sub-heading (no new
    section id, pinned order intact).
  - `apps/web/src/lib/settings-search.ts` — «مسدود», «مسدود کردن», «مسدودها»,
    «مجوز مکان», «مکان», «موقعیت», «GPS» added to the existing `visibility`
    entry.

## Verification

- `npx tsc -b` — clean.
- `npx vitest run` — 106 files passed, 1153 tests passed (17 skipped).
  - `packages/core/src/profile/blocking.test.ts` — 14 tests: self-block
    rejected, missing target rejected, idempotent block, per-blocker isolation,
    blocked user hidden from the blocker's people search only, hard-delete
    un-block + idempotent, un-block never restores a collaborator relationship,
    missing viewer → `[]`, forbidden without user id, location consent default
    off, explicit opt-in/opt-out, fail-closed guest read, forbidden without
    user id.
  - `apps/web/src/lib/settings-search.test.ts` — new ST09 case («مسدود»,
    «مسدود کردن», «مجوز مکان», «موقعیت» → visibility).
- `npx eslint` on all changed files — 0 errors.
- `node scripts/audit-ui-text.mjs` — 484 violations, unchanged baseline (no
  new violation in any ST09 file).
- `node docs/execution/gate.mjs` — exit 0.
- Production builds (`apps/web` and `apps/admin`, `NEXT_DIST_DIR=.next-build`)
  — both green.

## Independent review

Pending — `review: "pending"`, `reviewer: ""`. Automated tests do not replace
the independent security review required for privacy/account surfaces.
