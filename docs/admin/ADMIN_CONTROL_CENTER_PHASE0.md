# Admin Control Center — Phase 0 (Discovery & Architecture)

> **Status:** Draft for owner approval. **Scope discipline:** this phase only audits, maps, and
> plans — it builds nothing beyond what already exists. No new admin surface is shipped until the
> owner approves the architecture below.

---

## 0. Mandate (from owner, verbatim intent)

A production-grade admin platform **on port 3001**, separate from the public platform on 3000:

- **Independent architecture** — separate service, separate origin, independent auth & sessions.
- **Security** — MFA, session management, RBAC, access levels, optional IP allow-listing,
  server-side authorization, security-event logging.
- **Marketplace** — users, organizers, events, plans, groups, orders, tickets, complaints.
- **Finance** — transactions, gateways, commission, revenue, refunds, organizer settlement,
  wallet, immutable ledger.
- **Content** — blog, banners, campaigns, SEO, sticker library.
- **Communications** — SMS panel, email, message templates, delivery reports, provider management.
- **Product** — feature flags, central settings, release control.
- **Reporting** — revenue, user behavior, NLRFM, return rate, churn, cohort, organizer performance.
- **Observability** — logs, errors, traces, processing queue, alerts, webhooks, incident management.
- **Design** — reuse existing PlanChie identity, UI/UX Pro Max skills, specialist agents.
- **Test/deploy** — security, financial, API, E2E, accessibility, production-readiness.

**Bootstrap account:** `Didevar_admin`, password read **only** from the
`PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD` env secret (never in code/Word/Git/logs). First login forces a
password change and MFA activation. Ports 3000/3001 are dev; in production the admin panel must have
a separate **origin** and independent **session/auth**, aligned with OWASP Authentication,
Authorization, Logging, and MFA guidance.

---

## 1. Repository audit (what exists today)

### 1.1 Admin surface (already shipped, `apps/web/src/app/(product)/admin/`)

Active modules (9): **مرکز عملیات** (`/admin/operations`), **کانال‌ها** (`/admin/channels`),
**محتوای کشف** (`/admin/discovery`), **محتوای ادمین** (`/admin/content`), **مجله**
(`/admin/magazine`), **گذرنامه** (`/admin/passport`), **دعوت‌نامه‌ها** (`/admin/invitations`),
**گزارش‌ساز** (`/admin/reports`), **نقشه و مکان** (`/admin/neshan`). Two honest "coming soon"
cards: تقویم شهر, آب‌وهوا. All gated server-side by `getCurrentUser()` + `role === "admin"`.

### 1.2 Auth & session

- OTP sign-in (`@planchie/core` `otp.usecase` / `session.usecase`), server-side session cookie,
  `validateSession` → `getCurrentUser()` in `apps/web/src/lib/auth/current-user.ts`.
- **Single `role` field** on the user (e.g. `"admin"`). No permission matrix, no roles table.
- **No MFA.** No admin-specific session tier. No IP allow-listing. No security-event feed.

### 1.3 Schema (`packages/db/src/schema/`)

Existing tables: `user`, `user_profile`, `user_preference`, `identity`, `access`, `plan`,
`plan_location`, `place`, `occurrence`, `price_tier`, `channel`, `channel_member`, `order`,
`ticket`, `report`, `content`, `banner`, `article`, `magazine`, `group`, `member`, `invite`,
`membership`, `passport`, `stamp`, `disclosure`, `device`, `audit_log`.

- ✅ `audit_log` exists (actor_id via `app.actor_id` trigger, action/entity/before/after JSONB).
- ❌ **No** `feature_flag` / `system_config` table.
- ❌ **No** finance tables: no `ledger`, `wallet`, `settlement`, `commission`, `refund`, `payout`.
- ❌ No admin role/permission tables; no admin session table; no admin audit trail (beyond the
  generic `audit_log`).

### 1.4 Dev-store pattern (honest labels)

In-memory `globalThis` stores with explicit «نمونه/توسعه» labels are used for content admin,
maintenance, and Neshan config. Production reads/writes map to DB tables. This is the pattern the
Admin CC should extend (not replace) for preview-only modules until the DB readmodel exists.

### 1.5 Tests

Vitest root config; `packages/core` has **371 passing tests** (incl. R2 use-cases, review workflow,
invite, passport, magazine, report-export, check-in). No admin-specific contract tests yet.

### 1.6 Gap summary vs owner spec

