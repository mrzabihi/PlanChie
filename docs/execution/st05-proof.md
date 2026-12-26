# ST05 — secure login-method change: proof

Story: «راه ورودم را امن تغییر دهم» — with an old session and a new phone
number, the member presents a fresh identity proof and confirms the new
destination; nothing changes without both proofs, a consumed code cannot be
reused, and a change alert is recorded for the account.

## What was built

- **Pure helpers** — `packages/core/src/auth/login-method.ts`
  - `normalizeLoginIdentifier` (Iranian phone formats → E.164, emails
    lowercased, Persian/Arabic digits accepted, invalid rejected),
    `maskLoginIdentifier` (never returns the raw identifier),
    `channelForIdentifier`, `loginMethodChangedDedupeKey`.
- **Email adapter** — `packages/core/src/auth/email-adapter.ts`
  - Mirrors `sms-adapter.ts`: dev no-op, production fail-closed `NullEmailAdapter`
    so the new-email confirmation code has a real provider boundary.
- **Use-case** — `packages/core/src/auth/login-method.usecase.ts`
  - `requestLoginMethodChange(userId, input)` — requires a valid fresh-auth
    proof bound to the current account (`verifyReauthToken`), rejects the same
    identifier, rate-limits (5 per 10 min), rejects a destination owned by
    another account, and sends a single-use OTP to the NEW destination. No
    account state is mutated here.
  - `confirmLoginMethodChange(userId, input)` — re-verifies the fresh proof,
    verifies the destination OTP (single-use, max 5 attempts, 2-minute TTL),
    rebinds the identifier (dev store + Postgres), keeps the previous
    identifier hash for audit (`previous_identifier_hash`,
    `identifier_changed_at`), and records the security alert.
  - `emitSecurityAlert` — in-app notification always; external channels gated
    by notification preferences; prod path inserts `notification` +
    `notification_delivery` rows with `onConflictDoNothing()` (idempotent via
    the `(user_id, dedupe_key)` unique index). The alert never contains the
    raw identifier.
- **Dev store** — `packages/core/src/auth/dev-store.ts`
  - `devRebindUserIdentifier` rebinds the identifier hash and removes the old
    `usersByIdentifier` mapping so the previous login method stops resolving.
- **Schema + migration** — `packages/db/src/schema/identity.ts`,
  `packages/db/migrations/0042_login_method_change_st05.sql`,
  `packages/db/migrations/meta/_journal.json` (idx 42)
  - `previous_identifier_hash text`, `identifier_changed_at timestamptz`;
    idempotent (`ADD COLUMN IF NOT EXISTS`).
- **API** — `apps/web/src/app/api/account/login-method/request/route.ts`,
  `apps/web/src/app/api/account/login-method/confirm/route.ts`
  - Session-scoped (`getCurrentUser()` → 401 `UNAUTHENTICATED`), fresh-auth
    proof read from the HttpOnly `planchie_reauth` cookie, `Cache-Control:
    private, no-store`, `AppError` mapped to its HTTP status, unexpected
    failures logged and returned as 500 `INTERNAL`.
- **UI** — `apps/web/src/app/(product)/settings/login-method-panel.tsx`
  - Five-step flow (idle → prove current identity → enter new identifier →
    confirm destination code → done) with real loading/error/success states,
    wired into the «امنیت و نشست» section of `settings-client.tsx`.
  - Searchable via `settings-search.ts` («راه ورود», «تغییر شماره», «تغییر ایمیل»).

## Production-path completion (2026-12-22)

Three production gaps found in review, all closed:

- **`isSameAsCurrent`** returned `false` outside `isDevAuthMode()`, so in
  production a user could "change" their login method to the identifier they
  already had. Now async with a real DB path (select `email`/`phoneHash` from
  `user`); both call sites await it.
- **OTP consumed before the destination-uniqueness check** in the prod confirm
  path: if the destination was claimed by another account between request and
  confirm, the code was burned and the user had to re-request. Uniqueness is
  now checked BEFORE `consumedAt` is set, so the user keeps the code.
- **`emitSecurityAlert`** had a hand-rolled prod insert that ignored the user's
  notification preferences. It now calls `createNotification`, which has the
  production DB path and the same preference gating (muted category / disabled
  channel / quiet hours → delivery row `skipped`) in both modes. The direct
  `notification`/`notificationDelivery` inserts and the `devNotificationsEnabled`
  import were removed.

