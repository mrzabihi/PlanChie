# PS05 — پاسخم را اصلاح کنم

> **نقش:** عضو · **هدف:** پاسخم را اصلاح کنم
> **وقتی:** پایان تجربه ثبت شده است
> **آنگاه:** «بعداً» قابل بازیابی، «نرفتم» بدون مهر، بازپس‌گیری با آمار اصلاح‌شده و حفظ خاطره مستقل باشد
> **بررسی‌ها:** `ui`, `db`

## What was built

- **Experience claim schema** — `experienceClaim` table appended to
  `packages/db/src/schema/passport.ts` + additive migration
  `packages/db/migrations/0048_experience_claim.sql` (journal idx 48):
  - `status` check `earned | skipped | deferred | revoked`, `source` check
    `self_reported | host_confirmed`, `stamp_version >= 1`.
  - **Partial unique index** `experience_claim_active_uq` on `(user_id, plan_id)`
    where `status <> 'revoked'` — the DB-level de-dup backstop: two clicks or
    two devices can never create two active claims. A revoked claim frees the
    slot so the member can answer again.
  - **Partial unique index** `experience_claim_occurrence_uq` on
    `(user_id, occurrence_id)` where `occurrence_id IS NOT NULL AND status <> 'revoked'`.
  - **Separate columns** for `experience_ends_at`, `confirmed_at`, `source`,
    `stamp_version` — the experience's own time is never rewritten by the claim.
  - **No money columns** — self-declaration alone creates no reward, financial
    proof, or settlement.
  - Migration is additive + idempotent (`IF NOT EXISTS`), with the duplicate
    conflict-report query recorded in the header and a documented revert.
- **Claim dev store** — `packages/core/src/passport/claim.dev-store.ts` (new):
  in-memory mirror on `globalThis.__planchieClaimDevStore` with
  `devFindActiveClaim`, `devListClaimsForUser`, `devInsertClaim`,
  `devUpdateClaim`, `devResetClaimStore`.
- **Claim usecase** — `packages/core/src/passport/claim.usecase.ts` (new):
  - `decideExperienceClaim({ userId, planId, occurrenceId?, decision, now? })`:
    - `deferred` → stored as `deferred`, **no stamp**; the active claim stays
      visible so the prompt shows again on the next load (recoverable).
    - `skipped` («نرفتم») → stored as `skipped`, **no stamp**; if a stamp
      existed from an earlier answer it is removed (answer correction).
    - `earned` → requires the experience to have **ended by the server clock**
      (`canEarnStamp(endsAt, now)`); otherwise returns
      `reason_fa: "این تجربه هنوز تمام نشده است"` and creates nothing.
      Writes the claim + the stamp in **one transaction**; the partial unique
      index and the `passport_stamp` PK `(user_id, plan_id)` make a replay
      return the **same stamp** with `created: false`.
    - Owner-scoped: `userId` comes from the session; `planId` is validated
      against the server's own plan record; `occurrenceId` is shape-validated.
  - `revokeExperienceClaim({ userId, planId, now? })` («پس گرفتن مهر»): marks
    the active claim `revoked` and deletes the stamp in one transaction; stats
    are recomputed from the durable rows. **The independent magazine memory is
    never touched.**
  - `getClaimStats(userId)` — recomputed from durable rows (stamps + claims),
    never from the page.
  - `listClaims(userId)`, `getActiveClaim(userId, planId)`,
    `listClaimableExperiences(userId, now)` — owner-scoped; the last returns
    only ended plans the member hosts or already holds a stamp for.
  - Dev/no-DB path mirrors the same rules against the in-memory stores.
- **API** — `apps/web/src/app/api/passport/claims/route.ts` (new):
  - `GET` — owner-scoped claims + recomputed stats.
  - `POST` — decide (`earned | skipped | deferred`); 401 «برای ثبت پاسخ باید وارد شوی»,
    rate limit 429 «کمی صبر کن و دوباره تلاش کن», zod 422, `AppError` mapping,
    `Cache-Control: private, no-store`.
  - `DELETE` — revoke («پس گرفتن مهر»).
  - The user id always comes from the session, never the body.
- **UI** — `apps/web/src/components/passport/claim-prompt.tsx` (new) wired into
  `apps/web/src/app/(product)/passport/page.tsx`:
  - «این تجربه‌ها رو انجام دادی؟» with «آره، مهرش کن» / «نرفتم» / «بعداً» for
    each ended experience; earned shows «پس گرفتن مهر».
  - Stamp landing / counter increment happens only after the server action
    succeeds and only once per new record (`created`).
  - Server actions `claimExperienceAction` / `revokeClaimAction` added to
    `apps/web/src/app/(product)/passport/actions.ts`.
  - Styles appended to `apps/web/src/app/(product)/passport/passport.css`.
- **Tests** — `packages/core/src/passport/claim.test.ts` (11 tests): deferred
  recoverable, skipped no stamp, earned idempotent (two concurrent calls → one
  stamp), reject before end, reject unknown plan / malformed ids, revoke
  removes stamp + recomputes stats + keeps the independent memory, revoke
  without earned rejected, re-answer after revoke, skipped-after-earned
  correction, claimable list scoping, owner-scoped stats.
  Plus 5 DB invariant tests appended to `packages/db/src/invariants.integration.test.ts`:
  duplicate active claim rejected, revoked frees the slot, concurrent inserts
  leave one row, claim+stamp transaction rolls back on failure between them,
  unknown status rejected.

## Verification

- `npx tsc -b` — clean.
- `npx vitest run packages/core/src/passport/claim.test.ts` — 11 passed.
- `node scripts/audit-ui-text.mjs` — **466** (unchanged; new files add zero).
- `node scripts/audit-security.mjs` — passed.
- Full suite, eslint, gate, and production builds recorded in the progress row.

## Notes

- The DB integration tests run in CI where Postgres is available; locally they
  are skipped (no local Postgres).
- Migration `0048_experience_claim.sql` is additive and idempotent; the
  duplicate conflict-report query is in the header (the table is new, so no
  pre-existing duplicates can exist).
- The dev/no-DB path is separated from production by `isDevNoDbMode()`
  (non-production + `AUTH_DEV_MODE=1`); production always uses the DB path.

## Independent review

Pending — `review: "pending"`, `reviewer: ""`. An independent security review
of the new claims route (session-derived owner, plan/occurrence validation,
idempotency, no financial side effect, memory preservation on revoke) is still
required; automated tests do not replace it.
