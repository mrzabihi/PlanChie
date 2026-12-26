# Changelog

All notable changes to PlanChie are documented here. Versions follow the owner's
release scheme (`PCH-V<major>.<minor>`); the first release is **PCH-V1.0**.

## PCH-V1.5 — 2026-12-26

Post-V1.4 hardening pass: rate limits, CSP, RBAC/CORS contract tests, Argon2id
admin passwords, and the Persian punctuation burn-down.

### Security

- **P0-3** visible rate limits with `Retry-After` on ticket issuance
  (30/min per user+IP) and the door scanner (120/min per scanner+IP), checked
  before body parsing and credential verification.
- **P0-1** per-request nonce Content-Security-Policy on both the web app and
  the admin panel (`'strict-dynamic'`, `frame-ancestors 'none'`,
  `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`; Neshan map
  origins and `worker-src 'self' blob:` allowed on web).
- **P1-5** RBAC route-matrix contract test: every non-public admin API route
  authenticates, every mutating route checks a permission, and the permission
  model invariants are pinned.
- **P1-6** CORS allowlist contract test: no wildcard
  `Access-Control-Allow-Origin`, cross-origin mutating API requests rejected.
- **P0-4** admin password hashing moved from scrypt to Argon2id (OWASP
  minimum `m=19456, t=2, p=1`); legacy scrypt hashes still verify and are
  re-hashed to Argon2id on the next successful login (`password_rehashed`
  security event). Adds the `argon2` dependency to `@planchie/core`.

### Copy and design tokens

- **P2-9** Persian punctuation audit burned down from 452 violations to zero
  (no Latin `.` or dash separators in user-visible Persian text); the audit
  script now fails on any new violation.
- Fixed an undefined `--color-status-success` token in the split-manager
  notice (`--color-status-safe`).

## PCH-V1.4 — 2026-12-22

The 45-story execution backlog is closed: passport experiences (PS04–PS08),
unified Persian search (SR01–SR09), security hardening (SE01–SE06), shell and
art identity (RG01–RG02), the brand-asset registry, and the production gaps
found by independent review. `node docs/execution/gate.mjs --release` reports
45/45 verified with 0 issues.

### Passport — experiences (PS04–PS08)

- **PS04** dual-role stamp with a single counter bump and idempotent finance
  record; **PS05** deferred/skip/revoke claim that preserves the memory;
  **PS06** experience index with stable order, dedupe, global totals and URL
  filters; **PS07** secure shareable keepsake with allowlist, redaction and
  revocation; **PS08** list-view fallback and render-error boundary for records.

### Search — unified Persian search (SR01–SR09)

- Home search entry with scroll restore and a responsive search surface (SR01);
  unified Persian search pipeline, `/api/search`, did-you-mean suggestion (SR02);
  stale-result guard with abort, composition and Enter dedupe (SR03); typed
  results for plans, channels and topics with signed cursors (SR04);
  destination-timezone discovery with date/hour/destination filters (SR05);
  immediate privacy flip for live plans (SR06); keyboard-only search with live
  announcements (SR07); distinct error, empty and rate-limited states (SR08);
  stable tie-breaker, viewer-bound cursor and continuous pagination (SR09).

### Security (SE01–SE06)

- Horizontal and vertical access control enforced (SE01); secret-leak scanner
  across git range, build output and public files (SE02); strict photo decode
  gate rejecting corrupt, forged and bomb uploads (SE03); logout isolation —
  no private cache, bfcache guard, session epoch (SE04); visible rate limits
  with `Retry-After` on search, OTP, invite and upload (SE05); reversible
  upgrade with conflict report, dedupe log and restore drill (SE06).

### Shell, art identity and brand assets (RG01–RG02)

- Contract test for the five-position glass bottom nav, collapsible sidebar,
  home search and splash (RG01); stable plan identity across discovery,
  passport and memory via a server-side sticker resolver (RG02); `brand_asset`
  registry with migration 0050, manifest and sync script.

### Production gaps closed after independent review

- **ST03** `runDueReminders` production caller wired into the `CRON_SECRET`
  cron route (one tick queues due reminders and drains deliveries).
- **ST05** phone encryption at rest (AES-256-GCM, `PHONE_ENC_KEY`), security
  alert to the previous phone/email path, durable `audit_log` row.
- **ST04** session refresh/revocation policy; **PR08** version sync on partial
  save; **RG02** home live rail wrapped in `withPlanArtList`.
- Independent review verdicts recorded in `docs/execution/review-*.md`; all 45
  stories verified (`owner: simo`, `reviewer: independent-review-agent`).

## PCH-V1.3 — 2026-12-14

Security & governance completion, financial-integrity audit, the «با چه کسانی»
people picker, and a Kashi design-system audit.

### Plan creation — «با چه کسانی» people picker (gap G2)

