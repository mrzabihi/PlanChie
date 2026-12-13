# 12 — Backup & Recovery Audit

> Backup, restoration, RPO, RTO, disaster recovery.

## 1. Current state

| Item | State |
|---|---|
| Backup schedule | **None** (no production DB) |
| Backup retention | Undefined |
| Backup encryption | Undefined |
| Off-site storage | Undefined |
| Restore procedure | **Untested** |
| RPO | **Undefined** |
| RTO | **Undefined** |
| Point-in-time recovery | Depends on hosting (not chosen) |

## 2. Assessment

There is no production database, so there is nothing to back up yet. This is **not** a pass —
it is a **release blocker** that must be resolved before any production deployment. A backup is
not proven until a restore has been tested.

## 3. Findings

| ID | Finding | Severity |
|---|---|---|
| BAK-1 | No backup strategy defined | HIGH (for release) |
| BAK-2 | No restore procedure or test | HIGH (for release) |
| BAK-3 | RPO/RTO not agreed with the owner | HIGH (for release) |

## 4. Required before production

1. Choose hosting with managed Postgres + automated backups + PITR (INF-1).
2. Define RPO (recommend ≤ 15 min via PITR) and RTO (recommend ≤ 1 h).
3. Encrypt backups; restrict access; store off-site.
4. **Test a full restore** into a scratch database and record the evidence.
5. Document the runbook in `RUNBOOKS/restore.md`.

## 5. Recommendation

Treat BAK-1…BAK-3 as gates in `14_PRODUCTION_READINESS_REPORT.md` (Gate 6 — Operations).
