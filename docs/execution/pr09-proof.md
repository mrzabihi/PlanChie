# PR09 — دنگ‌ها با اطلاعات پرداخت حفاظت‌شده

> **نقش:** میزبان · **هدف:** دنگ‌ها را با اطلاعات پرداخت حفاظت‌شده مدیریت کنم
> **وقتی:** برای یک پلن مادرخرج هستم و پرداخت‌کننده و سهم‌ها را ثبت و اصلاح می‌کنم
> **آنگاه:** جمع سهم‌ها با مبلغ یکسان، مانده هر نفر درست و فقط اطلاعات مجاز پوشیده نمایان باشد؛ ثبت دستی معادل تأیید درگاه نباشد
> **بررسی‌ها:** `db`, `security`

## What was built

- **Pure domain** (`packages/core/src/split/split.domain.ts`): integer-Rial amounts only;
  `validateSplitInput` enforces `sum(shares) === total`, one share per person, payer is a
  shareholder, positive integer total; `computeBalances` derives `paid − owed` per person
  (balances sum to zero); `maskPaymentRef` keeps only the last 4 characters; AES-256-GCM
  `encryptPaymentRef` / `decryptPaymentRef` are **fail-closed** (return `null` when
  `SPLIT_PAYMENT_ENC_KEY` is missing or not 32 bytes); `toSplitBillView` omits the ciphertext
  and raw reference; `confirmation` is always `"manual"` with the honest label
  «ثبت دستی توسط میزبان؛ تأیید درگاه نیست» and `isGatewayConfirmed` always `false`.
- **Usecases** (`packages/core/src/split/split.usecase.ts`): `createSplitBill`,
  `listSplitBillsForPlan`, `updateSplitBill`, `deleteSplitBill`, `getMySplitBalance`.
  Every write re-checks ownership via `assertPlanHost` (foreign plan → 404, non-host → 403,
  admin allowed). A missing encryption key rejects the write (422) rather than storing
  plaintext. `getMySplitBalance` exposes only the caller's own share/balance and the masked
  reference; a stranger gets 403.
- **Dev store** (`packages/core/src/split/dev-store.ts`): in-memory mirror on `globalThis`
  with `devResetSplitStore()` for test isolation.
- **DB schema + migration**: `packages/db/src/schema/split.ts` (`split_bill`, `split_share`,
  bigint Rial, check constraints, unique `(bill_id, user_id)`, FK cascades) exported from
  `packages/db/src/schema/index.ts`; `packages/db/migrations/0045_split_bill.sql` (idempotent
  `CREATE TABLE IF NOT EXISTS`, deferred constraint trigger `assert_split_balanced` that
  rejects an unbalanced bill at COMMIT) + journal entry `0045_split_bill`.
- **API**: `GET/POST /api/plans/[id]/split` and `PATCH/DELETE /api/plans/[id]/split/[billId]`
  (401 unauthenticated, `AppError` → `toJSON()/httpStatus`, 500 fallback).
- **UI**: `SplitManager` client component mounted next to `DiscountManager` inside the
  `canManage` block of the plan detail page; states the manual-entry honesty and masked
  payment reference; CSS appended to `app.css`.
- **Tests**: `packages/core/src/split/split.test.ts` — 22 tests covering the sum invariant,
  balances, masking, encryption round-trip, fail-closed key handling, view-model leakage,
  manual ≠ gateway, host scoping (403/404/admin), unbalanced rejection, update/delete, and
  the participant own-balance-only view.

## Verification

- `npx tsc -b` — clean.
- `npx vitest run` — 114 files passed / 1 skipped; **1229 passed / 19 skipped** (+22).
- `npx eslint` on all changed files — 0 errors, 0 warnings.
- `node scripts/audit-ui-text.mjs` — **484** (unchanged baseline).
- `node docs/execution/gate.mjs` — `{ total: 45, claimedVerified: 0, pending: 45, issues: [] }`.
- Production builds: `apps/web` and `apps/admin` both green (`NEXT_DIST_DIR=.next-build`).

## Independent review

Pending — `review: "pending"`, `reviewer: ""`. A security review of the split-bill
authorization, encryption-at-rest and participant-view scoping is still required; automated
tests do not replace it. Browser proof of the host UI is also still to be captured.
