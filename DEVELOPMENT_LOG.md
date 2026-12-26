# PlanChie — Development Log

> Running record of implementation progress, migrations, tests, known issues, and
> remaining work. Newest entries first. Update this whenever a meaningful change
> lands. Engineering rules: `docs/engineering/CONSTITUTION.md`.

---

## 2026-12-26 — Post-V1.4 hardening: CSP, rate limits, RBAC/CORS contracts, copy burn-down

- **P0-3 — visible rate limits on ticket issuance and the door scanner**
  (`af1d1ab`): `POST /api/tickets` is limited to 30/min per user+IP and
  `POST /api/check-in` to 120/min per scanner+IP, checked before the body is
  parsed or the credential verified; a blocked caller gets 429 with a
  `Retry-After` header and `no-store`. New `apps/web/src/lib/http/client-ip.ts`
  and 3 route tests.
- **P0-1 — nonce-based Content-Security-Policy on web and admin** (`95ab2a1`):
  both middlewares mint a per-request nonce, forward it as `x-nonce` plus the
  request `content-security-policy` header (so Next stamps its own bootstrap
  scripts), and set the response header. `script-src 'self' 'nonce-…'
  'strict-dynamic'` (`'unsafe-eval'` only in dev), `frame-ancestors 'none'`,
  `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`; web allows the
  Neshan map origins and `worker-src 'self' blob:`. The three inline scripts in
  the root layout (`ThemeScript`, `MotionScript`, `SplashScript`) take the
  nonce. Builders in `apps/web/src/lib/http/csp.ts` and
  `apps/admin/src/lib/admin/csp.ts` with 9 tests.
- **P1-5 / P1-6 — RBAC route matrix and CORS allowlist contracts** (`307cd79`):
  `apps/admin/src/lib/admin/rbac-matrix.test.ts` asserts every non-public admin
  API route authenticates, every mutating route checks a permission (directly
  or in the core use-case), and pins the permission-model invariants (viewer
  read-only, super_admin complete, overrides cannot widen the catalog).
  `apps/web/src/lib/http/cors-allowlist.test.ts` asserts no wildcard
  `Access-Control-Allow-Origin` in source and that the middleware rejects a
  cross-origin mutating API request.
- **P2-9 — Persian punctuation burn-down to zero** (`8289e46`): all 452
  violations removed (trailing Latin periods dropped, sentence breaks become
  `؛`, title separators become `·`); `scripts/audit-ui-text.mjs` now reports
  `no punctuation violations found` and `.env.local` is allowlisted as a
  developer-facing filename. Also fixed one undefined design token
  (`--color-status-success` → `--color-status-safe`) so
  `audit:design-tokens` is green.
