# SE06 — ارتقا قابل بازگشت باشد

| | |
|---|---|
| **نقش** | مسئول داده |
| **هدف** | ارتقا قابل بازگشت باشد |
| **وقتی** | مهاجرت، بررسی و بازیابی آزمایشی را اجرا می‌کنم |
| **آنگاه** | داده معتبر حفظ و شمارش و قیود سازگار بمانند؛ مدرک بازیابی ثبت شود |
| **بررسی‌ها** | `db`, `ci` |

## Gap found

- No migration carried a revert recipe or a pre-apply conflict report, so a
  duplicate occurrence (same plan + `starts_at`) could be created silently and
  a legacy external `avatar_url` could be stored.
- No restore drill existed: nothing proved that a backup restores with the same
  row counts and constraints.
- No static guard prevented a future migration from hard-deleting data.

## What was built

- **`packages/db/migrations/0051_se06_reversible_upgrade.sql`** — additive,
  idempotent migration:
  - conflict report in the header (duplicate live occurrences + legacy avatar
    values) that must return 0 rows before applying;
  - duplicate live occurrences are **merged, never deleted**: seats are raised
    to the max, child rows (`plan_join_request`, `ticket`, `check_in`, `order`,
    `experience_rating`, `organizer_rating`) are repointed to the canonical
    occurrence, the merge is logged in `occurrence_dedupe_log`, and the
    duplicate is soft-deleted (`deleted_at`);
  - partial unique index `occurrence_plan_starts_live_uq` on
    `(plan_id, starts_at) WHERE deleted_at IS NULL AND starts_at IS NOT NULL`;
  - legacy `user_profile.avatar_url` values that are not internal paths are
    moved to `legacy_avatar_url` (never dropped) and a CHECK constraint
    `user_profile_avatar_url_chk` enforces internal paths + `initials:<hex>`;
  - full `-- Revert:` recipe in the header.
- **`scripts/db-restore-drill.mjs`** — `pg_dump --format=custom` → create a
  disposable `<db>_restore_drill` → `pg_restore` → compare per-table row counts
  and `pg_constraint` counts → write
  `docs/execution/se06-restore-evidence.json`. Skips cleanly (exit 0, evidence
  `result: "skipped"`) when `DATABASE_URL` or the Postgres tools are absent.
- **`.github/workflows/ci.yml`** — `Restore drill (SE06)` step after
  `pnpm test` (the CI `build` job already runs a `postgres:16-alpine` service
  and `pnpm db:migrate`).
- **`packages/db/src/migration-safety.test.ts`** (5 tests) — static contract:
  revert recipe, conflict report, idempotent guards, no hard delete, journal
  ordering after 0050, every child table repointed, live-occurrence unique
  index, legacy avatar preserved.
- **`packages/db/src/se06-upgrade.integration.test.ts`** (4 tests) — runs in CI
  against Postgres: duplicate live occurrence rejected, soft-deleted duplicate
  allowed, external avatar rejected / internal + initials accepted, dedupe log
  and legacy column exist.

## Verification

- `npx vitest run packages/db/src/migration-safety.test.ts scripts/brand-assets-sync.test.ts` → **11 tests passed**.
- `node scripts/db-restore-drill.mjs` → skipped locally (no `DATABASE_URL` /
  no local Postgres); evidence written to
  `docs/execution/se06-restore-evidence.json`. The real drill runs in CI.
- `npx tsc -b` → clean.
