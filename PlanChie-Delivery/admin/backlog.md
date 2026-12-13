# PlanChie — Master Task Backlog

> Single enumerated source of truth for every task derived from the owner's directives.
> Each task has an ID, a status, and a commit reference. Status values:
> `TODO` · `IN_PROGRESS` · `DONE` · `BLOCKED` (external dependency) · `DEFERRED` (needs owner decision).
>
> **Execution rule (owner, 2026-12-13):** audit first, report, then remediate in stages;
> commit to GitHub after each completed task. No task is `DONE` without implementation +
> real service connection + passing test + inspectable evidence.

---

## How to read this list

- **Track 0 — Audit** is executed first (owner: "ابتدا اجازه بده SIMO CLI فقط بررسی کند و گزارش بدهد").
- **Track 1 — Critical security remediation** follows the audit findings, highest severity first.
- **Track 2 — Admin panel phases** is the `PlanChie-Admin-SIMO.md` work order (8 phases).
- **Track 3 — Event engine remainder** is the buildable-now tail of the event-engine directive.
- **Track 4 — Permanent engineering standard** turns the audit into a durable rulebook.

Total tasks: **58** (16 audit + 8 security + 22 admin + 3 event + 9 standard).

---

## Track 0 — Technical Audit (16 tasks) — EXECUTE FIRST

| ID | Task | Status | Evidence |
|---|---|---|---|
| A01 | System inventory (frontend, backend, DB, infra, deps, integrations, jobs, storage, PWA, admin, magazine) | DONE | `docs/technical-audit/01_SYSTEM_INVENTORY.md` |
| A02 | Architecture audit (modules, boundaries, coupling, dependency direction) | DONE | `02_ARCHITECTURE_AUDIT.md` |
| A03 | Database audit (schema, constraints, indexes, migrations, transactions, concurrency) | DONE | `03_DATABASE_AUDIT.md` |
| A04 | Security audit (OWASP ASVS 5.0 / Top 10 2025 / API Top 10) | DONE | `04_SECURITY_AUDIT.md` |
| A05 | Auth & permission audit (sessions, MFA, RBAC, IDOR/BOLA, field-level) | DONE | `05_AUTH_AND_PERMISSION_AUDIT.md` |
| A06 | API audit (endpoint inventory, validation, error handling, rate limits) | DONE | `06_API_AUDIT.md` |
| A07 | Frontend & PWA audit (structure, caching, RTL, a11y, SW security) | DONE | `07_FRONTEND_AND_PWA_AUDIT.md` |
| A08 | Vector & AI audit (embeddings, retrieval authz, LLM/agent security) | DONE | `08_VECTOR_AND_AI_AUDIT.md` |
| A09 | Infrastructure audit (envs, deployment, CI/CD, TLS, containers) | DONE | `09_INFRASTRUCTURE_AUDIT.md` |
| A10 | Performance audit (DB queries, frontend metrics, backend latency) | DONE | `10_PERFORMANCE_AUDIT.md` |
| A11 | Testing audit (coverage, missing tests, execution results) | DONE | `11_TESTING_AUDIT.md` |
| A12 | Backup & recovery audit (RPO/RTO, restore testing) | DONE | `12_BACKUP_AND_RECOVERY_AUDIT.md` |
| A13 | Technical debt inventory (impact + remediation) | DONE | `13_TECHNICAL_DEBT.md` |
| A14 | Production readiness report (7 gates, PASS/FAIL/PARTIAL/UNVERIFIED) | DONE | `14_PRODUCTION_READINESS_REPORT.md` |
| A15 | Remediation roadmap (prioritized) | DONE | `15_REMEDIATION_ROADMAP.md` |
| A16 | Executive summary (CTO-level) | DONE | `00_EXECUTIVE_SUMMARY.md` |

---

## Track 1 — Critical Security Remediation (8 tasks)

Derived from the audit; each is a real code change with tests. Ordered by severity.