- **P0-4 — Argon2id admin password hashing with rehash-on-login** (owner
  approved installing `argon2`): `packages/core/src/admin/password.ts` now
  hashes with Argon2id at the OWASP minimum (`m=19456` KiB, `t=2`, `p=1`,
  PHC string `$argon2id$v=19$m=19456,t=2,p=1$…`). Legacy `scrypt$N$r$p$…`
  hashes still verify; `needsPasswordRehash` flags them (and any Argon2id hash
  below the current parameters), and `loginAdmin` re-hashes to Argon2id on the
  next successful login, logging a `password_rehashed` security event. The
  unknown-username timing-equalization dummy hash is now a valid Argon2id hash.
  `scripts/admin-recover.mjs` writes Argon2id hashes too (resolving `argon2`
  from `@planchie/core`). Dependency: `argon2@0.44.0` in `@planchie/core`
  (0.45.x's Windows prebuild fails to load on this machine; 0.44.0 verified).
  5 new tests in `admin.test.ts` (legacy scrypt verify + rehash flag, current
  Argon2id not flagged, weak-parameter Argon2id flagged, rehash-on-login,
  no rehash for an already-current hash).
- **Verified**: `npx tsc -b` clean; full vitest 158 files / 1575 tests passed
  (2 files / 38 tests skipped); `audit:security`, `audit:secrets`,
  `audit:design-tokens` and `audit:ui-text` all green.

---

## 2026-12-21 — Execution backlog closed: RG02, RG01, ST proof docs

All 45 stories in `docs/execution/progress.json` are now `untested` with a
proof document in `docs/execution/`; `node docs/execution/gate.mjs` reports
0 issues (45 pending, 0 claimed verified — independent review is the only
remaining gate).

- **RG02 — stable plan identity** (`22ddb93`): the persisted `artChoice`
  travels through `DiscoveryPlan`, `PassportExperienceItem` and `MemoryView`;
  a new server-side `apps/web/src/lib/plan-art.ts` resolves a sticker id to a
  public URL (`artSrc`) so the 267 KB sticker index never enters a client
  bundle; `artFor` on rail/home cards is sticker-first; passport index, memory
  studio and owned-group rows render per-item sticker art. 22 new tests
  (`rg02-art.test.ts`, `plan-art.test.ts`, `plan-art-ui.test.ts`).
- **RG01 — shell contract** (`bb7fb89`): `shell-contract.test.ts` (19 tests)
  pins the five-position glass bottom nav (`aria-current`, phone clearance),
  the four-group collapsible sidebar (`aria-expanded`/`aria-controls`/`hidden`,
  persisted state, RTL scrollbar), home search → `/discover`, and the splash
  being full-document-load only.
- **ST proof docs** (`72b8514`): added the five missing proof documents
  (`st01`, `st03`, `st04`, `st06`, `st08`) so every story has one.
- **Verified**: `npx tsc -b` clean; full vitest suite 149 files / 1526 tests
  passed, 2 files / 38 tests skipped; gate 0 issues; pushed to `develop`.

---

## 2026-12-16 — Admin auth is password-only (owner directive)

Owner directive: the admin panel must have **no MFA / Google Authenticator**;
sign-in is username + password only. Applied across the whole admin auth path:

- **Core** `packages/core/src/admin/auth.usecase.ts`: `loginAdmin` no longer
  performs a TOTP / recovery-code step (the `mfaEnabled` branch is gone);
  `beginAdminSetup` and `verifyAdminStepUp` are removed; `completeAdminSetup`
  now takes `{ newPassword }` only and clears `totpSecret` / `mfaEnabled`.
  The TOTP and recovery-code primitives (`totp.ts`, `recovery.usecase.ts`) stay
  exported for tests and future re-enablement, but nothing in the login path
  calls them.
- **Admin UI/API**: `/login` and `/setup` are password-only; `/api/setup/begin`
  is deleted; `/api/users/rename` no longer requires a step-up code; the staff
  directory and security settings page no longer show an MFA column/row.
- **Error copy** `packages/shared/src/errors.ts`: `invalidCredentials` now says
  «نام کاربری یا رمز عبور درست نیست» (no mention of a second factor).
- **Dev store**: the existing `didevar_admin` account was flipped to
  `mfaEnabled:false, totpSecret:null, lastTotpStep:null` (password hash kept),
  so the owner's existing password works immediately.
- **Tests/scripts**: `admin.test.ts` rewritten for password-only (50 tests in
  the file, 113 in the admin suite); `e2e-admin-login.mjs` (10/10 against an
  isolated store), `e2e-admin.mjs`, `e2e-admin-rename.mjs`,
  `snapshot-admin.mjs`, `check-analytics-render.mjs` and `admin-recover.mjs`
  updated; `audit-security.mjs` allowlist drops the deleted route.
- **Verified**: `tsc -b` + web/admin typecheck clean, eslint clean, full vitest
  suite 1050 passed / 17 skipped, admin production build green, web :3000 and
  admin :3001 dev servers running.

---

## 2026-12-13 — Event Engine: discount codes, donation intent, badge rules

Owner directive: turn «ساخت پلن» into a real Event Creation & Experience Engine.
This entry lands the three pieces that need **no external service** (payment
stays R5-gated; nothing here charges or issues a ticket).

### Discount codes (task #15, complete)
- **Schema** `packages/db/src/schema/discount.ts` (`discount_code`,
  `discount_redemption`) + **migration `0029_discount_codes.sql`** (journaled,
  idempotent). Plan-scoped, stored upper-cased, `^[A-Z0-9._]{1,6}$`, percent
  1–100 or fixed amount, optional maxDiscount/minOrder/usageLimit/perUserLimit/
  window. The unique `(code_id, order_id)` index is the concurrency backstop.
- **Usecases** `packages/core/src/discount/discount.usecase.ts`: create / list /
  disable / redeem. **Host-scoped** (`assertPlanHost`): a foreign plan id → 404,
  a non-host → 403, an admin may manage any plan. `safeParse` surfaces the
  specific Persian reason as 422 (a raw ZodError would have been a 500).
- **Redemption is idempotent per (code, order)** — the idempotency check now
  runs *before* the usage-limit check, so a safe retry of the same order returns
  the recorded amount even after the limit is consumed (this was a real bug
  caught by the test).
- **API**: `GET/POST /api/plans/[id]/discounts`, `DELETE …/[codeId]` (401 unauth,
  403 non-host, 404 unknown, 422 invalid).
- **UI**: `discount-manager.tsx` on the plan detail page (host-only), with an
  honest note that online payment is not active yet.

### Donation intent + supporter stamp (task #16, complete)
- `packages/core/src/donation/donation.domain.ts`: pure validation
  (`validateDonation`, bounds 1,000–50,000,000 Toman, integer minor units,
  140-char message), `supporterStampEligible` (true only for a **paid** intent —
  so it never fabricates a reward while payment is gated), `totalPaidDonations`.

### Badge / stamp rule engine (task #17, complete)
- `packages/core/src/badges/badge.domain.ts`: a pure catalogue of six badges
  (first_step, explorer, world_walker, host, supporter, regular) over a real
  activity snapshot, each with a Persian, explainable reason. `newlyEarnedBadges`
  is the idempotent issuance set (a held badge is never re-issued).

### Verification
- `tsc -b` clean; `npx vitest run` **762 passed / 17 skipped** (was 705);
  eslint clean on all changed files; `audit-security` passed; `audit-ui-text`
  clean for the new files; production build green (68 routes).
- **E2E** `scripts/e2e-discount.mjs` **13/13** (auth, create, list, duplicate,
  format, percent>100, non-host 403 ×2, disable, disabled state, unknown 404).
- **E2E (UI)** `scripts/e2e-discount-ui.mjs` **3/3** (host sees the manager,
  non-host does not).

### Honest limits
- No live payment gateway → paid plans stay draft; a discount code only reduces
  an order's payable amount and never charges. Donation charge is gated; the
  supporter stamp therefore never fires in production yet.
- SMS/email/push providers not configured; video upload/streaming need external
  services (out of scope here).

---

## 2026-12-13 — Home «مجله» redesign + site-wide link behavior (task #39)

### What changed
- **`home-magazine.tsx`** rebuilt: each card now leads with a cover, a small
  world chip, a 2-line-clamped title, a 2-line-clamped lead, and a meta row
  (author · read time) with a trailing arrow. The whole card is one link (no
  nested interactive elements). The section-level «خواندن مجله» link and the
  closing «این‌ها الهام گرفتنت؛ حالا یک پلن بساز» invite are visually distinct
  surfaces (the invite is a dashed, tinted bar, not another card).
- **Covers**: the seven World clay illustrations (transparent art) were
  downscaled to 800px webp (`apps/web/public/assets/magazine/world-*.webp`,
  72–120 KB each) and floated on a warm gradient stage with a fixed 16:10
  aspect ratio (16:9 on mobile). The art is `object-fit: contain` — never
  cropped — because the illustrations are transparent and cropping clips them.
  A world with no art falls back to its line icon on the same gradient, so a
  card is never blank. No new dependency; no fabricated imagery.
- **`app.css`** `.home-mag2*` block rewritten: 3-col → 2-col (≤900px) → 1-col
  (≤620px) grid, restrained shadow, hover lift + cover zoom + arrow nudge,
  `focus-visible` outline, and a `prefers-reduced-motion` block that disables
  every transition.
- **Site-wide link behavior**: the global `a:hover { text-decoration: underline }`
  was removed — links are now distinguished by colour (brown vs ink) and by
  component affordances (card lift, arrow nudge, surface tint). Inline links
  inside running prose keep a static underline (`.mgz-body a`, `.terms-row__label a`,
  `.link-button`) because colour alone would fail WCAG 1.4.1. The hover-underline
  rules on `.sec-head__more`, `.rail__all`, `.day-panel__cal`, `.wizard2-source a`
  and `.plan-detail__source` were converted to colour shifts. `focus-visible`
  is unchanged and still 2px + offset.
- **Persian copy**: fixed 8 UI-text violations in the magazine surfaces
  (page titles used an em dash separator → middot; trailing Latin dots removed
  in the listing description, admin magazine metadata, and the report API's
  `message_fa`). Audit total 563 → 555; the remaining 555 are pre-existing
  across seed data, admin, and other modules (tracked separately).

### Verification
- `npx tsc -p apps/web --noEmit` clean; eslint clean on all changed files;
  UI-text audit clean for every magazine surface; security audit passed;
  full suite **658 passed / 17 skipped**; web build green (65/65 pages).
- Live browser QA: 3 cards render with world-matched covers (all load), correct
  hrefs, chips, and clamped text; no page overflow at 1440 / 820 / 390 px;
  grid is 3 / 2 / 1 columns; card is a single `<a>` with 0 nested interactive
  elements; `focus-visible` shows a 2px outline; day + night themes both have
  readable contrast; magazine listing + article pages render with no underlines
  on cards/hero/tabs and the prose underline preserved.

### Known follow-ups
- The 555 remaining UI-text violations (seed data, admin, other modules) are
  out of scope here and should be swept in a dedicated copy pass.
- Covers are world-level (one per world), not per-article; a per-article
  `coverMediaId` already exists in the schema and can be surfaced when real
  article imagery is available.

---

## 2026-12-13 — Home «هوای مقصدها» rail redesign (task #38)

### What changed
- **`home-weather.tsx`** rewritten as a client component with the full state
  machine: loading skeleton (fixed dimensions, no layout shift), success,
  partial (per-city independent failure), stale (cached value whose refresh
  failed, labelled «به‌روزرسانی نشده» + time), offline (cached data + «آفلاین»
  label, refresh disabled), empty and error (whole-rail retry). Successful
  readings cache to `localStorage` (`planchie.weather.v1`) so a later failure
  still shows the last-known value — never an invented one.
- **`weather-icons.tsx`** (new): eight hand-drawn vector weather glyphs keyed by
  the raw WMO code (clear/partly/cloud/fog/drizzle/rain/snow/storm). No emoji;
  the icon is never the sole carrier — the Persian condition text sits beside it.
- **`/api/weather`** extended with `weatherCode`, `highC`, `lowC` (Open-Meteo
  `daily=temperature_2m_max,min`, `forecast_days=1`); the existing 5-min cache,
  timeout, honest `ok:false` path and source/license fields are unchanged.
- **12 city stickers** copied from `Visual Identity/Assets/ILLUSTRATION/NO 6/icons`
  (96×96 webp, 6–7 KB each) to `apps/web/public/assets/illustrations/destinations/`
  — one per destination (Tehran→Qaleh Hasan Khan, Isfahan→Si-o-se-pol,
  Shiraz→Shah Cheragh, Tabriz→Blue Mosque, Mashhad→gold skyline, Yazd→adobe domes,
  Kerman→Shazdeh garden, Rasht→Caspian waves, Ardabil→Sheikh Safi shrine,
  Bandar Abbas→Anzali lighthouse/boats, Qeshm→Stars Valley, Sanandaj→Kurdistan
  terraced village). Decorative (`alt=""`, `aria-hidden`); the city name is text.
- **RTL rail**: real right-to-left start (first card on the right), prev/next
  buttons (disabled at the true ends), mouse drag, touch swipe (native), trackpad
  and vertical-wheel→horizontal (only while the rail can still move, so the page
  never gets stuck). RTL scroll direction is detected at runtime (negative vs
  positive `scrollLeft`), not assumed. `scroll-snap` + `prefers-reduced-motion`
  honoured.
- **CTA** «پلن‌های اینجا» → `/discover?lat=…&lng=…&radiusKm=20` using each city's
  real catalog coordinates (the existing discovery contract).
- **`@planchie/core/weather`** subpath export added so the client component
  imports the pure weather catalog without dragging `node:crypto` (via the core
  barrel) into the browser bundle — the same trap documented for `artwork`.

### Verification
- `npx tsc -p apps/web --noEmit` clean; eslint clean; UI-text audit clean;
  security audit passed; full suite **658 passed / 17 skipped**; web build green.
- Live browser QA (real Open-Meteo data): 12 cards render real temps/conditions
  (Tehran ۷° ابری, hi ۹ / lo ۱), all 12 stickers load, CTA hrefs carry each
  city's coordinates, no page overflow at 1440 or 390 px, nav buttons hidden on
  mobile, prev disabled at start / next disabled at end, wheel→horizontal scroll
  works and prevents page scroll, offline simulation shows «آفلاین» + cached
  temp with refresh disabled, localStorage cache holds all 12 cities.

### Known follow-ups
- The rail is client-fetched (12 parallel requests, 5-min server cache); a
  batched endpoint would cut request count if the list grows.
- Stickers are the 96×96 icon set; a 320×320 webp set exists if larger art is
  wanted later.

---

## 2026-12-13 — Admin BI dashboard: trends, deltas, North Star (task #28)

### Core (`packages/core/src/admin/bi.readmodel.ts`, new)
- `buildBiSnapshot(days, now)` — a pure aggregation over the real dev/no-DB
  stores producing: daily buckets (users / plans / check-ins / stamps /
  ratings), period-over-period deltas, the **North Star** (verified completed
  participations in the trailing 7 days), and a current plan-status pipeline.
- Honesty baked in: `money.instrumented` is `false` with a reason (no
  order/membership store exists yet), and the pipeline is labelled a *current
  snapshot*, not a historical cohort funnel (the stores keep only the latest
  status). A zero day is a zero bucket, never a fabricated baseline.
- `normalizeBiDays` clamps the window to 7 / 30 / 90. `BiDelta.pct` is `null`
  when the previous period was 0 and the current is not (a percentage from zero
  is undefined — the UI shows «جدید»).
- `check-in/dev-store.ts`: `devListAllTickets` / `devListAllCheckIns` (admin BI
  aggregation only). `plan/dev-store.ts`: `devResetPlanStore` (test helper).

### Bridge + admin app
- `GET /api/internal/admin/bi?days=7|30|90` (web) — service-token only, returns
  the real snapshot; all-zero when dev mode is off.
- `/analytics` page (admin) — gated on `admin.report.read`; North Star hero,
  range switch (7/30/90), five KPI cards with period-over-period deltas, four
  daily trend charts, the plan pipeline, and an honest «هنوز اندازه‌گیری نشده»
  money panel. New accessible components: `TrendChart` (CSS-only, with a
  visually-hidden exact-value table so it is never colour/shape-only) and
  `DeltaBadge`. Nav entry «تحلیل و روند» added under «نمای کلی».

### Tests + verification
- `bi.test.ts` (12 tests): bucket shape, UTC-day bucketing, window exclusion,
  period-over-period pct (incl. null-from-zero and 0/0), North Star window,
  pipeline grouping, honest money state, dev-mode-off all-zero.
- Full suite: **658 passed / 17 skipped (64 files)**. Core + admin typecheck
  clean; eslint clean; UI-text audit clean; security audit passed. Admin build
  includes `/analytics`; web build green.
- E2E (`scripts/e2e-admin.mjs`, **77/77**): `/analytics` renders its title, and
  the BI bridge returns 7 buckets, the range, the North Star, the honest money
  flag, and 5 pipeline stages (plus 401 without a token).
  `scripts/check-analytics-render.mjs` (8/8) confirms the authenticated page
  renders the North Star, range switch, trend charts, pipeline, and the honest
  money state — and fabricates no revenue number.

### Known follow-ups
- Money/BI finance metrics await an order + membership store; until then the
  finance panel stays honestly empty.
- The pipeline is a status snapshot; a true cohort funnel needs status-history
  rows (an event log), which the stores do not keep yet.

---

## 2026-12-13 — Admin IAM: provision from user + permission matrix (task #27)

### Schema (migration `0026_admin_iam.sql`, additive)
- `admin_account.user_id` — links an admin identity to an EXISTING platform
  `user` (never a duplicate user record). NULL for the bootstrap admin.
  Unique partial index `admin_account_user_uq` enforces one admin per user.
- `admin_account.temp_credential_hash` — a one-time temporary credential stored
  ONLY as a hash (unrecoverable from the DB), cleared on first-run setup.
- `status` domain extended to `('invited','active','suspended')`; a provisioned
  admin starts `invited`.
- New `admin_account_permission` table — per-admin grant/revoke overrides layered
  on top of the role-derived permission set.

### Core (`packages/core/src/admin`)
- `permissions.ts`: `effectivePermissions(roles, overrides)` and
  `canWithOverrides(...)` — resolve the role set then apply grant/revoke
  overrides; unknown keys are ignored so a stale row cannot widen access.
- `repository.ts`: `findAdminByUserId`, `updateAdminStatus`,
  `setAdminPermissionOverrides`; `createAdminAccount` now accepts `userId`,
  `tempCredentialHash`, `status`, `permissionOverrides`. `AdminAccount` carries
  the new fields; every read path populates them (dev + Postgres mirror).
- `session.usecase.ts`: `AdminSessionPrincipal` now carries
  `permissionOverrides`, so guards resolve effective permissions.
- `provision.usecase.ts` (new): `provisionAdmin` (invited + read-only default +
  one-time credential; one admin per user; unique username; valid roles),
  `updateAdminPermissions`, `setAdminSuspended`, `filterProvisionableUsers`
  (pure, bridge-friendly), `searchProvisionableUsersDev`, `permissionCatalog`.
- `dev-store.ts`: `DevAdminAccount` carries `userId`, `tempCredentialHash`,
  `permissionOverrides`, `invited` status; `devFindAdminByUserId`,
  `devSetAdminPermissionOverrides`. `auth/dev-store.ts`: `devResetUserStore`.

### Admin app (`apps/admin`)
- `lib/admin/guard.ts` + panel layout + export route now resolve
  `effectivePermissions(roles, overrides)` — a read-only admin granted one extra
  permission sees exactly that one extra surface.
- `GET /api/staff` returns `userId` + `permissionOverrides`; `GET
  /api/staff/candidates` reads real users through the web bridge
  (`/api/internal/admin/users`) and filters in-process; `POST
  /api/staff/provision` provisions from an existing user (no privilege
  escalation: an actor may only assign roles/permissions they hold; only a
  super_admin may mint a super_admin); `PUT /api/staff/[id]/permissions`
  replaces overrides (404 on unknown id, 409 on the protected super_admin, 422
  on unknown keys, 403 on escalation).
- `/staff` page: real provisioning dialog (bridge-backed user search → username
  + roles → one-time credential shown once) and a permission-matrix dialog
  (grouped toggles → server-persisted overrides). No dead buttons; the old
  "read-only, coming later" notice is gone because the capability is real.
- `next.config.ts`: honors `NEXT_DIST_DIR` so a production build can run beside
  the dev server (Windows `.next/trace` lock).

### Tests + verification
- `provision.test.ts` (16 tests): override resolution (grant/revoke/unknown),
  provisioning invariants (invited, read-only, one-per-user, unique username,
  invalid role), permission persistence, suspension, candidate filtering,
  catalog grouping.
- Full suite: **646 passed / 17 skipped (63 files)**. Core + admin + web
  typecheck clean; eslint clean; UI-text audit clean on new files; security
  audit passed. Admin build 26 routes (`/staff` 3.32 kB + 3 new API routes);
  web build green.
- E2E (`scripts/e2e-admin.mjs`, **68/68**): bridge-backed candidate search,
  provision a real user → invited + one-time credential, duplicate → 409,
  matrix update persists, unknown key → 422, directory lists the new admin.
  `scripts/seed-e2e-user.mjs` seeds a real user via the OTP flow (secret never
  printed).

### Known follow-ups
- The `invited` → `active` first-run setup flow (temp credential → set password
  + TOTP) is not yet wired into `/setup`; a provisioned admin currently cannot
  complete first login. Next slice.
- Production (non-dev) staff reads still return `[]`; the DB-backed directory
  read is not wired in this slice.

---

## 2026-12-12 — Navigation redesign + real settings + status-page actions

### Navigation (task #30)
- **Marketing header** (`components/layout/marketing-header.tsx`): floating,
  sticky, RTL. Brand right, journey links centre (مجله / جهان‌ها / چطور کار
  می‌کند / پرسش‌ها), auth actions left. Compact-on-scroll driven by an
  IntersectionObserver sentinel (no per-frame scroll listener, no Lenis fight).
  Real active state (weight + brand underline + colour, `aria-current`), Escape
  + outside-click close, focus return, `hidden`-aware mobile panel.
- **Admin sidebar** (`apps/admin/src/components/shell/sidebar.tsx`): searchable
  (filters across groups, force-expands matches), collapsible groups with
  persisted state (`localStorage`), independent scroll (`min-height: 0` +
  `overscroll-behavior: contain`), real active state, mobile drawer + backdrop.
- **Admin topbar** (`topbar.tsx`): breadcrumbs from the nav registry with
  `aria-current="page"` on the leaf and real ancestor links; identity menu
  (security, staff, logout) with Escape/outside-click close and focus return.
- **Real sidebar badge**: pending-review count from the overview bridge; a
  failed bridge omits the badge rather than showing a fake zero. Removed the
  `openTickets` badge key — no support-ticket store exists, so it could never
  populate.
- **Breadcrumbs** (`lib/breadcrumbs.ts`): added map entries for `/map`,
  `/calendar`, `/groups/new`, `/invites`, `/passport`, `/albums`, `/friends`,
  `/debts`, `/magazine/memory`, `/notifications`, `/settings`, `/support`.

### Real settings page (task #30)
- Replaced the «به‌زودی» placeholder with a grouped, internally-navigable
  settings surface (`(product)/settings/page.tsx` + `settings-client.tsx`).
- Wired only to real capabilities: account facts + identity form (same
  `updateUserProfile` server action as the profile page), theme (persisted),
  interests (persisted), logout (real session clear), account deletion (real,
  two-step confirm).
- Sections without a backend (notification channels, per-field privacy, data
  export, session list) are listed honestly under «به‌زودی» with the reason —
  never rendered as dead toggles.

### Status-page actions (task #31)
- **404** (`components/system/status-page.tsx`): «کشف پلن‌ها» was opening a
  login gate for guests even though `/discover` is public (non-negotiable #4).
  Now a real link for everyone. Removed the dead guest-gate modal.
- **Maintenance** (`UpdatingPage` + middleware 503 HTML in
  `lib/config/maintenance.ts`): added the same three real actions — home,
  discovery, login — plus retry. All same-tab, real destinations.

### Verification
- `npx tsc -p apps/web --noEmit` and `-p apps/admin --noEmit`: clean.
- `npx vitest run`: 605 passed, 17 skipped.
- `node scripts/audit-security.mjs`: passed.
- `eslint` on all changed files: clean.
- Snapshots: `/settings` renders all six sections with correct title + active
  state; `/this-does-not-exist` renders all three buttons; admin dashboard
  renders search, collapsible groups, active state, identity menu, and the
  sidebar scroll containment CSS.

### Dark-mode logo fixed + wordmark made non-interactive
- **The bug:** `apps/web/public/brand/logo-mark-night.png` had been produced by a
  global lighten/invert, which bleached the mascot to a flat white silhouette —
  **0 dark pixels**, so the eyes, smile, and the «P» patch were gone. The owner's
  dark reference keeps the cream body *and* the dark face details.
- **The fix:** regenerated the night file from the untouched master
  (`Visual Identity/Assets/Logo/png/mascot-master-transparent.png`) with a
  luminance-preserving lift — only pixels above L≈0.62 are nudged toward the
  night text token `#f6f0e6`, so gold sparkles and dark face details survive.
  No global `filter: invert`. Same 148×238 dimensions, alpha preserved, 31.6 KB.
  Verified: 2 962 dark pixels (was 0), body contrast 15.9:1 on `#121212`.
- **Wordmark is no longer clickable.** In all four lockups (marketing header,
  app header, app sidebar, auth layout) the `<Link>` now wraps **only the mark**;
  «پلن‌چیه؟» is a plain `<span>` outside the link's hit area — no `onClick`, no
  `role="button"`, no tab stop, `cursor: default`. The visual arrangement is
  unchanged. Verified in the live DOM on `/`, `/home`, `/auth` in day + night,
  desktop + 390 px mobile: `linkContainsName: false`, `nameCursor: "default"`,
  no clipping, no horizontal overflow.
- Note: `Visual Identity/Assets/Logo/svg/logo-mark-dark.svg` is **not** a vector —
  it is a 512×512 raster embedded as base64. There is no true vector dark source.

### Landing hero: three chips → five product concepts
- Replaced the three interactive `HERO_CAPS` chips under the hero CTAs with
  five **informational** concepts (`HERO_FEATURES` in `lib/brand.ts`):
  پلن برای همین الان یا برای بعد / آنلاین یا حضوری / خصوصی باشه یا گروهی /
  قبیله خودمون با افراد مثل خودمون / درآمد هم میشه کسب کرد.
- Rendered as a semantic `<ul>` of `<li>` — **no** link, button, `role="button"`,
  click handler, `tabindex`, or pointer cursor. Verified in the served HTML:
  0 interactive descendants, 5/5 images with empty `alt` (decorative).
- Stickers copied from `Visual Identity/Assets/ILLUSTRATION/feature-stickers/`
  to `apps/web/public/assets/illustrations/feature-stickers/` with the requested
  names, downscaled 1254→224px preserving alpha (PNG 32–85 KB; a WebP twin is
  also emitted). Displayed at 48px (40px mobile) with `object-fit: contain`.
- Layout: 5 equal columns on desktop (220px each, one row, equal heights),
  3+2 on tablet, 2 columns + full-width 5th on mobile. Measured at 1440 / 820 /
  390 px: no horizontal overflow, no overlaps, no clipped text, all images load.
- The earning line is backed by real paid-plan creation (`priceModel: "paid"` +
  amount + price tiers) and states a possibility, not guaranteed income.
- Fixed a pre-existing build blocker: `ticket-qr.tsx` had an
  `eslint-disable-next-line @next/next/no-img-element` directive for a plugin
  this repo's flat ESLint config does not load, which failed `next build`.
  Replaced with a plain explanatory comment.

### Invites page made real
- `(product)/invites/page.tsx` now lists the caller's real active invites from
  `listMyInvites` (owner-scoped): title, uses/max, remaining, expiry (Jalali),
  status. Empty state is real and links to plan creation. No fabricated rows.

### Still open
- 6 product routes remain `SectionShell` placeholders (map, albums, friends,
  debts, notifications, support) — each needs a real backend or an honest
  backend-backed empty state.
- UI-text punctuation baseline: 567 violations (pre-existing copy), needs a
  burn-down pass.

---

## 2026-12-12 — Engineering constitution + admission ticket/scanner

### Added
- `docs/engineering/CONSTITUTION.md` — full CTO engineering constitution.
- `ARCHITECTURE.md` — actual architecture (modules, data, API, security, tests).
- `DEVELOPMENT_LOG.md` — this file.
- `scripts/audit-ui-text.mjs` — Persian UI punctuation audit (no Latin `.`, no
  `- – —` separators in user-visible strings), with a narrow documented allowlist.
- `scripts/audit-security.mjs` — static security gate: hardcoded-secret patterns,
  wildcard CORS, cookie flags, and a report of API routes lacking an auth check.
- `pnpm verify` script — runs typecheck, lint, tests, UI-text audit, security
  audit, and dependency audit in one command.

### Admission ticket + real QR + scanner (task #25, complete)
- `packages/core/src/check-in/credential.ts` — HMAC-SHA256 ticket credential
  (`PC1.<id>.<sig>`), timing-safe verify, no PII in the payload.
- `packages/core/src/check-in/dev-store.ts` — race-safe ticket/check-in store
  (duplicate insert returns null, mirroring the DB unique index).
- `packages/core/src/check-in/ticket.usecase.ts` — `issueTicket` (idempotent,
  eligibility-gated), `getTicketForOwner` (owner-only), `listMyTickets` (no
  credentials), `admitByCredential` (host-scoped, platform staff may scan any),
  `voidTicket`.
- `apps/web/src/app/api/tickets/route.ts`, `api/tickets/[id]/route.ts`,
  `api/check-in/route.ts` — auth-gated; owner-only credential; role-gated scanner.
- `apps/web/src/app/(product)/tickets/page.tsx` — the caller's ticket wallet.
- `apps/web/src/app/(product)/tickets/[id]/page.tsx` + `ticket-qr.tsx` — the
  **only** real QR surface; credential fetched client-side from the owner-only
  API so it never enters server HTML or the RSC payload.
- `apps/web/src/app/(product)/scan/page.tsx` + `scanner.tsx` — host scanner
  (BarcodeDetector camera + manual entry), server-authoritative verdict.
- `apps/web/src/app/(product)/plans/[id]/get-ticket.tsx` — issue-and-open button.
- `packages/core/src/check-in/ticket.usecase.test.ts` — 23 tests (credential
  round-trip/tamper, issue eligibility/idempotency, owner-only reads, admit
  once, forged/unknown/voided/expired, host-scope forbidden, admin override).

### Verified
- `npx tsc -b` clean.
- `npx vitest run packages/core/src/check-in` — 23 passed.
- `scripts/snapshot-web.mjs --seed-ticket` — ticket page renders; **0** `PC1.`
  occurrences in the server HTML (credential stays out of HTML).

### Migrations
- None added this entry. `0013_ticket_checkin.sql` already defines `ticket` and
  `check_in` with the unique indexes the dev store mirrors.

---

## Known issues / backlog (prioritized)

> Produced by the constitution audit. Ordered by risk. Each item names the
> standard it violates and the intended fix. Nothing here is a functional
> regression; these are hardening gaps.

### P0 — security
1. **No Content-Security-Policy.** Add a strict CSP (script-src 'self' + nonce,
   no unsafe-inline) via `next.config.ts` headers or middleware. *Standard §2.*
2. **No CSRF token on cookie-authenticated state changes.** SameSite=Lax helps
   but is not sufficient for all flows. Add a double-submit token or origin
   check on POST/PUT/DELETE. *Standard §2.*
3. **No rate limit on `/api/tickets` and `/api/check-in`.** A scanner or ticket
   endpoint can be hammered. Add `rateLimitAllow` keyed by user + IP. *§2, §8.*
4. **Admin password hashing is scrypt, not Argon2id.** Migrate to Argon2id
   (`argon2` package) with a rehash-on-login path. *§2.*

### P1 — security / integrity
5. **Automated RBAC test matrix.** Add a test that asserts every protected route
   rejects an unauthenticated and a wrong-role caller. *§7, §13.*
6. **CORS allowlist test.** Assert no wildcard origin and that credentialed
   cross-origin requests are rejected outside the allowlist. *§2.*
7. **Secret scan beyond gitleaks.** `scripts/audit-security.mjs` covers common
   patterns; wire it into CI as a required job. *§2, §12.*
8. **Migration reversibility check.** Add a CI step that applies migrations to a
   fresh DB and asserts the schema matches the Drizzle snapshot. *§4.*

### P2 — quality
9. **Persian punctuation audit baseline.** Run `audit-ui-text.mjs` across all
   existing UI strings and fix violations; keep the allowlist minimal. *§9.*
10. **Dependency audit in CI.** Add `pnpm audit --audit-level=high` as a
    non-blocking-then-blocking gate. *§2, §12.*

---

## Remaining feature work (from the product backlog)

- #26 Notification system: schema + center + push + scheduler.
- #27 Admin IAM: create admin from user + permission matrix UI.
- #28 Admin BI dashboard with real KPIs.
- #29 Engineering-constitution follow-through (this entry): finish wiring the
  automated gates into CI and burn down the P0/P1 backlog above.