- Search real, active accounts by @handle or display name and add multiple
  co-organizers with a per-person role (هم‌میزبان / دستیار / حامی); change a role
  or remove one. Host-only, server-enforced authorization — the plan id in the
  URL is never trusted alone. New `plan_collaborator` table (migration 0037),
  `searchPeople`/`addCollaborator`/`setCollaboratorRole`/`removeCollaborator`
  usecases, `/api/people/search` + `/api/plans/[id]/collaborators` routes, and a
  `PeoplePicker` in wizard step 3. 14 tests.

### Phase 4 — Security & Governance

- **Fixed a silent fake success**: the maker-checker dispatcher returned
  `applied: true` for `order.refund`, `finance.refund`, `finance.settle`,
  `account.role.assign`, and `flag.write` while doing nothing. These now fail
  closed (`NOT_IMPLEMENTED`) — a financial/privilege operation that did nothing
  must never report success. Extracted to `approval-dispatch.ts` with 7 tests.
- **CSRF on setup**: `/api/setup/begin` was a state-mutating GET (mints a TOTP
  secret); now POST + origin guard.
- Audit confirmed already-solid: distinct-admin maker-checker + permission check,
  TOTP replay protection (atomic step advance), step-up, login throttle/lockout,
  timing-safe service-token bridge, owner-scoped ticket/plan reads, host-only
  plan PATCH, CSRF on every mutating admin route.

### Phase 5 — Financial Integrity

- Audited the double-entry ledger and settlement domain end to end: balanced
  per currency, integer Rial, immutable journal, deferred balance trigger +
  immutability triggers, unique-reference idempotency, settlement
  eligibility/refund/reserve math, and the spec §7 contract example. Added a
  concurrent-post idempotency test. Report: `docs/engineering/phase-5-financial-integrity.md`.
- **Honestly missing** (documented, not fabricated): no payment provider, no
  order/refund/settlement usecase, no reconciliation job. The ledger is
  production-grade; the money pipeline around it is not built.

### Kashi design-system audit

- Fixed four real token defects: `--color-focus` (referenced 21× but undefined —
  focus rings could fail to render), `--space-10`, `--radius-full`, and
  `--color-text-subtle` (3.73:1 → 5.43:1, now WCAG AA). Deliberately did **not**
  adopt Kashi's tilework ornament, palette, or typefaces — they would replace
  PlanChie's protected identity. Report: `docs/design/kashi-design-system-audit.md`.

## PCH-V1.2 — 2026-12-14

### «گذرنامهٔ تجربه‌های من» — rebuilt story page

- `/passport/story` is now a complete, shareable passport page built on the
  owner's REAL data: identity (name, handle, city, membership date), real counts
  (completed experiences, created plans), and the owner's real recorded
  experiences (demo stamp excluded), each enriched with its plan's real title,
  venue/address-band, and start date. No fabricated counts, places, or
  experiences; no national id, phone, email, exact address, QR, or invite token.
- A 1080×1920 (9:16) canvas card whose preview equals the export: cream paper +
  grain, deep-green cover band with gold hairline and inner frame, gold corner
  ornaments, brand pin + «پلن‌چیه؟», a framed portrait (real photo / initials /
  honest initial fallback), the «آماده به کار» blue-ink stamp, real stats, and a
  real-experience list with consistent line-glyph world seals.
- Three templates (classic / paper / night) and three toggles (location, stats,
  experiences) that redraw live; an honest empty state when there are no real
  experiences yet.
- Download → `planchie-passport-story.png` (real 1080×1920 PNG); Web Share API
  with a download fallback; loading skeleton, error and success states; mobile
  preview capped at `min(320px, 78vw)` with no overflow, desktop preview 460px.

## PCH-V1.1 — 2026-12-14

Admin completion (Phases 1–3), experience story sharing, landing principles, and
confidential-plan access gating.

### Admin panel — Phases 1–3

- **Phase 1 — auth hardening**: login throttle + lockout, CSRF, session TTL,
  password policy; fixed the admin login 500.
- **Phase 2 — plan review, user suspend, audit**: inline plan review
  (approve / request revision / reject) gated by `admin.plan.moderate`; user
  suspend/reactivate through maker-checker (two-person rule, 24h TTL, distinct
  maker/checker) with the real effect wired via the web bridge; append-only
  admin action audit log + `/audit` page (ADR-0017).
- **Phase 3 — double-entry ledger + settlement**: immutable journal
  (`ledger_entry` + `ledger_line`, unique reference, deferred balance trigger,
  BEFORE UPDATE/DELETE immutability triggers, migration 0036); chart of accounts;
  money-flow builders with a snapshot commission rate; settlement eligibility
  (confirmed sales after hold period, minus refunds/reserve/deductions/prior
  settlements, each once; negative → debt case); idempotent `postEntry`; web
  internal ledger route + admin `/finance` page with a live balanced/unbalanced
  indicator. 35 ledger tests incl. the spec §7 contract example. ADR-0018.

### Experience story share card

