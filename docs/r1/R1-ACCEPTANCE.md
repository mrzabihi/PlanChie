# R1 — Foundation · Acceptance Report

**Date:** 2026-11-29
**Status:** Code complete; DB migration execution pending a Postgres instance.
**Gate:** demo register → profile → create draft Plan; tests green; a11y baseline; observability active.

---

## 1. What was built

### Monorepo (pnpm 9 workspace)

```
apps/web                 Next.js 15 App Router, React 19, RTL
packages/shared          errors, Result, ids (zero deps beyond zod)
packages/db              Drizzle schema + client + migrations
packages/core            domain entities + use-cases (auth, plan)
packages/config          shared config placeholders
```

### Database (15 tables, 3 migrations)

| Migration | Kind | Contents |
|---|---|---|
| `0000_extensions` | custom | pgcrypto, citext, pg_trgm, unaccent |
| `0001_init` | generated | 15 tables, all indexes + CHECK constraints |
| `0002_invariants` | custom | composite FK + I3/I13 triggers |

Tables: `user`, `session`, `otp_challenge`, `user_preference`, `plan`, `plan_location`,
`plan_stop`, `price_tier`, `plan_membership`, `invitation`, `invite_session`, `order`,
`payment`, `ticket`, `audit_log`.

**Invariants enforced in the database, not just the app:**

- `plan_seats_within_capacity_chk` — `seats_taken <= capacity` (I1, no overselling).
- `plan_paid_unlimited_confirmed_chk` — paid + unlimited needs explicit host confirmation (D5).
- `membership_one_active` — partial unique index, one active membership per (plan, user) (I2).
- `order_price_tier_plan_fk` — composite FK, a tier must belong to the order's plan.
- `order_live_holds_idx` — partial index over `held/awaiting_payment/reconciliation_required`.
- `trg_paid_membership` — deferred constraint trigger: paid membership needs a paid/fulfilled
  order or `comped` (I3).
- `trg_audit_plan` / `trg_audit_membership` — status transitions write `audit_log` (I13).

### Auth (B3)

- OTP request/verify: 6 digits, 2-min TTL, 5 attempts, identifier + OTP stored as hashes only.
- Session: random token, only SHA-256 hash stored, 30-day absolute + 7-day idle, revocable.
- Cookie: HttpOnly, Secure in prod, SameSite=Lax.
- Guest browsing unaffected — `/`, `/discover` render without a session.
- Account deletion: soft-delete + revoke all sessions (D8).

### Frontend (B4)

- RTL shell: `<html lang="fa-IR" dir="rtl">`, skip link, logical CSS properties.
- Brandbook tokens in `globals.css` (Cream/Sand/Gold/Earth/Ink + Night), no raw HEX in components.
- `prefers-reduced-motion` honored globally.
- PWA: `manifest.ts`, `sw.js` (network-first navigation + offline fallback), offline page.
- Pages: home, discover (guest), login, profile, plans, plans/new, offline.

### Plan domain (B5)

- `Plan` entity with `isFull` / `isUnlimited` / `isDiscoverable` / `canPublishDirectly`.
- `createDraftPlan` use-case: Zod validation, paid+unlimited rejected at draft.
- `listMyPlans` use-case.
- My Plans page with empty state; new-plan form.

### Observability (B6)

- pino logger with redaction of token/otp/phone/address/sessionHash.
- `/api/health` (liveness) and `/api/ready` (DB readiness).
- CI: typecheck → lint → test → build + gitleaks secret scan.

---

## 2. Verification

| Check | Result |
|---|---|
| `pnpm typecheck` | ✅ clean (3 packages + web) |
| `pnpm lint` | ✅ clean |
| `pnpm test` | ✅ 9/9 passing |
| `pnpm build` | ✅ 15 routes compiled |
| Migration SQL review | ✅ all critical constraints present, FKs ordered after tables |
| Migration execution | ⏳ **not run** — no Postgres/Docker on this machine |

### Not yet verified (needs a database)

- Applying `0000`→`0002` against a real Postgres 16.
- The I3 trigger actually rejecting an unpaid paid-membership insert.
- The I13 trigger writing an audit row on a status change.
- The `seats_taken <= capacity` CHECK rejecting an oversell.

These are the first things to run once `docker compose up -d postgres` is available.

---

## 3. Deliberate R1 scope limits

- **Schema is a subset.** The full physical design (`docs/architecture/02`) has ~30 tables.
  R1 ships the 15 needed for auth + plan draft + the money/capacity invariants. Tables for
  availability, votes, guest tokens, check-in, notifications, AI audit, and the four embedding
  tables arrive with their features (R3–R6).
- **No SMS/email provider.** OTP is returned in the response in non-production only.
- **No publish flow.** Plans are created as `draft`; publish + review is R2.
- **No recommendation.** `/discover` is a placeholder; the 3-layer engine is R3.
- **PWA icons are placeholders.** Real icons must be exported from the brandbook (protected logo).

---

## 4. Known gaps / follow-ups

1. **Run migrations against Postgres** and add integration tests for the three triggers + the
   capacity CHECK (the adversarial-review traps).
2. **Rate limiting** on OTP endpoints (Redis) — currently only per-challenge attempt cap.
3. **`next lint` deprecation** — Next 15.5 warns; migrate to ESLint CLI (already using flat config).
4. **PWA icons** — export from `Visual Identity/` with owner approval.
5. **`@planchie/config`** is a placeholder; fold real shared config in when a second app appears.
