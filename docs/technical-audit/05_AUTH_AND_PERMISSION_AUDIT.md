# 05 — Authentication & Permission Audit

> Evidence-based review of authentication, sessions, tokens, authorization, roles and
> access-control tests. References OWASP ASVS 5.0 chapters V2 (Authentication), V3 (Session),
> V4 (Access Control), and OWASP Authorization guidance.

## 1. Public platform authentication (participants)

| Control | State | Evidence |
|---|---|---|
| Method | Phone OTP | `packages/core/src/auth/otp.usecase.ts` |
| OTP expiry | Yes | `otpChallenge` table + usecase |
| OTP attempt limit | Yes | `otp.usecase.ts` |
| OTP request throttle | Yes | `otp.usecase.ts` |
| OTP replay prevention | Yes (single-use challenge) | `otpChallenge` consumed on verify |
| Account enumeration | Mitigated (uniform response) | `otp.usecase.ts` |
| Session cookie | Opaque token, SHA-256 stored | `auth/session.usecase.ts` |
| Cookie flags | httpOnly, secure(prod), sameSite | `apps/web/src/lib/auth/*` |
| Session rotation on credential change | Yes | `session.usecase.ts` |

**Verdict:** public auth is sound. No HIGH findings.

## 2. Admin authentication (privileged)

| Control | State | Evidence |
|---|---|---|
| Method | Username + password + TOTP | `packages/core/src/admin/auth.usecase.ts` |
| Password hashing | scrypt N=16384,r=8,p=1, per-password salt, constant-time verify | `password.ts` |
| Timing equalization | Yes (dummy hash for unknown user) | `auth.usecase.ts:44` |
| MFA | TOTP RFC 6238, 6 digits, 30s, ±1 window | `totp.ts` |
| MFA replay protection | **NO** | `totpVerify` has no step counter → **SEC-H1** |
| Recovery codes | **NO** | grep `recovery` → none → **SEC-H2** |
| Step-up re-auth | **NO** | no re-auth gate → **SEC-H3** |
| CSRF/Origin on mutations | **NO** | handlers don't check Origin → **SEC-H4** |
| Login rate-limit / lockout | **NO** | `loginAdmin` has no counter → **SEC-M1** |
| Session TTL | 12h absolute / 30m idle | `session.usecase.ts:23` → **SEC-M2** |
| Session rotation on privilege change | Yes | `completeAdminSetup` revokes all |
| Separate cookie/store from public | Yes | `cookies.ts`, `adminSession` table |
| `__Host-` prefix in prod | Yes | `cookies.ts:13` |
| Security event log | Yes | `admin_security_event` |
| Bootstrap fail-closed in prod | Yes | `bootstrapAdmin` throws if secret missing |

**Verdict:** strong foundation; the HIGH findings are the hardening gaps the admin directive
explicitly requires (MFA replay, recovery, step-up, CSRF).

## 3. Authorization model

### 3.1 Public platform
- Single `user.role === "admin"` for platform-admin actions; otherwise **ownership** checks.
- Host-scoped usecases: `assertPlanHost` → 404 foreign plan, 403 non-host, explicit admin bypass.
- Evidence: `packages/core/src/discount/discount.usecase.ts`, `plan/*.usecase.ts`.

### 3.2 Admin panel (RBAC + overrides)
- **Roles:** `super_admin, finance_officer, content_editor, support_agent, viewer`.
- **Permissions:** 30 fine-grained keys (`admin.account.read` … `admin.logs.read`).
- **Overrides:** per-admin grant/revoke on top of roles (`effectivePermissions`).
- **Maker-checker:** 6 permissions flagged dual-approval (`MAKER_CHECKER_PERMISSIONS`).
- **Deny by default:** `can()` never honors a wildcard a role doesn't list; `super_admin` is the
  only all-permission role.
- Evidence: `packages/core/src/admin/permissions.ts`.

### 3.3 Object-level authorization (IDOR/BOLA)
- Admin staff routes verify the actor's permission **and** the target via the bridge
  (`/api/internal/admin/users`), never trusting a client-supplied id.
- Evidence: `apps/admin/src/app/api/staff/provision/route.ts:100`.

### 3.4 Field-level authorization
- Private plan location is gated by `disclosure.ts` (reveal timing + registration check).
- Evidence: `packages/core/src/plan/disclosure.ts`, `access-disclosure.test.ts`.

## 4. Access-control test coverage

| Test | Exists | Evidence |
|---|---|---|
| Host cannot read/modify foreign plan | Yes | `discount.usecase.test.ts` (403/404) |
| Admin bypass is explicit | Yes | `discount.usecase.test.ts` |
| Non-host cannot list/create codes | Yes | `discount.usecase.test.ts` |
| Private location not leaked before reveal | Yes | `access-disclosure.test.ts` |
| Admin permission matrix | Yes | `admin.test.ts` |
| Privilege escalation blocked (role grant) | Yes | `staff/provision` route guards |
| TOTP replay rejected | **NO** | → add with S01 |
| Recovery code single-use | **NO** | → add with S02 |
| Step-up required for sensitive action | **NO** | → add with S03 |
| CSRF/Origin rejected | **NO** | → add with S04 |
| Login lockout after N failures | **NO** | → add with S05 |

## 5. Recommendations (mapped to tasks)

1. **S01** TOTP replay protection (atomic step counter).
2. **S02** Recovery codes (10, hashed, single-use, regenerate).
3. **S03** Step-up authorization for maker-checker actions.
4. **S04** CSRF + Origin enforcement on admin mutations.
5. **S05** Login rate-limit + lockout.
6. **S06** Session TTL tightening (8h/15m).
7. **S07** Password policy to ASVS 5.0 (min 15).
8. **S08** Argon2id path or documented scrypt ADR.

## 6. What must not regress

- Separate admin cookie/store/origin.
- Timing-equalized login.
- Fail-closed bootstrap in production.
- Deny-by-default RBAC with explicit overrides.
- Host-scoped 404/403 semantics.
- Disclosure-gated private location.
