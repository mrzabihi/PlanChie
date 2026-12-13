# 01 — System Inventory

> Evidence-based inventory of the PlanChie platform as it exists in the repository at
> commit `3909efd`. Every claim below is backed by a file path or a command whose output
> is reproducible. Nothing here is assumed from documentation.

## 1. Repository shape

- **Monorepo** — pnpm workspaces (`pnpm@9.12.3`), Node `>=20.11.0`, `"type": "module"`.
- **Apps:** `apps/web` (public PWA, port 3000), `apps/admin` (Admin Control Center, port 3001).
- **Packages:** `packages/core` (domain + usecases), `packages/db` (Drizzle schema + migrations),
  `packages/shared` (errors, types), `packages/config` (shared config).

## 2. Frontend

| Item | Evidence |
|---|---|
| Framework | Next.js App Router (`apps/web/next.config.ts`, `apps/web/src/app/**`) |
| React | 19 (`reactStrictMode: true`) |
| Routes (pages) | 49 `page.tsx` under `apps/web/src/app` |
| API routes | 70 `route.ts` under `apps/web/src/app/api` |
| Styling | Global CSS + per-surface CSS (`app.css`, `landing.css`, `globals.css`); no Tailwind |
| RTL | `dir="rtl"` at root layout; Persian-first copy |
| PWA | `apps/web/public/sw.js` (build-id-keyed cache, network-first HTML, API never cached), `apps/web/src/app/manifest.ts` |
| Images | `images.unoptimized: true` (alpha-preserving brand art) |

## 3. Backend

| Item | Evidence |
|---|---|
| Runtime | Next.js route handlers (Node runtime) |
| Domain layer | `packages/core/src/**` — usecases + pure domain modules |
| Validation | `zod` (schemas in usecases) |
| Errors | `@planchie/shared` `AppError`/`Errors` with `.httpStatus` + `.toJSON()` |
| Auth (public) | Phone OTP (`packages/core/src/auth/**`), opaque session cookie |
| Auth (admin) | Username + password (scrypt) + TOTP, separate session store (`packages/core/src/admin/**`) |
| Admin↔web bridge | `ADMIN_SERVICE_TOKEN` → `apps/web/src/app/api/internal/admin/**` |

## 4. Database

| Item | Evidence |
|---|---|
| Engine | PostgreSQL 16 (ADR-0002) |
| ORM | Drizzle ORM (`packages/db/src/schema/**`) |
| Tables | **57** `pgTable` definitions across 20 schema files |
| Migrations | **30** SQL files (`packages/db/migrations/0000…0029`), journaled |
| Dev mode | In-memory dev stores (`isDevNoDbMode`) mirroring DB rules — no local Postgres required |
| Vector | pgvector planned (ADR-0006); no embedding table yet |

Schema files: `_shared, access, admin, audit, channel, commerce, content, device, disclosure,
discount, identity, invite, magazine, membership, notification, occurrence, passport, plan,
reputation, user-profile`.

## 5. Integrations (external)

| Service | Purpose | Evidence | State |
|---|---|---|---|
| Neshan | Maps / geocoding | `https://api.neshan.org` via `/api/neshan` proxy | key-gated |
| Open-Meteo | Weather rail | `https://api.open-meteo.com` | live, keyless |
| Google Maps / Waze | Routing deep links | pure URL builders (`packages/core/src/plan/routing.ts`) | live, keyless |
| Payment gateway | Charges | none wired | **R5-gated (not active)** |
| SMS / Email / Push | Notifications | in-app only | **providers not configured** |

## 6. Background jobs

- Notification scheduler (`packages/core/src/notification/**`) — in-process scheduler.
- No external queue/worker (no Redis/Kafka) — deliberate (modular monolith, ADR-0005).

## 7. Storage

- Brand art served from `apps/web/public/brand/**` (static).
- No object storage adapter yet (uploads are URL-based / deferred).

## 8. Admin panel

- 20 `page.tsx` routes under `apps/admin/src/app`.
- Separate origin, `__Host-` cookie in prod, scrypt + TOTP, RBAC with per-admin overrides,
  maker-checker permission flags, append-only `admin_security_event`.
- Bridge to real data via `ADMIN_SERVICE_TOKEN` (never a second store).

## 9. Magazine / editorial

- `packages/core/src/magazine/**` + `packages/db/src/schema/magazine.ts` (articles, versions,
  leagues, showcase slots, publish log, slug history, conversion events).

## 10. Tests

- **73** test files (`*.test.ts`), **762 passing / 17 skipped** at `3909efd`.
- E2E scripts: `scripts/e2e-*.mjs` (plans, groups, invites, discount, admin 77/77).
- Gates: `tsc -b`, `eslint`, `vitest run`, `audit:security`, `audit:ui-text`, prod build.

## 11. Documentation

- Root: `ARCHITECTURE.md`, `DEVELOPMENT_LOG.md`, `DESIGN.md`, `PROJECT_KNOWLEDGE.md`, 4 source docs.
- `docs/decisions/ADR-0001…0010`, `docs/engineering/CONSTITUTION.md`.
- **No `docs/technical-audit/` existed before this audit** (created now).

## 12. Deployment / infra

- No Dockerfile, no CI workflow file in repo at audit time (see `09_INFRASTRUCTURE_AUDIT.md`).
- Hosting is an **Open Decision** (ADR-0001) — not yet chosen.
