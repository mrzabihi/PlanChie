# 15 — Remediation Roadmap

> Prioritized implementation plan. Each item maps to a task in
> `PlanChie-Delivery/admin/backlog.md`. Order is by severity and dependency.

## Phase A — Critical security (Track 1) — do first

| Order | Task | Finding | Test |
|---|---|---|---|
| 1 | S01 TOTP replay protection | SEC-H1 | TEST-1 |
| 2 | S02 Recovery codes | SEC-H2 | TEST-2 |
| 3 | S03 Step-up authorization | SEC-H3 | TEST-3 |
| 4 | S04 CSRF + Origin enforcement | SEC-H4 | TEST-4 |
| 5 | S05 Login rate-limit + lockout | SEC-M1 | TEST-5 |
| 6 | S06 Session TTL tightening | SEC-M2 | — |
| 7 | S07 Password policy (min 15) | SEC-M3 | — |
| 8 | S08 Argon2id path / ADR | SEC-M4 | — |

## Phase B — Admin panel phases (Track 2)

| Order | Task | Depends on |
|---|---|---|
| 9 | P2.3 Admin action audit table | — |
| 10 | P2.1 Plan review commands | P2.3 |
| 11 | P2.2 User suspend/restrict | P2.3 |
| 12 | P2.4 Maker-checker workflow | P2.3, S03 |
| 13 | P3.1 Double-entry ledger | — |
| 14 | P3.2 Settlement batch | P3.1 |
| 15 | P3.3 Refund domain | P3.1 |
| 16 | P4.1 Sandbox payment adapter | P3.1 |
| 17 | P4.2 Reconciliation read-model | P4.1 |
| 18 | P5.1 Communications center | — |
| 19 | P5.2 Feature flags | P2.4 |
| 20 | P5.3 Ops center | — |
| 21 | P6.1 Reports U01–O07 | P3, P4 |
| 22 | P6.2 Report export | P6.1 |
| 23 | P7.1 20 mandatory E2E scenarios | all |
| 24 | P7.2 Final acceptance report | P7.1 |

## Phase C — Data integrity & performance

| Order | Task | Finding |
|---|---|---|
| 25 | Centralize currency (formatMoney) | DB-1 |
| 26 | Concurrency test harness | PERF-4, TEST-6 |
| 27 | Shared rate-limit helper | API-1 |
| 28 | Request-id middleware | API-3 |
| 29 | CSP + frame-ancestors | FE-1, FE-2 |
| 30 | Dev/DB rule convergence | ARC-1 |

## Phase D — Operations & infra

| Order | Task | Finding |
|---|---|---|
| 31 | Hosting ADR + deployment target | INF-1 |
| 32 | Monitoring + alerting | INF-4 |
| 33 | Backup + restore test | BAK-1…3 |
| 34 | Blocking dependency audit | INF-2 |
| 35 | Dockerfile (once hosting chosen) | INF-3 |

## Phase E — Permanent standard (Track 4)

| Order | Task |
|---|---|
| 36 | SECURITY.md, DATABASE.md, API.md, AUTHENTICATION.md, AUTHORIZATION.md |
| 37 | DEPLOYMENT.md, ENVIRONMENT_VARIABLES.md, BACKUP_AND_RECOVERY.md |
| 38 | MONITORING.md, INCIDENT_RESPONSE.md, RUNBOOKS/ |
| 39 | THIRD_PARTY_SERVICES.md, DATA_PRIVACY.md |
| 40 | Extend CONSTITUTION.md with audit rules |

## Sequencing rule

Do **not** start Phase B finance work before Phase A security is green. Do **not** claim
production readiness before Phase D operations is green. Each task ships with its test and a
commit.