| ID | Task | Severity | Status | Evidence |
|---|---|---|---|---|
| S01 | TOTP replay protection (atomic last-used-step counter; reject reuse within window) | HIGH | TODO | unit test + migration |
| S02 | Recovery codes (10 single-use, hashed, regenerate, revoke sessions on use) | HIGH | TODO | unit test + UI |
| S03 | Step-up authorization for sensitive actions (re-auth within N minutes) | HIGH | TODO | unit test + guard |
| S04 | CSRF + Origin/Referer enforcement on admin mutations | HIGH | TODO | unit test + middleware |
| S05 | Login rate-limit + account lockout (per-username + per-IP, exponential) | HIGH | TODO | unit test |
| S06 | Session TTL tightening (15m idle / 8h absolute) + rotation on privilege change | MEDIUM | TODO | unit test |
| S07 | Password policy to ASVS 5.0 (min 15, no composition rules, breach-list hook) | MEDIUM | TODO | unit test |
| S08 | Argon2id migration path (or documented scrypt justification + params benchmark) | MEDIUM | TODO | ADR + test |

---

## Track 2 — Admin Panel Phases (22 tasks) — `PlanChie-Admin-SIMO.md`

| ID | Phase | Task | Status | Evidence |
|---|---|---|---|---|
| P0.1 | 0 | Inventory + delivery docs (`PlanChie-Delivery/admin/`) | TODO | this folder |
| P0.2 | 0 | Reconcile port 3100 vs existing :3001 → ADR | TODO | `decisions.md` |
| P0.3 | 0 | Reconcile sandbox payment vs R5 gate → ADR | TODO | `decisions.md` |
| P1.1 | 1 | Admin lifecycle: provision-from-user, invite, activate, suspend, revoke | PARTIAL | existing IAM |
| P1.2 | 1 | MFA hardening (S01–S03 land here) | TODO | Track 1 |
| P1.3 | 1 | Account security page (sessions, recovery codes, MFA reset) | TODO | UI + test |
| P2.1 | 2 | Plan review commands (approve/reject/needs_revision + reason codes) | TODO | usecase + test |
| P2.2 | 2 | User suspend/restrict with reason + audit | TODO | usecase + test |
| P2.3 | 2 | Append-only admin action audit log (actor/action/target/before/after/reason/correlation) | TODO | schema + test |
| P2.4 | 2 | Maker-checker approval requests (dual-approval workflow) | TODO | usecase + test |
| P3.1 | 3 | Double-entry ledger (balanced, idempotent, reversal) | TODO | core + test |
| P3.2 | 3 | Settlement eligibility + batch (the §7 worked example) | TODO | core + test |
| P3.3 | 3 | Refund domain (idempotent, partial, ledger-linked) | TODO | core + test |
| P4.1 | 4 | Sandbox payment provider adapter (honest "not configured" when keys absent) | TODO | adapter + test |
| P4.2 | 4 | Payment reconciliation read-model | TODO | readmodel + test |
| P5.1 | 5 | Communications center (templates, send log; providers honest "not ready") | TODO | UI + test |
| P5.2 | 5 | Feature flags (read/write, maker-checker) | TODO | usecase + test |
| P5.3 | 5 | Ops center (health, queues, alerts) | TODO | readmodel |
| P6.1 | 6 | Reports U01–O07 catalogue (real data, honest money state) | TODO | readmodels + CSV |
| P6.2 | 6 | Report export (CSV/XLSX, injection-safe) | PARTIAL | existing export |
| P7.1 | 7 | 20 mandatory test scenarios (E2E) | TODO | `tests.md` |
| P7.2 | 7 | Final acceptance report + evidence | TODO | `handoff.md` |

---

## Track 3 — Event Engine Remainder (3 tasks)

