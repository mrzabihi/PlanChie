# PS04 — از مهر تکراری جلوگیری کنم

> **نقش:** عضو دو نقشی · **هدف:** از مهر تکراری جلوگیری کنم
> **وقتی:** هم میزبان هم شرکت‌کننده‌ام
> **آنگاه:** یک شناسه مهر، یک افزایش شمارنده و هر دو نقش ثبت شوند؛ تکرار درخواست اثر مالی نداشته باشد
> **بررسی‌ها:** `db`, `api`

## What was built

- **Dual-role usecase** — `confirmDualRoleParticipation({ userId, planId, now })`
  in `packages/core/src/plan/dual-role.usecase.ts`:
  - **Authorization** — only the plan's own host (`plan.hostId === userId`) may
    confirm their dual-role participation; anyone else gets `FORBIDDEN`. The
    experience must have ended by the **server clock** (`canEarnStamp(endsAt, now)`),
    otherwise `VALIDATION_FAILED`. Unknown plan → `NOT_FOUND`.
  - **Both roles recorded** — inserts a `host` row and a `participant` row for
    the same `(plan_id, user_id)`. The partial unique index `membership_one_active`
    is now on `(plan_id, user_id, role)` (migration `0047_membership_dual_role.sql`),
    so the two roles coexist while a duplicate of the SAME role is rejected.
    Both inserts use `onConflictDoNothing()` so a replay is a no-op.
  - **Exactly one stamp** — `passport_stamp` PK `(user_id, plan_id)` is the
    de-dup backstop; `onConflictDoNothing({ target: [userId, planId] })` returns
    the existing row on replay, so two devices / two clicks get the same stamp.
  - **Exactly one counter bump** — the plan row is locked `FOR UPDATE` inside
    `db.transaction`; `plan.seats_taken` is incremented only when the
    participant row is newly inserted, and only after the capacity check
    (`capacity !== null && seatsTaken >= capacity` → `CAPACITY_FULL`). A replay
    sees the existing participant row and does not bump again.
  - **No financial effect** — self-declaration alone never creates a reward,
    financial proof, or settlement (delivery doc §5.3). No ledger entry or order
    is written; a repeat request therefore has no financial effect.
  - **Dev/no-DB path** — mirrors the same rules against the in-memory
    `membership.dev-store.ts` + `plan/dev-store.ts` + `passport/dev-store.ts`.
- **Membership dev store** — `packages/core/src/plan/membership.dev-store.ts`
  (new): `devFindActiveMembership`, `devInsertMembership`, `devListMembershipsForPlan`,
  `devResetMembershipStore`, `MEMBERSHIP_INACTIVE_STATUSES` — mirrors the
  `(plan, user, role)` partial index for local development.
- **API route** — `apps/web/src/app/api/plans/[id]/dual-role/route.ts`:
  - `POST` — auth (`getCurrentUser` → 401), rate limit
    (`rateLimitAllow("plans:dual-role:<userId>", 20, 60s)` → 429), then
    `confirmDualRoleParticipation`. `AppError` → its `httpStatus`; unexpected →
    500. All responses `Cache-Control: private, no-store`. `201` when created,
    `200` on replay. CSRF inherited from `middleware.ts` `checkOrigin`.
- **DB proof** — `packages/db/src/invariants.integration.test.ts`:
  - `PS04: one user may hold BOTH host and participant roles on the same plan`
  - `PS04: a duplicate SAME-role active membership is rejected by membership_one_active`
  - `PS04: guarded seat bump never oversells capacity`
  - `PS04: duplicate ledger_entry.reference is rejected (no double financial effect)`
  - `PS04: duplicate order.idempotency_key is rejected`
- **Tests** — `packages/core/src/plan/dual-role.test.ts` (8 tests): both roles +
  one stamp after end, reject before end, reject non-host, reject unknown plan,
  two concurrent requests → one stamp / one bump / both roles, replay returns
  the same stamp without a second bump, capacity-full refusal, unlimited
  capacity still bumps once.

## Verification

- `npx tsc -b` — clean.
- `npx vitest run` — 120 files passed / 1 skipped; **1279 passed / 26 skipped**
  (+8 new PS04 tests; +5 DB integration tests skipped without Postgres).
- `npx eslint` on all changed files — 0 errors, 0 warnings.
- `node scripts/audit-ui-text.mjs` — **466** (unchanged).
- `node scripts/audit-security.mjs` — passed.
- `node docs/execution/gate.mjs` — `{ total: 45, claimedVerified: 0, pending: 45, issues: [] }`.
- Production builds: `apps/web` and `apps/admin` both green (`NEXT_DIST_DIR=.next-build`).

## Notes

- The DB integration tests run in CI where Postgres is available; locally they
  are skipped (no local Postgres).
- The `membership_one_active` index change is migration `0047_membership_dual_role.sql`
  (drop + recreate on `(plan_id, user_id, role)`), additive and reversible.
- The dual-role membership uses `source: "comped"` with a `comped_reason`, so the
  I3 paid-membership trigger (which requires a paid/fulfilled order for a
  non-comped confirmed membership on a paid plan) is satisfied without inventing
  an order.

## Independent review

Pending — `review: "pending"`, `reviewer: ""`. An independent security review
of the new POST route (auth, host ownership, server-clock end-time check,
idempotency, no financial side effect) is still required; automated tests do not
replace it.
