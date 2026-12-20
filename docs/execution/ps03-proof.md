# PS03 — تجربه‌ام را پس از پایان ثبت کنم

> **نقش:** شرکت‌کننده · **هدف:** تجربه‌ام را پس از پایان ثبت کنم
> **وقتی:** نوبت هنوز تمام نشده است
> **آنگاه:** قبل از پایان سرور رد کند؛ پس از پایان فقط با تأیید مثبت مهر شخصی صادر شود
> **بررسی‌ها:** `api`, `db`

## What was built

- **Server-authoritative decision** — `decideStampForPlan(userId, planId, decision, now)`
  in `packages/core/src/passport/usecase.ts`:
  - Loads the REAL plan via `getPlan(planId)` and reads `endsAt` / `world` from
    the server's own record — the request body never supplies an end time, so a
    client cannot claim an experience has ended.
  - `decision !== "earned"` (`skipped` / `deferred`) never touches the ledger.
  - `"earned"` before `endsAt` (or with no end time) returns
    `{ stamp: null, reason_fa: "این تجربه هنوز تمام نشده است", created: false }`
    and writes nothing.
  - `"earned"` after `endsAt` inserts into `passport_stamp` with
    `onConflictDoNothing({ target: [userId, planId] })`; the `(user_id, plan_id)`
    primary key is the de-dup backstop. A repeated or concurrent «earned»
    returns the existing row with `created: false` — exactly one row.
  - Unknown plan → `Errors.notFound("پلن")` (404).
  - Dev/demo mode keeps the synchronous `decideStamp` path (the labeled demo
    experience has no plan row).
- **API route** — `apps/web/src/app/api/passport/stamps/route.ts`:
  - `POST` — auth (`getCurrentUser` → 401), rate limit
    (`rateLimitAllow("passport:decide:<userId>", 30, 60s)` → 429), JSON parse
    (400), zod `{ planId, decision: "earned"|"skipped"|"deferred" }` (422),
    then `decideStampForPlan`. `AppError` → its `httpStatus`; unexpected → 500.
    All responses `Cache-Control: private, no-store`.
  - `GET` — unchanged owner-scoped passport book read.
  - CSRF: `middleware.ts` runs `checkOrigin` on every mutating API request, so
    the new `POST` inherits origin protection.
- **Async owner-scoped read** — `listStamps(userId)` is now `async` and reads
  the durable `passport_stamp` ledger in real mode (owner-filtered, newest
  first); call sites updated (`passport/page.tsx`, `story/[planId]/page.tsx`,
  `actions.ts`, `build-profile.ts`, `passport.test.ts`).
- **DB proof** — `packages/db/src/invariants.integration.test.ts`:
  - `PS03: passport_stamp PK rejects a duplicate (user, plan) stamp` — a second
    insert for the same `(user_id, plan_id)` fails on `passport_stamp_pkey`.
  - `PS04: concurrent «earned» inserts → exactly one stamp row` — two
    simultaneous `ON CONFLICT DO NOTHING` inserts yield one row.
- **Tests** — `packages/core/src/passport/decide-for-plan.test.ts` (7 tests):
  reject before end, issue after end with explicit «earned», idempotent repeat,
  skipped/deferred write nothing, no-end-time plan never stamped, unknown plan
  rejected, owner-only listing.

## Verification

- `npx tsc -b` — clean.
- `npx vitest run` — 119 files passed / 1 skipped; **1271 passed / 21 skipped**
  (+7 new PS03 tests; +2 DB integration tests skipped without Postgres).
- `npx eslint` on all changed files — 0 errors, 0 warnings.
- `node scripts/audit-ui-text.mjs` — **466** (unchanged; one trailing Latin
  period in a new Persian string was removed).
- `node scripts/audit-security.mjs` — passed.
- `node docs/execution/gate.mjs` — `{ total: 45, claimedVerified: 0, pending: 45, issues: [] }`.
- Production builds: `apps/web` and `apps/admin` both green (`NEXT_DIST_DIR=.next-build`).

## Notes

- The DB integration tests run in CI where Postgres is available; locally they
  are skipped (no local Postgres).
- The participant-membership check (only a participant may stamp) is not yet
  enforced here; PS04 covers the dual-role member and the concurrent case.

## Independent review

Pending — `review: "pending"`, `reviewer: ""`. An independent security review
of the new POST route (auth, rate limit, server-side end-time check, idempotency)
is still required; automated tests do not replace it.
