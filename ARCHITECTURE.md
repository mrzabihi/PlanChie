# PlanChie — Architecture (as built)

> This documents the **actual** current architecture, not a target. Update it
> whenever modules, APIs, or schemas change. Decisions live in `docs/decisions/`.
> Engineering rules live in `docs/engineering/CONSTITUTION.md`.

Last reviewed: 2026-12-12.

---

## 1. Shape of the system

A **modular monolith** delivered as a pnpm workspace. Two Next.js apps share one
domain core and one database schema. No microservices in v1.

```
PlanChie/
├─ apps/
│  ├─ web/        Next.js 15 App Router — public site + product + PWA (port 3000)
│  └─ admin/      Next.js 15 App Router — Admin Control Center (port 3001)
├─ packages/
│  ├─ core/       Domain: use-cases, entities, pure logic, dev stores
│  ├─ db/         Drizzle schema + SQL migrations + migration runner
│  └─ shared/     Errors, Result, ids — dependency-free primitives
├─ scripts/       E2E, snapshots, audits, sticker sync
└─ docs/          architecture, decisions (ADRs), engineering, execution
```

**Dependency direction:** `apps/* → core → db, shared`. `shared` depends on
nothing. `core` never imports from `apps`. The admin app talks to the web app's
data through an internal service-token bridge, never a second store.

## 2. Technology

| Concern | Choice |
|---|---|
| Runtime | Node 20 (dev), Node 22 (CI) |
| Framework | Next.js 15 App Router (React 19), RSC + client islands |
| Language | TypeScript, strict |
| DB | PostgreSQL 16 + pgvector |
| ORM | Drizzle ORM (parameterized queries only) |
| Auth (public) | Phone + OTP, HMAC-hashed, HttpOnly session cookie |
| Auth (admin) | Username + password (scrypt) + TOTP, separate identity realm |
| Styling | Hand-written CSS with design tokens; RTL-first |
| Motion | GSAP + Lenis (content pages), CSS transitions elsewhere |
| Maps | MapLibre + Neshan proxy (server-side key) |
| Logging | pino, structured, redacted |
| Tests | Vitest (unit/integration/DB-invariant), Playwright (E2E) |

## 3. Domain modules (`packages/core/src`)

Each module is a folder of use-cases + entities + pure domain logic. The barrel
`packages/core/src/index.ts` re-exports the public surface. Client code must
import value-free subpaths (e.g. `@planchie/core/artwork`) to avoid pulling
Postgres into the browser bundle.

| Module | Responsibility |
|---|---|
| `plan` | Plan lifecycle: draft → publish → cancel/archive; read models |
| `channel` / `channel-admin` | Channel/Plan/Occurrence hierarchy, admin ops |
| `occurrence` | Occurrences (sessions) of a plan |
| `check-in` | **Admission tickets**: HMAC credential, issue, admit, void |
| `invite` | Invite links: shell (public-safe), unlock, authorized view |
| `order` | Orders, payment verification, idempotency |
| `membership` | Plan membership + status transitions |
| `discovery` | Discovery filters, ranking, rate-limited search |
| `search` | Search read models |
| `geo` | Neshan config, geocoding, region, SSRF-guarded fetch |
| `magazine` | Articles, review workflow, showcase, leagues, memories, video |
| `passport` | Experience passport |
| `profile` | User profile, interests |
| `reputation` | Three-identity reputation |
| `disclosure` | Progressive disclosure of private plan fields |
| `view-key` | Scoped guest view keys |
| `device-subscription` | Push device subscriptions |
| `operations` | Ops/attention queues |
| `admin` | Admin identity, RBAC permissions, sessions, TOTP, encryption |
| `admin-bridge` | Read models served to the admin app over the service token |
| `artwork` | Sticker/art registry resolution (client-safe) |
| `jalali` | Persian calendar formatting |
| `auth` | OTP, sessions, crypto, rate limiting, dev store |

## 4. Data layer (`packages/db`)

- **Schema** in `src/schema/*.ts`, one file per bounded area, re-exported from
  `schema/index.ts`. Tables use UUID PKs, `timestamptz`, explicit FKs, check
  constraints, and unique indexes for de-dup.
