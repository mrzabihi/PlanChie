# PlanChie — Development Log

> Running record of implementation progress, migrations, tests, known issues, and
> remaining work. Newest entries first. Update this whenever a meaningful change
> lands. Engineering rules: `docs/engineering/CONSTITUTION.md`.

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
