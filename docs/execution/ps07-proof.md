# PS07 — یک یادگاری را امن به اشتراک بگذارم

> **نقش:** عضو · **هدف:** یک یادگاری را امن به اشتراک بگذارم
> **وقتی:** یک تجربه خصوصی و یک عمومی دارم
> **آنگاه:** تنها همان کارت پالایش‌شده قابل دیدن باشد؛ داده دعوت، تولد، QR و نشانی دقیق حذف و لینک باطل رد شود
> **بررسی‌ها:** `security`, `ui`

## What was built

- **Schema + migration** — `packages/db/src/schema/passport.ts` (`passportShare`
  table) and `packages/db/migrations/0049_passport_share.sql` (journal idx 49):
  - `token_hash` unique — the raw token is never stored, only its SHA-256.
  - `allowlist` (jsonb) + `card` (jsonb) — the redacted snapshot.
  - `revoked_at`, `expires_at`, `created_at`; FKs to `user` and `plan` with
    `ON DELETE cascade`; indexes on `user_id` and `plan_id`.
- **Dev store** — `packages/core/src/passport/share.dev-store.ts` (new):
  in-memory mirror on `globalThis.__planchieShareDevStore` with
  `devInsertShare`, `devFindShareByTokenHash`, `devListSharesForUser`,
  `devRevokeShare`, `devResetShareStore`.
- **Usecase** — `packages/core/src/passport/share.usecase.ts` (new):
  - `SHARE_ALLOWLIST_FIELDS` = `title, world, date, city, venue, stamp,
    displayName` — the ONLY fields a card may ever contain.
  - `SHARE_FORBIDDEN_FIELDS` = `invite, inviteToken, birthDate, birthFa,
    birthEn, qr, qrCode, exactAddress, addressExact, phone, email, nationalId,
    nationalIdEnc` — never read from the source at all.
  - `buildShareCard(source, allowlist)` — copies only allowlisted fields; a
    **private plan never exposes location** (city/venue) even if allowlisted;
    the exact address is not part of the card shape.
  - `previewPassportShare` — redacted preview without creating a link.
  - `createPassportShare` — requires ownership (a stamp for the plan); generates
    a 32-byte token, stores only `sha256(token)`, returns the raw token ONCE.
  - `getPublicShare(token)` — returns ONLY the redacted card; a revoked,
    expired, or unknown token returns `null` (same generic state — never
    reveals whether the token existed).
  - `revokePassportShare({ userId, shareId })` — owner-scoped; a foreign share
    id is a 404 (no IDOR).
  - `listPassportShares(userId)` — owner-scoped; never includes the token.
  - Exported from `packages/core/src/passport/index.ts`.
- **API** — `apps/web/src/app/api/passport/shares/route.ts` (new):
  - `GET` — owner-scoped list (401 when unauthenticated).
  - `POST` — `{ planId, allowlist?, expiresAt?, dryRun? }`; `dryRun: true`
    returns the preview; otherwise creates the link and returns
    `{ share, token, path }`. Rate-limited (30/min) → 429 «کمی صبر کن و دوباره
    تلاش کن»; zod 422; `AppError` mapped; `Cache-Control: private, no-store`.
  - `DELETE` — `{ shareId }` revokes; owner-scoped; same rate limit/error map.
- **Public share page** — `apps/web/src/app/share/[token]/page.tsx` (new,
  outside the `(product)` group so it renders with the bare shell):
  - `force-dynamic` (a link can be revoked at any moment, never cached);
    `robots: noindex, nofollow`.
  - Renders ONLY the redacted card snapshot; a revoked/expired/unknown token
    shows the same generic «این یادگاری در دسترس نیست» state.
  - Styles in `apps/web/src/app/share/[token]/share.css`.
- **UI** — `apps/web/src/components/passport/share-manager.tsx` (new) wired
  into `apps/web/src/app/(product)/passport/page.tsx`:
  - Per-experience allowlist checkboxes, «پیش‌نمایش کارت», «ساختن لینک»
    (the raw link is shown once), and «ابطال لینک» for active links.
  - Styles appended to `apps/web/src/app/(product)/passport/passport.css`.
- **Tests** — `packages/core/src/passport/share.test.ts` (11 tests):
  raw token never stored (only hash); only allowlisted fields appear; no
  forbidden sensitive fields (invite, birth, QR, exact address, phone, email,
  national id); a private plan never exposes location; revoking rejects the
  link immediately; revocation is owner-scoped (no IDOR); an expired link is
  rejected; ownership required; preview creates no link; list is owner-scoped
  and never exposes the token; unknown allowlist entries are ignored.
- **DB invariant tests** — `packages/db/src/invariants.integration.test.ts`
  (3 new PS07 cases): `token_hash` unique; unknown user FK rejected; deleting
  the owner cascades to `passport_share`.

## Verification

- `npx tsc -b` — clean.
- `npx vitest run packages/core/src/passport/` — 11 files, 117 passed
  (including the 11 new PS07 tests).
- `npx eslint` on the changed files — 0 errors, 0 warnings.
- `node scripts/audit-ui-text.mjs` — **466** (unchanged; new files add zero).
- `node scripts/audit-security.mjs` — passed (only the 4 pre-existing geo
  routes flagged).
- Full suite, gate, and production builds recorded in the progress row.

## Notes

- The raw token is returned once at creation and never persisted; only its
  SHA-256 is stored, so a database leak cannot reconstruct a live link.
- A revoked or expired link and an unknown token produce the same generic
  response — no oracle for token existence.
- The share page is outside the product shell and is `noindex`.

## Independent review

Pending — `review: "pending"`, `reviewer: ""`. An independent security review
of the allowlist/redaction contract, token handling, revocation, and the
public share page is still required; automated tests do not replace it.
