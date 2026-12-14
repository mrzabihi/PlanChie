# Phase 5 — Financial Integrity & Operational Readiness

Audit date: 2026-12-14. Scope: the double-entry ledger, settlement domain, and the
money-flow builders, end to end. This report states what is **verified** and what is
**honestly missing** — it does not claim a working payment pipeline that does not exist.

## What is verified

### Accounting invariants (pure domain, `packages/core/src/ledger/ledger.domain.ts`)

- **Balanced per currency.** `validateEntry` rejects any entry whose total debits ≠ total
  credits, and rejects a line that mixes debit and credit, a zero line, a negative or
  non-integer amount, and a currency mismatch against the chart of accounts.
- **Integer Rial only.** `isNonNegativeInteger` guards every amount; `splitSale` throws on
  a non-integer gross. No floats anywhere in the money path.
- **Immutable journal.** A correction is a NEW reversing entry (`reverseEntry` swaps
  debit/credit and assigns a new reference); the original is never mutated.
- **Normal-balance math.** `accountBalances` signs each account by its type (asset/expense
  debit-normal; liability/revenue/equity credit-normal).

### Storage invariants (`packages/db/migrations/0036_ledger.sql`)

- `ledger_entry.reference` is UNIQUE — the idempotency key.
- A **deferred constraint trigger** (`trg_ledger_balanced`, `DEFERRABLE INITIALLY
  DEFERRED`) re-checks debit = credit at COMMIT, so a multi-statement post cannot leave an
  unbalanced entry.
- **Immutability triggers** (`trg_ledger_entry_immutable`, `trg_ledger_line_immutable`)
  raise on any UPDATE or DELETE of a header or line.

### Idempotency (`packages/core/src/ledger/ledger.usecase.ts`)

- `postEntry` inserts header + lines in one transaction. A concurrent duplicate hits the
  unique reference (SQLSTATE 23505) and is read back as `duplicate: true` — no double post.
- `postReversal` is idempotent on its own `<ref>:reversal` reference.

### Settlement math (`packages/core/src/ledger/settlement.domain.ts`)

- A sale is eligible only when confirmed, its plan has ended, and `now ≥ planEndedAt +
  holdPeriodMs`.
- Refunds reduce only eligible sales; risk reserve + deductions are subtracted once; prior
  settlements are subtracted once; a negative net becomes a **debt case**, never a negative
  payout.
- The spec §7 contract example is a test: 10,000,000 Rial @10% → host 9,000,000 / platform
  1,000,000; a 200,000 Toman refund → host 7,200,000 / platform 800,000 Rial.

### Test coverage

`ledger.domain.test.ts`, `ledger.usecase.test.ts`, `settlement.domain.test.ts` cover:
balanced post + read-back, idempotent retry, unbalanced rejection without a write,
reversal nets to zero, idempotent reversal, payment→sale→settlement balances to platform
revenue, payment→sale→refund→refund-paid nets cash to zero, duplicate settlement callback
does not double the payout, eligibility/hold/unconfirmed/not-ended, refunds on eligible vs
ineligible sales, reserve+deductions once, prior settlements once, and the negative-balance
debt case.

## What is honestly missing (not fabricated)

- **No payment provider is wired.** There is no order/payment/settlement table and no
  gateway integration. The ledger is a correct, tested journal that a future payment
  pipeline will post into; it is not itself a live money flow. This is stated in ADR-0018
  and must not be presented as a working checkout.
- **No order/refund/settlement usecase** exists yet, so the admin maker-checker actions
  `order.refund`, `finance.refund`, `finance.settle`, `account.role.assign`, and
  `flag.write` have no real effect. As of Phase 4 they **fail closed** (`NOT_IMPLEMENTED`)
  rather than report a fake success.
- **No reconciliation job** against a provider statement (there is no provider to reconcile
  against). The settlement domain is ready for one; the job is not built.
- **No concurrency test against a real Postgres.** The unique-reference idempotency is
  proven in the dev store and by the DB constraint, but a live two-connection race test
  requires a database, which is not available locally (see the no-local-Postgres finding).

## Production-readiness verdict

The **ledger and settlement domain are production-grade and fully tested**. The **money
pipeline around them is not built** — no provider, no order model, no reconciliation. A
release that claims "payments work" would be false. The correct next step is to wire a
real provider + order/refund/settlement usecases, then add the concurrency and
reconciliation tests this report lists as missing.
