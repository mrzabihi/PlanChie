# 13 — Technical Debt Inventory

> Consolidated debt with impact and remediation. Severity reflects business/security impact.

| ID | Debt | Impact | Severity | Remediation |
|---|---|---|---|---|
| TD-1 | Admin MFA hardening gaps (replay, recovery, step-up, CSRF, lockout) | account compromise | HIGH | Track 1 S01–S05 |
| TD-2 | No double-entry ledger / settlement / refund tables | finance integrity | HIGH | Track 2 P3.1–P3.3 |
| TD-3 | No admin business-action audit table | accountability | HIGH | Track 2 P2.3 |
| TD-4 | Currency unit mismatch (IRR stored, Toman shown, `/10` scattered) | money bugs | MEDIUM | centralize `formatMoney` |
| TD-5 | Dev-store / DB rule duplication | drift | MEDIUM | shared rule modules |
| TD-6 | Sparse rate limiting | abuse | HIGH | shared rate-limit helper |
| TD-7 | No CSP / frame-ancestors | XSS/clickjacking | MEDIUM | headers |
| TD-8 | No hosting/deployment target | cannot ship | HIGH | ADR + infra |
| TD-9 | No monitoring/alerting | blind ops | HIGH | MONITORING.md + alerts |
| TD-10 | No backup/restore | data loss | HIGH | BAK-1…3 |
| TD-11 | No concurrency tests for money paths | oversell/double-spend | HIGH | TEST-6 |
| TD-12 | Dependency audit non-blocking | CVE risk | MEDIUM | INF-2 |
| TD-13 | No API versioning / request-id | operability | LOW | ADR + middleware |
| TD-14 | No RLS (application-layer authz only) | defense-in-depth | MEDIUM | document ADR |
| TD-15 | Client-bundle barrel risk | bundle bloat / build break | MEDIUM | lint guard |
| TD-16 | No a11y / bundle-size CI gates | regressions | LOW | CI |
| TD-17 | No vector/AI (by design) | none now | INFO | document plan |

## Prioritization

1. **Immediate (block release):** TD-1, TD-2, TD-3, TD-6, TD-8, TD-9, TD-10, TD-11.
2. **Next:** TD-4, TD-5, TD-7, TD-12, TD-14, TD-15.
3. **Later:** TD-13, TD-16, TD-17.

Each item maps to a task in `PlanChie-Delivery/admin/backlog.md`.
