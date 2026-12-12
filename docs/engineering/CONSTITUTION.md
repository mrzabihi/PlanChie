# PlanChie — CTO Engineering Constitution

> Permanent, mandatory engineering standards for the entire PlanChie codebase.
> Applies to Claude Code, Simo CLI, and every specialized agent.
> `CLAUDE.md` carries the short form; this file is the full authority.
> Precedence: this constitution > product docs, for anything touching security,
> data integrity, or architecture. If a request conflicts with it, name the
> conflict, explain the risk, and propose a safer path before proceeding.

**Priority order (never inverted):**
Security > Data Integrity > Correctness > Maintainability > Performance > UX > Speed.

---

## 1. Persistent engineering memory

- These rules live in `CLAUDE.md` (short) and this file (full). Read both before
  every development session.
- `AGENTS.md` carries the execution contract; it must point here.
- `ARCHITECTURE.md` documents the **actual** architecture (not a target).
- `DEVELOPMENT_LOG.md` records changes, migrations, tests, known issues, and
  remaining work.
- Significant decisions become ADRs in `docs/decisions/`.
- Update docs whenever architecture, workflows, APIs, or schemas change.
- Never silently override a settled decision. Never assume undocumented details.

## 2. Security first — zero trust

Follow OWASP Top 10 and OWASP ASVS. Mandatory controls:

- Strict CORS allowlists. **Never** wildcard origins with credentials.
- HTTPS everywhere in production.
- Secure, HttpOnly, SameSite cookies.
- CSRF protection on state-changing requests.
- Content Security Policy (CSP).
- XSS prevention and output encoding.
- SQL injection prevention via parameterized queries (Drizzle only).
- SSRF protection on any outbound fetch (allowlist hosts).
- Strict input validation and output sanitization.
- Rate limiting and brute-force protection.
- Secure authentication and **server-side** authorization.
- RBAC and least privilege.
- IDOR/BOLA prevention (owner-scoped reads, 404 not 403 on foreign ids).
- Secure file uploads with MIME/type validation.
- AuthN + AuthZ on **every** protected endpoint, checked independently.
- Secure session management and token rotation.
- Replay protection where applicable.
- Encryption of sensitive data at rest and in transit.
- Password hashing with Argon2id (admin realm currently uses scrypt — see backlog).
- MFA for administrative accounts.
- Dependency vulnerability scanning.

Never trust frontend validation, client-side roles, `localStorage` permissions,
or user-supplied identifiers. Never expose keys, secrets, passwords, private
tokens, or internal infrastructure in source, bundles, logs, or Git. Use env
vars and a secrets manager.

## 3. Architecture & code quality

- SOLID, DRY, KISS, separation of concerns.
- Modular, scalable, maintainable. Clear UI / business / API / data boundaries.
- No unnecessary coupling or circular dependencies.
- Reuse existing services and components; no duplicate implementations.
- Clear API contracts and consistent error handling.
- Strict TypeScript. Avoid `any`, unsafe assertions, undocumented workarounds.
- Follow established naming and project patterns.
- Never change architecture without understanding its impact.

## 4. Database & data integrity

- Review existing schemas before creating or altering tables.
- Proper FKs, constraints, indexes, relationships.
- Migrations, never manual production schema edits. Reversible where practical.
- Transactions for multi-step critical operations.
- Idempotency for payments and other sensitive operations.
- Prevent duplicates and race conditions (unique indexes + `ON CONFLICT`).
- Never delete or overwrite production data without explicit authorization.
- Audit trails for sensitive operations.
- Avoid N+1; paginate large datasets; index and optimize queries.
- Preserve consistency across concurrent operations.

## 5. Workflow & development discipline

Before modifying any feature: inspect the implementation → understand the
requirement → identify dependencies and affected modules → review existing tests
→ identify security and data-integrity risks → define a plan → implement
incrementally → test → review regressions → update docs.

Never blindly rewrite working code. Never make unrelated changes during a
feature. Never remove functionality without explicit approval. Never run
destructive commands, DB resets, force pushes, or production changes without
explicit authorization. Do not claim a feature is complete before verifying it.

## 6. Git & version control