| Requirement | State |
|---|---|
| Separate origin/port for admin | ❌ (single `apps/web` on :3000) |
| Independent auth/session | ❌ (shares public session) |
| MFA (TOTP) + forced first-login change | ❌ |
| RBAC (fine-grained permissions, maker-checker) | ❌ (`role === "admin"` only) |
| Finance ledger / wallet / settlement | ❌ |
| Feature flags / central settings | ❌ |
| SMS/email panel + providers | partial (SMS adapter exists, no admin panel) |
| Analytics (NLRFM/cohort/retention) | partial (report builder; no NLRFM/cohort) |
| Observability (alerts/incident/webhooks) | ❌ (audit_log only) |

---

## 2. Architecture map (proposed — for approval)

### 2.1 Shape: one backend, two origins, no second disconnected system

The non-negotiable "no second disconnected backend" means the Admin CC **shares the same database,
the same `@planchie/core` domain layer, and the same design tokens** as the public platform. It is a
**separate Next.js app** (`apps/admin`) with its own session/auth surface, not a fork of the domain.

```
                    ┌────────────────────────────┐
                    │   Postgres 16 (single DB)  │  ← shared, one source of truth
                    └──────────▲─────────────────┘
                               │ drizzle (packages/db)
                    ┌──────────┴─────────────────┐
                    │   @planchie/core (domain)  │  ← shared use-cases, invariants
                    └──────────▲─────────────────┘
              ┌────────────────┴────────────────┐
        public app (3000)                  admin app (3001)
        planchie.com                      admin.planchie.com
        session: planchie_session         session: __Host-planchie_admin
```

