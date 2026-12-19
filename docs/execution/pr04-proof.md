# PR04 — «شناسه قابل اشتراک انتخاب کنم»: proof

Story: «شناسه قابل اشتراک انتخاب کنم» — given two equivalent characters or two
concurrent requests for one name, when we save, the display name may repeat;
for the unique handle there is exactly one winner and one understandable error.

## What was built

- **Handle uniqueness mirrors the DB index** —
  `packages/core/src/profile/username.usecase.ts`
  - `isHandleTaken` (Postgres path) no longer filters `deleted_at IS NULL`:
    the `user_handle_uq` unique index covers every row that has a handle, so
    the availability check now agrees with the index instead of reporting a
    held handle as free and failing with a raw unique violation.
- **Dev store parity** — `packages/core/src/auth/dev-store.ts`
  - `devFindUserByHandle` matches any status (active, suspended, deleted),
    mirroring the production index. A suspended account still holds its handle.
- **Owner-scoped handle API** — `apps/web/src/app/api/profile/username/route.ts`
  - `GET ?value=…` → availability check (`available | taken | invalid | unchanged`)
    with suggestions; `PUT` / `POST { username }` → claim/change the caller's
    handle. Guest → 401; per-user rate limits (60 checks/min, 10 writes/min);
    taken → 409 `CONFLICT` with suggestions; invalid → 422 with the specific
    Persian message; `private, no-store` on every response.
- **Tests**
  - `packages/core/src/profile/username.test.ts` — 3 new cases: display names
    may repeat while the handle stays unique; a suspended account still holds
    its handle; two concurrent claims for one handle → exactly one winner and
    one `taken` loser.
  - `packages/db/src/invariants.integration.test.ts` — 2 new DB invariant
    cases (run in CI with Postgres): `user_handle_uq` rejects a second holder
    and still rejects after the holder is soft-deleted; `display_name` is not
    unique.

## Verification

- `npx tsc -b` — clean.
- `npx vitest run` — 108 files passed / 1 skipped; **1169 passed / 19 skipped**
  (+3 new PR04 unit tests; the 2 new DB invariant cases are skipped locally
  without Postgres and run in CI).
- `npx eslint` on the changed files — 0 errors (1 pre-existing unused-import
  warning in `username.test.ts`).
- `node scripts/audit-ui-text.mjs` — 484 violations, unchanged from baseline.
- `node docs/execution/gate.mjs` — `{ total: 45, claimedVerified: 0, pending: 45, issues: [] }`.
- Production builds (`NEXT_DIST_DIR=.next-build npx next build`) — web + admin
  green.

## Independent review

Pending — `review: "pending"`, `reviewer: ""`. Automated tests do not replace
the independent review required for auth/profile surfaces; browser proof at
mobile + desktop is still to be captured.
