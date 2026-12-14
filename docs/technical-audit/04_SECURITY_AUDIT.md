# 04 — Security Audit

> Framework: OWASP ASVS 5.0 (testable requirements), OWASP Top 10 – 2025, OWASP API Security
> Top 10. Each finding has an ID, severity, evidence, impact, and remediation. Severity is not
> inflated; a serious issue is not downgraded because exploitation is inconvenient.
>
> **Scope:** repository at `3909efd`. No production system was touched. No secret value is
> printed anywhere in this report.

## Summary

| Severity | Count |
|---|---|
| CRITICAL | 0 |
| HIGH | 4 |
| MEDIUM | 6 |
| LOW | 5 |
| INFORMATIONAL | 4 |

The platform has a **strong baseline**: no hardcoded secrets, no wildcard CORS, secure cookie
flags, server-side authorization on every protected route, IDOR guards on host-scoped usecases,
and a separate admin trust boundary. The HIGH findings are concentrated in **admin
authentication hardening** (MFA replay, recovery, step-up, CSRF) — exactly the area the admin
directive targets.

---

## HIGH findings

### SEC-H1 — TOTP codes are replayable within the acceptance window
- **Component:** `packages/core/src/admin/totp.ts` (`totpVerify`), `auth.usecase.ts` (`loginAdmin`).
- **Evidence:** `totpVerify` accepts any code within ±1 step (90s). There is no record of the
  last accepted step, so the same 6-digit code can be replayed for up to ~90 seconds — enough
  for a shoulder-surfed or intercepted code to be reused.
- **Impact:** weakens the second factor; a captured code is reusable.
- **Remediation:** store `last_totp_step` per admin; reject any step ≤ last accepted step
  (atomic compare-and-set). → **Task S01**.

### SEC-H2 — No recovery path for a lost MFA device
- **Component:** `packages/core/src/admin/**` (no recovery codes).
- **Evidence:** grep for `recovery` in `packages/core/src/admin` returns nothing. An admin who
  loses their authenticator is permanently locked out (only a DB edit recovers them).
- **Impact:** availability + operational risk; violates "missing recovery path" release gate.
- **Remediation:** 10 single-use recovery codes (hashed at rest), regenerate, revoke sessions
  on use. → **Task S02**.

### SEC-H3 — No step-up re-authentication for sensitive actions
- **Component:** admin mutation routes (`/api/staff/*`, future refund/settle/flag routes).
- **Evidence:** a session created at login authorizes every action for its full 12h lifetime;
  there is no "re-authenticate within N minutes for money/permission changes" gate.
- **Impact:** a hijacked session can perform the most sensitive operations without the password
  or a fresh TOTP.
- **Remediation:** step-up token (re-verify password+TOTP) required for maker-checker actions,
  valid ~5 min. → **Task S03**.

### SEC-H4 — No CSRF / Origin enforcement on admin mutations
- **Component:** all `apps/admin/src/app/api/**` POST handlers.
- **Evidence:** handlers read `request.json()` and act; none check `Origin`/`Referer` or a CSRF
  token. `sameSite: "strict"` on the cookie mitigates classic CSRF, but there is no defense in
  depth and no protection if the cookie policy is ever relaxed or a same-site subdomain is
  compromised.
- **Impact:** defense-in-depth gap on the highest-value surface.
- **Remediation:** reject state-changing requests whose `Origin` is not the admin origin; add a
  double-submit CSRF token. → **Task S04**.

---

## MEDIUM findings

### SEC-M1 — No login rate-limit or account lockout
- **Evidence:** `loginAdmin` has no attempt counter; `apps/admin/src/app/api/auth/login/route.ts`
  calls it directly. A valid-format dummy hash equalizes timing (good) but nothing throttles
  brute force.
- **Remediation:** per-username + per-IP exponential backoff and lockout. → **Task S05**.

### SEC-M2 — Admin session TTL is long (12h absolute / 30m idle)
- **Evidence:** `session.usecase.ts` `ADMIN_SESSION_TTL_MS = 12h`.
- **Remediation:** 8h absolute / 15m idle for admin. → **Task S06**.

### SEC-M3 — Password minimum is 10 chars (ASVS 5.0 wants 15 for single-factor; MFA present)
- **Evidence:** `password.ts` `MIN_PASSWORD_LENGTH = 10`.
- **Note:** with mandatory TOTP, 10 is defensible, but the directive asks for ASVS 5.0 alignment.
- **Remediation:** raise to 15, drop composition rules, add a breach-list hook. → **Task S07**.

### SEC-M4 — Password hashing is scrypt, not Argon2id
- **Evidence:** `password.ts` uses scrypt N=16384,r=8,p=1. scrypt is acceptable per OWASP, but
  Argon2id is preferred.
- **Remediation:** document the scrypt choice in an ADR with a benchmark, or add an Argon2id
  path with transparent rehash-on-login. → **Task S08**.

### SEC-M5 — Admin login route has no request-size / content-type guard
- **Evidence:** `await req.json()` with no body-size cap; a huge body is parsed before validation.
- **Remediation:** cap body size and require `application/json`. → folded into S04/S05.

### SEC-M6 — `evil.com`/`x.io` appear in source (test fixtures only)
- **Evidence:** `apps/web/src/lib/config/redirect.test.ts` — these are **open-redirect
  regression tests** proving `safeNextPath` rejects them. **Not a vulnerability**; recorded so a
  future scanner does not re-flag it.

---

## LOW findings

- **SEC-L1** — `X-Frame-Options`/CSP `frame-ancestors` not set on admin (clickjacking). Add CSP.
- **SEC-L2** — No `Strict-Transport-Security` header configured (TLS not yet deployed).
- **SEC-L3** — `Permissions-Policy` allows `camera=(self)` globally; scope to the scanner route.
- **SEC-L4** — Service worker never caches `/api/` (good) but there is no explicit test asserting
  it; add a regression test.
- **SEC-L5** — `audit:security` script checks a fixed pattern set; it does not scan git history.
  Add a history secret scan to CI.

## INFORMATIONAL

- **SEC-I1** — No secrets tracked in git (`git ls-files | grep .env` → none but `.env.example`).
- **SEC-I2** — No wildcard CORS (`audit:security` passes).
- **SEC-I3** — Cookie flags secure: `httpOnly`, `secure` in prod, `sameSite: strict`, `__Host-`
  prefix in prod.
- **SEC-I4** — Every non-public API route has an auth marker (`audit:security` passes).

---

## What is already correct (do not regress)

1. **Server-side authorization everywhere** — `getCurrentUser`/`getCurrentAdmin` + permission
   checks in route handlers; page guards redirect, never render empty.
2. **IDOR prevention** — host-scoped usecases (`assertPlanHost`) return 404 on foreign ids,
   403 on non-host; admin bypass is explicit.
3. **Separate admin trust boundary** — own origin, own cookie, own session store, own RBAC.
4. **No fabricated payment** — R5 gate: paid plans stay draft; no checkout→webhook path.
5. **Timing-equalized login** — unknown username still runs a full scrypt.
6. **Append-only security events** — `admin_security_event` records login/mfa/password events.
7. **Open-redirect protection** — `safeNextPath` rejects absolute/protocol-relative targets.
8. **No secrets in source** — verified by `audit:security` + manual `git ls-files` scan.