## Verification

- `npx tsc -b` — clean; `tsc -p apps/web` — clean.
- `npx vitest run` — **152 files, 1541 tests passed** (38 skipped).
  - `packages/core/src/auth/login-method.test.ts` — 9 tests: identifier
    normalization/masking, happy path (no mutation before confirmation, then
    rebind + old identifier stops resolving + security alert recorded),
    consumed-code replay rejected, missing/foreign fresh proof rejected, wrong
    destination code rejected with no mutation, destination already owned
    rejected, same-identifier rejected.
  - `apps/web/src/lib/settings-search.test.ts` — 9 tests (new ST05 case:
    «راه ورود» and «تغییر شماره» find the security section).
- `node scripts/audit-security.mjs` — passed.
- `node scripts/audit-ui-text.mjs` — 462 (down from 466), zero hits in changed
  files.
- `node docs/execution/gate.mjs` — exit 0.
- Production build (`apps/web`, `NEXT_DIST_DIR=.next-build`) — green, `/settings`
  and both API routes compiled.

## Independent review

Pending — `review: "pending"`, `reviewer: ""`. Automated tests do not replace
the independent security review required for auth surfaces.

## Re-review fixes (2026-12-22, second pass)

Independent review FAIL gaps closed:

- **Non-atomic OTP consume** — the prod confirm path now consumes with
  `UPDATE otp_challenge SET consumed_at = now() WHERE id = ? AND consumed_at IS
  NULL RETURNING id` and rejects when zero rows come back, so two concurrent
  confirms can never both pass the single-use check. The same atomic consume was
  applied to `packages/core/src/auth/otp.usecase.ts`.
- **Alert to the previous identifier** — `notifyPreviousIdentifier(previousEmail,
  normalized)` sends a best-effort email to the previous email address (the only
  previous identifier available in plaintext; phone is hash-only) after the
  rebind, in both dev and prod paths. Errors are swallowed so a missing provider
  never fails the change; the in-app alert remains the guaranteed record.
  `EmailMessage` gained optional `subject`/`text` for non-OTP notices.
- **Cache-Control on every response** — both login-method routes now set
  `Cache-Control: private, no-store` on the 401, success, `AppError` and 500
  responses.
- **Concurrent unique violation** — the prod rebind UPDATE is wrapped in a
  try/catch that maps Postgres `23505` to `Errors.conflict` (409) instead of a
  500.

Verification: `npx vitest run packages/core/src/auth/login-method.test.ts` → 9
passed; full suite 153 files / 1547 tests passed; `npx tsc -b` clean.

## Re-review round 2 (2026-12-22, third pass)

The re-review (`docs/execution/review-st03-st05-pr08-rereview.md`) confirmed
gaps 1, 3, 4 closed and left one then-clause obligation: the alert must reach
the PREVIOUS authorized path for a phone-based account too. Closed:

- **Phone encryption-at-rest** — new `packages/core/src/auth/phone-encryption.ts`
  (AES-256-GCM, key from `PHONE_ENC_KEY` base64, fail-closed when absent). The
  `phone_enc` column (already in the schema, never written) is now populated on
  OTP signup (`otp.usecase.ts`) and on login-method rebind
  (`login-method.usecase.ts`), and cleared when the account moves to email.
- **Alert to the previous phone** — `notifyPreviousIdentifier` now takes
  `{ email, phone }`: the previous email (if any) gets an email alert and the
  previous phone (decrypted from `phone_enc`) gets an SMS alert, both
  best-effort with errors swallowed. `SmsMessage` gained optional `text`.
- **Durable audit row** — `recordLoginMethodChangeAudit` inserts an
  `audit_log` row (`user.login_method_changed`, previous identifier hash only,
  never raw PII) so the change is permanently recorded even with no provider.
- **Tests** — `login-method.test.ts` gained «alerts the PREVIOUS phone path
  after the rebind» and «alerts the PREVIOUS email path after the rebind»
  (dev adapters now record simulated sends via `devListSentSms` /
  `devListSentEmail`, destination + hasCode only, never the code).

Verification: `npx vitest run packages/core/src/auth packages/core/src/notification`
→ 13 files, 99 tests passed; `npx tsc -b` clean.