| ID | Task | Status | Evidence |
|---|---|---|---|
| E01 | Multi-location model (one plan → many locations, ordered, per-location capacity) | TODO | schema + core + test |
| E02 | Age / physical policy (min age, difficulty, accessibility flags) | TODO | core + test |
| E03 | Weekday/date validation hardening (Jalali ↔ Gregorian, Tehran tz, cross-midnight) | PARTIAL | existing starts-at |

---

## Track 5 — Profile / Settings / Inbox (directive `PlanChie-Profile-SIMO.md`, 6 phases)

> Added 2026-12-13. Sequenced AFTER Track 1 security per the owner's own rule
> ("resolve every Critical and High before adding features"). Full spec in
> `PlanChie-Delivery/PlanChie-Profile-SIMO.md`; delivery report → `PlanChie-Delivery/profile/`.

| ID | Phase | Task | Status |
|---|---|---|---|
| PR0.1 | 0 | Reproduce /profile, /profile#identity, /settings; before screenshots; 3-role review (PM/Design/Marketing) | TODO |
| PR0.2 | 0 | Field table (name, use, required, visibility, validation, completion weight, help, consumer) | TODO |
| PR1.1 | 1 | Username model + migration: canonical unique index, 7–30 chars, reserved names, legacy dry-run | TODO |
| PR1.2 | 1 | Completion contract (completedCount/requiredCount/percent/isComplete/missingFields) server-side | TODO |
| PR2.1 | 2 | Identity card + section cards (summary/edit/add/continue) + /profile#identity deep link | TODO |
| PR2.2 | 2 | Completion bar → circular "پروفایل شما تکمیل است" badge | TODO |
| PR2.3 | 2 | Field-level deep link (/profile?field=…#identity) with focus + scroll | TODO |
| PR3.1 | 3 | Photo upload (PNG/JPG < 1,000,000 bytes, crop, 96/256/512, EXIF strip, private) | TODO |
| PR3.2 | 3 | Avatar vs photo independent (avatarId/uploadedPhotoId/activeImageSource) + sync to header/passport | TODO |
| PR4.1 | 4 | Unified inbox (notifications + messages tabs, unread counters, mark read) | TODO |
| PR4.2 | 4 | /settings sections (security, sessions, privacy, notifications, language, a11y, data) | TODO |
| PR4.3 | 4 | Admin username rename (user.username.rename + rename_short, MFA step-up, audit) | TODO |
| PR5.1 | 5 | Tests: 13 acceptance scenarios + browser QA at 320/375/430/768/1024/1440, 2 themes, PWA | TODO |
| PR5.2 | 5 | Delivery report with before/after, Verified/Failed/Blocked/Not Run per requirement | TODO |

## Track 4 — Permanent Engineering Standard (9 tasks)

Turns the audit into a durable rulebook so every future AI/human change follows it.

| ID | Task | Status | Evidence |
|---|---|---|---|
| G01 | `docs/engineering/CONSTITUTION.md` update with audit rules (already exists; extend) | PARTIAL | doc |
| G02 | `SECURITY.md` (threat model + controls + reporting) | TODO | doc |
| G03 | `DATABASE.md` (schema, invariants, migration policy) | TODO | doc |
| G04 | `API.md` (endpoint catalogue + contracts) | TODO | doc |
| G05 | `AUTHENTICATION.md` + `AUTHORIZATION.md` | TODO | doc |
| G06 | `DEPLOYMENT.md` + `ENVIRONMENT_VARIABLES.md` + `BACKUP_AND_RECOVERY.md` | TODO | doc |
| G07 | `MONITORING.md` + `INCIDENT_RESPONSE.md` + `RUNBOOKS/` | TODO | doc |
| G08 | `THIRD_PARTY_SERVICES.md` + `DATA_PRIVACY.md` | TODO | doc |
| G09 | `PRODUCTION_READINESS_REPORT.md` (final gate sign-off) | TODO | doc |

---

## Commit log (one commit per completed task)

| Commit | Task(s) | Note |
|---|---|---|
| `3909efd` | baseline | event engine + discount/donation/badges + admin shell checkpoint |