- **Public app** keeps its current auth and API.
- **Admin app** exposes admin-only readmodels/commands that call the **same** `@planchie/core`
  use-cases; it never bypasses domain invariants (non-negotiable #9/#10).
- **Module isolation:** the admin app lives in `apps/admin` and imports
  `@planchie/core`, `@planchie/db`, and the shared UI kit. It does **not** import `apps/web`
  components.

### 2.2 Independent auth & session

- Separate cookie `__Host-planchie_admin_session` (Secure, HttpOnly, SameSite=Strict, Path=/).
- Separate admin session table (`admin_session`) with its own expiry/revocation.
- OTP stays the entry for the bootstrap admin; after first login, password + TOTP.
- **MFA:** TOTP (time-based, RFC 6238) with recovery codes; enforced at first login.
- **IP allow-listing (optional):** a per-admin `allowed_cidr` list, evaluated server-side.

### 2.3 CSRF / CORS / CSP

- **CSRF:** SameSite=Strict + double-submit token on every state-changing admin route.
- **CORS:** the public API allows **no** cross-origin admin writes; admin origin is the only
  allowlisted origin for admin API, and only for explicit read endpoints.
- **CSP:** strict (`default-src 'self'`; no `unsafe-inline` script), applied to both apps.

### 2.4 Bootstrap (idempotent)

On first boot, if no `Didevar_admin` exists, seed it from
`PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD` (hash only, never logged) with flags
`must_change_password = true`, `mfa_enabled = false`. Re-running never duplicates (unique-name
canonicalization, per standing engineering standard). If the env secret is absent and no admin
exists, the admin app **refuses to start** (fail closed) rather than shipping an open door.

### 2.5 RBAC

Move from `role` to a **permission** model: `role → permissions` (e.g. `super_admin`,
`finance_officer`, `content_editor`, `support_agent`, `viewer`). Sensitive actions (payout,
refund, release, flag toggle) require **maker-checker** (two distinct admins approve).

---

## 3. Capability matrix

| Owner module | Today | Gap | Proposed approach |
|---|---|---|---|
| Marketplace (users/orgs/plans/groups/orders/tickets/complaints) | plans/orders/tickets/reports exist; no admin CRUD surface | admin readmodels + moderation actions | Phase 3–4; reuse core use-cases |
| Finance (transactions/gateway/commission/refund/settlement/wallet/ledger) | none | immutable integer-minor-units ledger + idempotency keys | Phase 5; schema-first, maker-checker |
| Content (blog/banner/campaign/SEO/stickers) | content/banner/magazine admin exist | blog/campaign/SEO/sticker-library admin | Phase 4; extend existing content admin |
| Communications (SMS/email/templates/delivery/providers) | SMS adapter exists, no panel | template CRUD, delivery reports, provider mgmt | Phase 6 |
| Product (feature flags/central settings/release) | none | `feature_flag` + `system_config` tables + admin UI | Phase 6 |
| Reporting (revenue/NLRFM/return/churn/cohort/organizer) | report builder (4-state metrics) exists | NLRFM, cohort, churn, revenue | Phase 7; readmodels over existing tables |
| Observability (logs/errors/trace/queue/alerts/webhooks/incident) | `audit_log` only | structured logs, alerting, incident, webhooks | Phase 8; start from `audit_log` |

---

## 4. Risk register (OWASP-aligned)

| # | Risk | Sev | Mitigation | Phase |
|---|---|---|---|---|
| R1 | Bootstrap password leaked via log/Git | Critical | env-only, hash-only, never logged; startup refuses without secret | 1 |
| R2 | Session hijack / fixation | High | `__Host-` cookie, SameSite=Strict, server-side session, rotation on privilege change | 1 |
| R3 | Privilege escalation (no RBAC) | High | permission model + server-side check on **every** admin route | 1 |
| R4 | MFA bypass | High | TOTP enforced at first login; recovery codes single-use | 1 |
| R5 | CSRF on state-changing admin ops | High | SameSite=Strict + double-submit token | 1 |
| R6 | Financial double-spend / overselling | Critical | integer minor units, immutable ledger, idempotency keys, maker-checker | 5 |
| R7 | Insufficient logging / non-repudiation | Medium | every sensitive admin action → `audit_log` with actor + snapshot | 2 |
| R8 | Insecure deserialization of feature flags | Medium | typed schema, allowlist, no eval | 6 |
| R9 | Webhook SSRF / secret leak | High | allowlisted targets, signed payloads, egress control | 8 |
| R10 | Public/admin data bleed | High | separate origin + CORS + CSP; no cross-cookie | 1 |

---

## 5. Phased plan (0–9)

- **Phase 0 (this doc):** audit, architecture, capability matrix, risk register → owner approval.
- **Phase 1 — Foundation:** `apps/admin` scaffold, independent origin + session + cookie, bootstrap
  admin, forced password change + TOTP MFA, RBAC permission model, security-event logging.
- **Phase 2 — Admin shell + audit trail:** design-system shell, global search/command center, admin
  audit-log reader.
- **Phase 3 — Marketplace readmodels:** users, organizers, plans, groups (read + moderation).
- **Phase 4 — Marketplace ops + content:** orders/tickets/complaints; blog/banner/campaign/SEO/stickers.
- **Phase 5 — Finance:** immutable ledger, wallet, commission, refund, settlement (maker-checker).
- **Phase 6 — Communications + product:** SMS/email panel; feature flags + central settings.
- **Phase 7 — Reporting:** revenue, NLRFM, return, churn, cohort, organizer performance.
- **Phase 8 — Observability:** logs/errors/trace/alerts/webhooks/incident.
- **Phase 9 — Hardening:** security/financial/API/E2E/a11y test suite, rate-limiting, production
  readiness, penetration review.

---

## 6. Critical decisions (need owner input)

1. **Origin:** separate subdomain `admin.planchie.com` (recommended) vs same-origin path `/admin`.
   Separate origin is required by the owner's production requirement and isolates cookies/CSP.
2. **App shape:** new `apps/admin` Next.js app (recommended) vs route prefix inside `apps/web`.
   Recommended: separate app, shared `@planchie/core`/`@planchie/db`/UI kit — one backend, two faces.
3. **MFA method:** TOTP via authenticator app (recommended; no SMS for MFA — SMS is a delivery
   channel, not a second factor).
4. **RBAC roles:** confirm the initial role set (`super_admin`, `finance_officer`,
   `content_editor`, `support_agent`, `viewer`) and which actions need maker-checker.
5. **Finance granularity:** confirm integer-minor-unit (IRR) + immutable ledger + idempotency keys
   (matches non-negotiable #9), and the settlement schedule.
6. **Analytics engine:** computed readmodels over Postgres (recommended for v1) vs a dedicated
   analytics store — defer the store until volume demands it.

---

## 7. External dependencies (owner must provide / approve)

- `PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD` — set **only** in the production secret manager (never in repo).
- Admin **domain/SSL** decision for `admin.planchie.com`.
- **TOTP secret** storage strategy (encrypted at rest) — confirm acceptable.
- **Rate-limit** budget for admin endpoints (Redis already available).
- **IP allow-list** CIDRs (optional) for admin access.

---

## 8. Acceptance for Phase 0

- [ ] Owner approves architecture shape (decision #1/#2).
- [ ] Owner approves RBAC role set + maker-checker scope (decision #4).
- [ ] Owner approves finance granularity (decision #5).
- [ ] Owner provides/confirms external dependencies (§7).

> Next step after approval: **Phase 1 — Foundation** (separate admin app, independent session,
> bootstrap + forced password/MFA, RBAC, security-event logging), delivered as a vertical slice
> with tests before any broader admin surface.