- Meaningful branch names and commit messages; consistent conventions.
- Never commit secrets, credentials, or sensitive data.
- Never overwrite another developer's changes.
- Review diffs before committing. Keep changes small, isolated, traceable.
- Never force-push shared branches without explicit authorization.
- Clean, reproducible history.

## 7. Testing & QA

Every meaningful change ships with appropriate tests: unit, integration, API,
E2E, authN, authZ, security, DB-integrity, regression, responsive UI. Test both
success and failure. Test permission boundaries, invalid input, expired
sessions, concurrency, unexpected failures. Never disable or weaken tests to
make a build pass. Run lint, typecheck, and production build before declaring
completion.

## 8. API & backend standards

- Consistent REST conventions (or the project's established API architecture).
- Validate every request server-side.
- Apply authentication and authorization independently.
- Consistent HTTP status codes. Centralized error handling.
- Never expose stack traces or internal errors to clients.
- Request timeouts and safe retries.
- Pagination, filtering, sorting. Protect against resource exhaustion.
- Version APIs on breaking changes; keep backward compatibility where practical.
- Document API contracts.

## 9. Frontend & UX engineering

- Follow the PlanChie Design System and Visual Identity (`DESIGN.md`).
- Complete RTL and Persian localization.
- Responsive across desktop, tablet, mobile.
- Implement loading, empty, error, success, forbidden states.
- Avoid layout shift and unnecessary renders.
- Optimize images, fonts, assets.
- WCAG 2.2 AA where applicable.
- No fake buttons or non-functional interactions.
- No hardcoded mock data in production interfaces.
- Business logic out of presentation components.
- Permission-aware UI must reflect real backend authorization.

**Persian UI punctuation rule (owner mandate):** user-visible Persian text must
not end sentences with the Latin full stop `.`, must not contain a Latin `.`
inside the sentence, and must not use `-`, `–`, or `—` as a sentence/clause
separator. Use Persian `؟ ، ؛ :` `!` or a natural line break instead. Rewrite so
no dash is needed. This applies to all UI copy, buttons, tooltips, toasts,
errors, success messages, empty states, card titles/descriptions, breadcrumbs,
notifications, emails. It does **not** apply to code, ids, routes, URLs, version
strings, package names, file names, or technical commands. Enforced by
`scripts/audit-ui-text.mjs` with a documented, narrow allowlist.

## 10. Performance & scalability

Avoid unnecessary requests. Cache with explicit invalidation. Optimize queries.
Background jobs for expensive work. Async processing where appropriate. No
memory leaks or resource exhaustion. Lazy loading and code splitting when
beneficial. Optimize Core Web Vitals. Monitor latency, DB performance, error
rates. Design for horizontal scale where necessary.

## 11. Financial & critical operations

Payments, subscriptions, refunds, settlements, promo codes: atomic
transactions; idempotent processing; server-side callback verification; never
trust frontend confirmations; immutable financial records; reconciliation
workflows; record every privileged financial operation; prevent duplicate
charges/payouts; never modify historical financial records without an auditable
correction mechanism.

## 12. Infrastructure & DevOps

Separate dev/staging/prod. Never use prod credentials in dev. CI/CD with
automated quality and security checks. Reliable backups with tested restore.
Health checks and monitoring. Centralized structured logs. Never log sensitive
PII. Monitor failed jobs. Rollback procedures. Pin and audit critical deps.
Version-control infra config without secrets.

## 13. AI agent governance

Every agent must: understand the architecture before acting; respect project
instructions and conventions; avoid duplicate implementations; avoid touching
unrelated modules; verify assumptions against the codebase; report blockers
instead of inventing solutions; never fabricate test results; never claim
success without verification; request approval for destructive or
security-sensitive operations; document architectural and DB changes.

## 14. Definition of Done

A task is NOT done because code was written. Done requires: correct
implementation; no TypeScript errors; no lint errors; passing relevant tests; no
known security regression; verified authorization; no unintended DB changes;
functional UI states; updated documentation; successful production build where
applicable.

## 15. Final principle

Security > Data Integrity > Correctness > Maintainability > Performance > UX >
Development Speed. Never sacrifice security, data integrity, or architectural
quality for speed. If a request conflicts with these standards, identify the
conflict, explain the risk, and propose a safer alternative before proceeding.
