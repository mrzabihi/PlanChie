# ADR-0018 — Double-entry ledger and settlement eligibility

- **Status:** Accepted
- **Date:** 2026-12-14
- **Context:** Admin Phase 3 (financial integrity)

## Context

The marketplace moves real money: a buyer pays, the platform takes a commission,
the host is owed a share, refunds return money, and hosts are settled. The
engineering constitution requires data integrity and idempotency for every money
operation, and the operational work order requires that every Rial be traceable
to a document. A single mutable `balance` column cannot provide that: it loses
history, cannot prove correctness, and invites double-posting.

## Decision

Model money as an **immutable double-entry journal**.

### Journal

- `ledger_entry` — one row per business event, with a **unique `reference`**
  (the idempotency key) and an optional `reverses_entry_id`.
- `ledger_line` — one debit or credit against an account code. Each line is
  exactly one-sided (`debit XOR credit`), non-negative, integer Rial.
- **Balance invariant:** every entry's debits equal its credits, per currency.
  Enforced in the usecase AND by a deferred constraint trigger at COMMIT.
- **Immutability:** `BEFORE UPDATE OR DELETE` triggers reject any mutation of a
  posted entry or line. A correction is a NEW reversing entry, never an edit.

### Money unit

Integer Rial (IRR minor unit). 1 Toman = 10 Rial. No floats, no dual
conversion. The commission rate is a **snapshot** taken at order time and passed
into the entry builder, so a later rate change cannot rewrite history.

### Money flow (chart of accounts)

`cash`, `cash_in_transit` (assets); `buyer_credit`, `host_payable`,
`tax_payable`, `refund_payable` (liabilities); `platform_revenue` (revenue);
`payment_fee_expense` (expense); `opening_equity` (equity).

- Payment received: cash ↑, buyer_credit ↑.
- Sale recognized: buyer_credit ↓, host_payable ↑, platform_revenue ↑, tax_payable ↑.
- Refund recognized: host_payable ↓, platform_revenue ↓ (proportional), refund_payable ↑.
- Refund paid: refund_payable ↓, cash ↓.
- Settlement paid: host_payable ↓, cash ↓.

### Settlement eligibility

`computeSettlement` derives the settleable amount from **confirmed** sales whose
plan has ended and whose hold period has elapsed, minus refunds tied to eligible
sales, risk reserve, deductions, and prior settlements — each counted once. A
negative balance becomes a **debt case**, never a negative payout.

## Consequences

- Every Rial is traceable to a balanced, immutable document.
- Retried events (duplicate callbacks, concurrent settlements) cannot
  double-post: the unique reference makes `postEntry` idempotent.
- The finance UI (`/finance`) shows the journal and per-account balances, with a
  live "balanced / unbalanced" indicator (sum of signed balances must be zero).
- The approvals dispatcher's money effects (`order.refund`, `finance.*`) remain
  documented placeholders until a real PSP sandbox is wired; the ledger domain
  and settlement math are complete and tested against the spec's contract
  example (1,000,000 Toman sale at 10% → 900,000 host / 100,000 platform; a
  200,000 Toman refund → 720,000 host / 80,000 platform).
