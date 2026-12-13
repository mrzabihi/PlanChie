# 00 — Executive Summary (CTO-level)

> Technical condition of the PlanChie platform at commit `3909efd`, based on a full
> repository audit. This is an evidence-based assessment, not a feature list.

## What the system is

A Persian, RTL-first experience-discovery and collective-planning marketplace, delivered as a
Next.js web app + installable PWA, with a separate privileged Admin Control Center. The central
entity is the **Plan**. The stack is a **modular monolith**: Next.js App Router, PostgreSQL 16 +
Drizzle, zod, vitest, pnpm workspaces. No microservices, no Kubernetes, no vector DB — deliberate
and appropriate.

## Major strengths

1. **Security-by-default foundation** — server-side authorization on every protected route,
   IDOR guards (404/403 semantics), a separate admin trust boundary (own origin, cookie, session
   store, RBAC), timing-equalized login, fail-closed bootstrap.
2. **No fabricated data or payment** — the R5 gate keeps paid plans in draft; no fake charge path.
3. **Real constraints** — 99 CHECK constraints, 90 FKs, 29 unique indexes; money as integer minor
   units; unique-index concurrency backstops (e.g. discount redemption).
4. **Strong test base** — 762 unit tests, DB-invariant tests in CI, E2E scripts for the critical
   journeys (plans, groups, invites, discount, admin 77/77).
5. **Real CI** — typecheck, lint, security audit, dependency audit, migrations, tests, build,
   gitleaks secret scan.
6. **Clean secret hygiene** — no tracked secrets, no wildcard CORS, secure cookie flags.

## Major weaknesses (blocking production)

| # | Weakness | Severity |
|---|---|---|
| 1 | Admin MFA hardening gaps: TOTP replay, no recovery codes, no step-up, no CSRF/Origin, no lockout | HIGH |
| 2 | No double-entry ledger / settlement / refund tables | HIGH |
| 3 | No admin business-action audit table | HIGH |
| 4 | No concurrency tests for money paths | HIGH |
| 5 | No hosting/deployment target, TLS, monitoring, backup/restore | HIGH (ops) |
| 6 | Sparse rate limiting; no CSP; currency unit mismatch | MEDIUM |

## Security posture

**Strong baseline, bounded gaps.** Zero CRITICAL findings. Four HIGH findings, all in admin
authentication hardening — exactly the area the admin directive targets. The public platform's
auth (OTP, sessions) is sound. No secrets exposed. The gaps are scoped and testable.

## Deployment readiness

**Not ready.** Seven gates evaluated: Gate 1 PARTIAL, Gate 2 FAIL, Gate 3 FAIL, Gate 4 PARTIAL,
Gate 5 PARTIAL, Gate 6 FAIL, Gate 7 PARTIAL. None of the blockers is architectural; each is a
scoped task with a test.

## Highest-priority actions (in order)

1. **Track 1 security** — S01 TOTP replay, S02 recovery codes, S03 step-up, S04 CSRF, S05 lockout.
2. **Finance integrity** — double-entry ledger, settlement, refund (Track 2 P3).
3. **Accountability** — admin action audit + maker-checker (Track 2 P2).
4. **Concurrency** — money-path concurrency tests.
5. **Operations** — hosting ADR, monitoring, backup/restore.

## What is already correct (do not regress)

Server-side authz, IDOR guards, separate admin boundary, R5 payment gate, integer money,
unique-index backstops, CI gates, secret hygiene, RTL/Persian discipline.

## Bottom line

PlanChie is a **well-architected, secure-by-default foundation** with a clear, bounded path to
production. The work ahead is hardening and completion, not re-architecture. Every blocker is
enumerated in `PlanChie-Delivery/admin/backlog.md` with a test and a commit.
