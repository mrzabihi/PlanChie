# 03 — Database Audit

> Schema quality, normalization, constraints, migrations, indexes, transactions, concurrency,
> and data integrity. Engine: PostgreSQL 16 (ADR-0002), ORM: Drizzle.

## 1. Inventory

- **57 tables** across 20 schema files (`packages/db/src/schema/**`).
- **30 migrations** (`packages/db/migrations/0000…0029`), journaled (`meta/_journal.json`).
- **29 unique indexes**, **99 CHECK constraints**, **90 foreign keys** across migrations.

## 2. Strengths

1. **Constraints are real** — 99 CHECK constraints enforce invariants at the DB level (e.g.
   `discount_value_chk`, `discount_percent_range_chk`, `order_amount_chk`, `payment_amount_chk`).
2. **Concurrency backstops** — unique indexes prevent double-spend/double-book:
   - `discount_redemption_code_order_uq (code_id, order_id)` — idempotent redemption.
   - ticket-per-participant unique index.
   - check-in uniqueness.
3. **FKs everywhere** — 90 `REFERENCES` with explicit cascade behavior.
4. **Migrations are journaled + idempotent** — `CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF
   NOT EXISTS`; only journaled migrations run.
5. **Money as integer minor units** — `bigint` amounts, never float.

## 3. Findings

| ID | Finding | Severity | Evidence |
|---|---|---|---|
| DB-1 | **Currency unit mismatch** — DB stores `IRR` (Rial) bigint; UI divides by 10 to show Toman. Conversion is scattered in components (`Math.round(amount / 10)`), not centralized. | MEDIUM | `commerce.ts:42,78`; `plans/[id]/page.tsx:413`; `discount-manager.tsx:35` |
| DB-2 | **No ledger/settlement tables yet** — orders/payments exist but no double-entry ledger, settlement batch, or refund ledger. | HIGH (for finance) | no `ledger`/`settlement` table |
| DB-3 | **No admin action audit table** — only `admin_security_event` (auth events). Business actions (approve/reject/refund) are not yet audited. | HIGH (for admin) | `admin.ts` has security events only |
| DB-4 | **No recovery-code / TOTP-step columns** — `admin_account` lacks `last_totp_step` and recovery-code storage. | HIGH (for MFA) | `admin.ts` |
| DB-5 | **JSONB usage** — `artChoice` is `unknown` jsonb parsed via `parseArtChoice`; validated but untyped at the column. | LOW | `plan.ts` |
| DB-6 | **No RLS** — authorization is application-layer only. Acceptable for a single-tenant app with a service-token bridge, but must be documented. | MEDIUM | no `ENABLE ROW LEVEL SECURITY` |
| DB-7 | **Dev-store parity** — in-memory stores mirror DB rules by hand; drift risk. | MEDIUM | `*/dev-store.ts` |

## 4. Transactions & concurrency

- Multi-step money/membership ops use transactions in the DB path.
- Redemption idempotency is enforced by a unique index (the concurrency backstop) **and** an
  idempotency-first check in the usecase (a real bug the test caught: usage-limit was checked
  before idempotency, so a safe retry failed).
- **Gap:** no concurrency test harness for simultaneous purchases/redemptions/check-ins yet
  (sequential tests only). → Track 1 / P7.1.

## 5. Migrations policy

- Version-controlled, journaled, idempotent, non-destructive.
- **Gap:** no automated rollback strategy documented; no "down" migrations. For additive
  migrations this is acceptable, but destructive changes must be gated. → `DATABASE.md` (G03).

## 6. Recommendations

1. **DB-1** — centralize currency: store minor units of a single canonical unit (Toman) OR keep
   Rial and add a single `formatMoney()` helper; remove scattered `/10`. → new task.
2. **DB-2** — add double-entry ledger + settlement + refund tables (Track 2 P3.1–P3.3).
3. **DB-3** — add append-only `admin_action_audit` table (Track 2 P2.3).
4. **DB-4** — add `last_totp_step` + `admin_recovery_code` (Track 1 S01/S02).
5. **DB-6** — document the RLS decision (application-layer authz + service-token bridge) in an
   ADR; revisit if multi-tenant.
6. **DB-7** — converge dev/DB rule modules (ARC-1).

## 7. What must not regress

- Integer minor-unit money (no float).
- Unique-index concurrency backstops.
- Journaled, idempotent, additive migrations.
- FK cascade correctness.