- **Migrations** in `migrations/NNNN_*.sql`, applied in order by
  `src/migrate.ts` (Drizzle migrator, `lock_timeout`/`statement_timeout` set).
  Only journaled migrations run. Extensions first, invariants last.
- **Invariants** (money, capacity, membership) are enforced by DB triggers and
  covered by DB-invariant tests that run in CI against a real Postgres.

Key tables: `user`, `plan`, `plan_membership`, `order`, `ticket`, `check_in`,
`invite`, `channel`, `occurrence`, `article`, `admin_account`, `admin_session`,
`audit_log`, `device_subscription`, `passport`, `user_profile`.

## 5. Web app (`apps/web`)

Route groups:

- `(marketing)` — landing, public marketing pages.
- `(auth)` — login/OTP.
- `(product)` — the signed-in app: home, discover, map, calendar, plans, groups,
  invites, tickets, scan, profile, passport, magazine, albums, friends, debts,
  notifications, settings, support, admin.
- `invite/[id]` — public-safe invite page (outside the product shell).
- `api/*` — route handlers (see §7).

**Rendering policy:** content and SEO surfaces are server-rendered (RSC) with
real metadata; interactive islands are small client components. Browser-only
libraries (maps, canvas, QR, geolocation) load inside client boundaries only.
Private data never enters public HTML or shared caches.

**Design system:** tokens in `globals.css`; product shell styles in
`(product)/app.css`; per-feature CSS colocated. RTL-first, mobile-first,
`prefers-reduced-motion` respected. Liquid Glass is used sparingly (sidebar,
mobile nav, floating panels) with opaque, readable fallbacks.

## 6. Admin app (`apps/admin`)

Separate process and identity realm. Edge middleware checks cookie presence for
fast routing; real session validation and RBAC happen in server components and
route handlers (Node runtime). The admin app reads live data from the web app via
`/api/internal/admin/*` guarded by `ADMIN_SERVICE_TOKEN` (timing-safe compare).
When the token is unset the bridge returns 503 and the UI shows an honest
"not configured" state — never fabricated numbers.

## 7. API surface (`apps/web/src/app/api`)

Route handlers grouped by area: `auth`, `plans`, `groups`, `invites`, `tickets`,
`check-in`, `discovery`, `magazine`, `neshan`, `weather`, `reports`,
`reputation`, `account`, `admin/*`, `internal/admin/*`, `health`, `ready`.

**Every protected endpoint** resolves the session server-side and checks
authorization independently of the UI. Errors are mapped to consistent status
codes with Persian `message_fa`; stack traces never reach the client. Owner-only
resources return 404 (not 403) to foreign ids to prevent enumeration.

## 8. Security posture (current)

Implemented: HttpOnly/SameSite/Secure cookies; scrypt admin passwords with
timing-equalized login; TOTP MFA for admins; AES-256-GCM for TOTP secrets at
rest; timing-safe service-token compare; rate limiting on OTP, discovery, and
invite unlock; SSRF-guarded Neshan fetch; pino redaction of tokens/OTP/phone;
`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` headers;
gitleaks in CI; owner-scoped reads; HMAC ticket credentials with no PII.

Known gaps (tracked in `DEVELOPMENT_LOG.md` §Backlog): no CSP yet; no CSRF token
on cookie-authenticated state changes (relies on SameSite); no rate limit on
`/api/tickets` and `/api/check-in`; admin password hashing is scrypt not
Argon2id; no automated RBAC/CORS/secret gate beyond gitleaks (being added).

## 9. Testing

- `packages/core/**/*.test.ts` — unit + domain + DB-invariant (Vitest).
- `apps/web/src/lib/**/*.test.ts` — pure helpers (breadcrumbs, Persian text,
  stickers, phone, domains).
- `scripts/e2e-*.mjs` — API-level E2E (groups, plans, invites, admin).
- `scripts/snapshot-web.mjs` — secret-free HTML snapshots for visual QA.
- CI (`.github/workflows/ci.yml`): typecheck → lint → migrate → test → build,
  plus a gitleaks secret scan.

## 10. Environments & config

All configuration is environment variables; nothing secret is committed. Dev
runs in "dev-no-DB" mode (`AUTH_DEV_MODE=1`, non-prod) with in-memory stores on
`globalThis`; production uses Postgres. CI provisions a real Postgres service.
See `.env.example` files per app for the full variable list.
