# ADR-0016 — Admin authentication hardening

- **Status:** Accepted (2026-12-14); **amended 2026-12-16** — D3 (mandatory TOTP),
  D4 (recovery codes in login) and D5 (TOTP step-up) are **superseded by owner
  directive**: admin sign-in is username + password only, with no MFA / Google
  Authenticator. The TOTP and recovery-code primitives remain in the codebase
  but are not wired into login or sensitive actions. All other decisions
  (scrypt, password policy, session TTL, throttle/lockout, CSRF, cookie flags)
  stand.
- **Related:** `PlanChie-Delivery/PlanChie-Admin-SIMO.md` §4, §11; `docs/engineering/CONSTITUTION.md`; ADR-0010 (security & privacy)

---

## Context

The Admin Control Center (`apps/admin`, port 3001) is a high-value surface: it
can settle money, change roles, and moderate content. Phase 1 of the admin work
order requires a hardened authentication stack — MFA, recovery, step-up, CSRF,
session management, lockout, and a password policy — each with a recorded
decision. This ADR records the decisions and the rationale so they are not
re-litigated or silently weakened.

The admin signs in with **username + password + TOTP** (not the public
platform's phone/OTP flow). This separation is deliberate: an admin credential
must never be reachable through the participant-facing OTP path.

## Decisions

### D1 — Password hashing: scrypt (self-describing)

Passwords are hashed with **scrypt** (`N=16384, r=8, p=1`, 16-byte random salt,
32-byte key) and stored self-describing as
`scrypt$N$r$p$<salt hex>$<key hex>`. Verification is constant-time
(`timingSafeEqual`). The self-describing format lets parameters be raised later
without invalidating existing hashes.

**Why scrypt and not Argon2id:** scrypt is in the Node standard library
(`node:crypto`), so it adds **no dependency** and no native-build risk on the
Windows dev environment or CI. It is an OWASP-acceptable memory-hard KDF. If a
future requirement mandates Argon2id specifically, the self-describing hash
prefix makes a transparent re-hash-on-login migration possible; that is a
separate ADR.

### D2 — Password policy: length 15, no composition rules

`MIN_PASSWORD_LENGTH = 15`. Length is the primary strength control; we do **not**
impose character-class composition rules (they push users toward predictable
patterns and are discouraged by NIST SP 800-63B / ASVS 2.1). The bootstrap
secret and the forced first-run password both honour this floor.

### D3 — MFA: TOTP (RFC 6238), mandatory, replay-protected

TOTP is mandatory for every admin. A code is accepted only if its time-step is
**strictly greater** than the last accepted step for that account
(`recordTotpStep`), which rejects replays of a still-valid code. A replayed code
is logged as a `critical` security event.

### D4 — Recovery: single-use hashed codes

Ten single-use recovery codes are generated at enrollment; only their SHA-256
hashes are stored. Using one revokes **all** existing sessions and marks the code
used. Regenerating replaces the whole set. Plaintext codes are shown once and
never stored.

### D5 — Step-up authentication for sensitive actions

Money, membership, permission, and suspension actions require a fresh TOTP
(`verifyAdminStepUp`) in addition to the session. A valid session alone is not
enough to settle or to change roles.

### D6 — Session lifetime: 8h absolute, 15m idle

An admin session expires 8 hours after creation (absolute) and is revoked after
15 minutes of inactivity (idle). Both are enforced on every
`validateAdminSession`. Sessions are stored as a hash of the token, never the
token itself.

### D7 — Login throttle + lockout

Two independent buckets guard a login: per canonical username and per client IP
hash. A bucket locks after **5 failures in 15 minutes**; the lock doubles with
each further failure, capped at **1 hour**. A successful login clears the
username bucket. A locked attempt is refused with `RATE_LIMITED` **before** the
password hash is computed, which also removes a CPU/timing abuse vector.

### D8 — CSRF: SameSite=Lax cookie + explicit Origin check

The session cookie is `HttpOnly`, `Secure` (in production), `SameSite=Lax`. On
top of that, every mutating admin request (`POST/PUT/PATCH/DELETE`) passes
`guardOrigin`: if `Origin` (or, when absent, `Referer`) is present it must match
the request host; if both are absent the request is a non-browser client (no
ambient cookie → no CSRF vector) and is allowed. A mismatch returns `403`.

### D9 — Fail-closed dev gate

Every dev-only path (in-memory store, fixed dev OTP, seeds) is behind
`isDevAuthMode()` / `isDevNoDbMode()`, which are false whenever
`NODE_ENV === "production"`. `assertNoDevAuthInProduction()` aborts startup if a
dev flag is set in production. Production safety never depends on the branch.

## Consequences

- No new runtime dependency (scrypt, TOTP, SHA-256 all from `node:crypto`).
- The throttle adds one small table (`admin_login_throttle`) with self-expiring
  rows; no cleanup job is required.
- The 15-minute idle window means an idle admin is logged out quickly — a
  deliberate usability/security trade-off for a money-touching surface.
- All decisions are covered by unit tests in
  `packages/core/src/admin/admin.test.ts` and
  `apps/admin/src/lib/admin/origin-guard.test.ts`.