- Owner-only `/passport/story/[planId]` builds a 1080×1920 (9:16) card from ONE
  recorded experience's real data. `buildExperienceStory` omits any field with no
  real source and applies privacy server-side (hidden drops location+route, city
  shows the venue/city label only; exact address never in the data shape;
  companions filtered by consent). Canvas card with three brand filters (photo
  only), frosted info panel, real stamp, Web Share API with download fallback.
  The passport page lists real recorded experiences (demo stamp excluded).

### Landing — four principles

- The «چهار اصل که عوضشان نمی‌کنیم» section now shows four independent
  transparent-WebP illustrations (one per principle), separate from the text and
  card surface, with accurate Persian alt text and a README manifest.

### Plan access — confidential gating (gap G1)

- A confidential plan's page and data now render only for a viewer holding a live
  invite grant for an invite of THAT plan (`hasPlanAccessGrant`); the URL alone is
  never authorization. Private (non-confidential) plans keep the locked notice.
- Added `docs/product/plan-group-creation-coverage.md` — the 22-section gap table
  mapping the plan/group creation catalog against the real architecture.

## PCH-V1.0 — 2026-12-14

First versioned release. The platform is a Persian, RTL-first experience
discovery and collective planning web app + installable PWA (Tehran pilot).

### Profile & Passport (this release's focus)

- **Profile dashboard rebuilt mobile-first**: identity summary card with a single
  minimal «ویرایش» action, four stat cards (تجربهٔ تکمیل‌شده / پلن ساختم /
  دعوت‌نامهٔ فعال / پیام‌ها و اعلان‌ها) in a 2×2 mobile / 4-up desktop grid with
  drill-down, and a completion bar that becomes a badge at 100%.
- **Username contract**: a real public `handle` (canonicalized, unique) replaces
  the display-name-as-identifier; completion is measured against the six
  approved criteria (username, first name, last name, province+city, bio,
  deliberate image).
- **Photo upload + avatar/photo independence**: the active image pointer
  (`avatarUrl`) can be a default avatar, an `initials:<hex>` token, or the
  uploaded photo route; choosing one never deletes the other.
- **«آماده به کار» stamp**: awarded at 100% profile completion (even with zero
  experiences), idempotent, never revoked; rendered as a blue-ink stamp
  overlapping the passport cover and paper.
- **Passport live data**: the passport reads the real username, counts, and the
  active avatar — so changing the profile image changes the passport image.
- **Fixed: avatar/photo save was silently dropped.** `updateIdentityAction` now
  forwards the picker's hidden `avatarUrl`, so the chosen avatar/photo/color
  persists and the completion «تصویر پروفایل» criterion flips to satisfied.
- **Instagram Story share**: new owner-only `/passport/story` renders a real
  1080×1920 (9:16) card on `<canvas>` with the user's real avatar, name, city,
  counts, and the ready stamp; share via Web Share API (PNG file) with a
  download fallback; light/dark themes. No sensitive data (no national id,
  phone, email, exact address, QR, or invite token).

### Auth (dev)

- **Dev OTP is `40505`** for login and signup. In dev mode the fixed code is
  `40505` (5 digits) so local sign-in works out of the box; `DEV_OTP_CODE` still
  overrides and its value is also accepted, so existing e2e scripts keep working.
  The client input length follows the dev code; production stays strict at 6
  digits. The dev verify path compares the submitted code against the allowed
  set (never the challenge's own hash), so a wrong code is rejected.

### Notifications & Admin

- **Unified inbox** with «پیام‌ها» / «اعلان‌ها» tabs, per-tab unread badges, and
  optimistic mark-read; real notification-channel toggles (push/email/SMS) via
  `/api/notifications/preferences`.
- **Admin username rename** with mandatory reason, MFA step-up (single-use TOTP
  replay protection), before/after audit, and a service-token bridge to the
  platform.

### Platform (accumulated)

- Plan-centric domain (Plan / Occurrence / Ticket), CIMO channels, magazine,
  league, memory studio, report builder, admin IAM + BI dashboard, admission
  ticket + HMAC QR + host-scoped scanner, Neshan map integration, calendar,
  weather rail, and the mobile-first shell (glass nav pill + desktop sidebar).

### Engineering

- Permanent engineering constitution (`docs/engineering/CONSTITUTION.md`),
  `ARCHITECTURE.md`, `DEVELOPMENT_LOG.md`, and automated gates
  (`audit:security`, `audit:ui-text`) wired into `pnpm verify`.
- Test suite: 828 passing (17 skipped); production build: 67 routes.
- **CI repaired**: the DB migration `place.owner_id` now references `"user"(id)`
  (it referenced the non-unique `plan.host_id`, failing every run with SQLSTATE
  42830); `0007` indexes `place(city)` instead of the non-existent
  `plan_location(city)` (SQLSTATE 42703); DB-invariant fixtures satisfy
  `plan_published_at_chk`; and the gitleaks job has `pull-requests: read` so it
  no longer crashes with "Resource not accessible by integration".

### Known limitations

- Interactive browser confirmation of the avatar save and the story share
  requires an OTP login and was verified at the data layer + server render
  rather than by a scripted click.
- Web Share API is not available on all desktop browsers; the download fallback
  covers that case.
