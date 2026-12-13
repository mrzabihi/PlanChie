# 11 — Testing Audit

> Current test coverage, missing tests, and execution results at `3909efd`.

## 1. Execution results (reproducible)

```
npx tsc -b --pretty false        → clean (exit 0)
npx vitest run                   → 72 files passed, 1 skipped; 762 tests passed, 17 skipped
npx eslint apps packages         → 0 errors (source; .next-build artifacts gitignored)
node scripts/audit-security.mjs  → passed (no secrets, no wildcard CORS, cookie flags, auth markers)
```

E2E scripts (Node, against a running dev server):
- `scripts/e2e-plan-creation.mjs` — 20/20
- `scripts/e2e-group-creation.mjs` — 9/9
- `scripts/e2e-invite.mjs` — invitation cards
- `scripts/e2e-discount.mjs` — 13/13
- `scripts/e2e-discount-ui.mjs` — 3/3
- `scripts/e2e-admin.mjs` — 77/77

## 2. Coverage by area (test files)

| Area | Files | Notes |
|---|---|---|
| plan | 7 | lifecycle, disclosure, routing, access |
| magazine | 7 | articles, leagues, showcase, export |
| discovery | 5 | filters, privacy, rows |
| invite | 4 | cards, grants, password |
| admin | 3 | auth, RBAC, provisioning |
| discount | 2 | host scoping, redemption idempotency |
| auth | 2 | OTP, crypto |
| check-in | 2 | QR credential, race |
| commerce/order | 1 | order domain |
| others | ~20 | passport, reputation, notification, jalali, etc. |

## 3. Missing tests (gaps)

| ID | Missing test | Severity | Maps to |
|---|---|---|---|
| TEST-1 | TOTP replay rejected | HIGH | S01 |
| TEST-2 | Recovery code single-use | HIGH | S02 |
| TEST-3 | Step-up required for sensitive action | HIGH | S03 |
| TEST-4 | CSRF/Origin rejected on admin mutation | HIGH | S04 |
| TEST-5 | Login lockout after N failures | HIGH | S05 |
| TEST-6 | Concurrent purchase/redemption/check-in | HIGH | PERF-4 |
| TEST-7 | SW never caches `/api/` | LOW | FE-3 |
| TEST-8 | Client component cannot import core barrel | MEDIUM | FE-4 |
| TEST-9 | Private location never leaks before reveal (E2E) | MEDIUM | exists unit; add E2E |
| TEST-10 | Admin privilege escalation blocked (E2E) | MEDIUM | exists unit; add E2E |

## 4. Strengths

1. **762 unit tests** with real domain coverage.
2. **E2E scripts** for the critical journeys (plans, groups, invites, discount, admin).
3. **DB-invariant tests** run in CI against real Postgres.
4. **Regression tests** accompany fixed bugs (e.g. discount idempotency, showcase ghost rows).

## 5. Recommendations

1. Add TEST-1…TEST-5 with the Track 1 security tasks (each task ships its test).
2. Add TEST-6 concurrency harness for money paths.
3. Add TEST-7/TEST-8 as cheap static/unit guards.
4. Promote TEST-9/TEST-10 to E2E.
5. Add coverage reporting to CI (informational, not a gate initially).

## 6. Note

Coverage percentage is **not** reported as a quality score — a single untested money path is a
blocker regardless of the overall number.
