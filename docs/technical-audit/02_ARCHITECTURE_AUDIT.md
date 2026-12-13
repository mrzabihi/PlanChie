# 02 — Architecture Audit

> Current architecture, module boundaries, coupling, dependency direction, and recommendations.
> Grounded in `packages/core/src/**`, `packages/db/src/schema/**`, and ADR-0005 (module boundaries).

## 1. Architecture style

**Modular monolith** — the correct choice for this product and team size (ADR-0005). No
microservices, no Kubernetes, no message broker. This is deliberate and appropriate: the
product is a single marketplace with one identity model and one transactional database.

```
apps/web (Next.js App Router)          apps/admin (Next.js App Router)
   │  route handlers + RSC                │  route handlers + RSC
   ▼                                      ▼
packages/core (domain + usecases)  ◄──  packages/core/admin
   │                                      │
   ▼                                      ▼
packages/db (Drizzle schema + migrations) ── Postgres 16
```

## 2. Domain boundaries (packages/core/src)

| Module | Responsibility | Depends on |
|---|---|---|
| `auth` | OTP, public sessions, crypto | db, shared |
| `admin` | Admin auth, RBAC, sessions, provisioning | db, shared |
| `admin-bridge` | Dev read-models for the admin bridge | db |
| `plan` | Plan lifecycle, disclosure, routing | db, shared |
| `occurrence` | Sessions/occurrences | db |
| `commerce` | Orders, payments, tickets, check-in | db |
| `discount` | Discount codes + redemption | db, plan |
| `donation` | Donation intent (pure) | — |
| `badges` | Badge/stamp rules (pure) | — |
| `invite` | Invitations, access grants | db, plan |
| `passport` | Stamps, memories | db |
| `magazine` | Articles, leagues, showcase | db |
| `notification` | In-app notifications + scheduler | db |
| `profile` | Identity, avatars, completion | db |
| `discovery` | Search, filters, privacy | db, plan |
| `reputation` | Ratings | db |

**Dependency direction:** apps → core → db/shared. Core never imports from apps. Domain
modules are framework-free (enforced by eslint `no-restricted-imports` on `domain/**`).

## 3. Strengths

1. **Clear layering** — route handlers are thin; business rules live in usecases.
2. **Pure domain modules** — `donation`, `badges`, `routing`, `disclosure` are IO-free and
   trivially testable.
3. **Dev/DB parity** — every usecase has a dev-store path and a Drizzle path implementing the
   same rules (`isDevNoDbMode`), so tests run without Postgres.
4. **Admin bridge** — admin reads real data via a service token, never a second store.
5. **No circular dependencies** observed in the module graph.

## 4. Weaknesses / risks

| ID | Finding | Severity | Evidence |
|---|---|---|---|
| ARC-1 | Dev-store and DB paths are hand-mirrored; drift is possible | MEDIUM | `*/dev-store.ts` vs `*/repository.ts` |
| ARC-2 | Some read-models live in `admin-bridge` (dev) and `api/internal/admin` (prod) — two code paths | MEDIUM | `packages/core/src/admin-bridge`, `apps/web/src/app/api/internal/admin` |
| ARC-3 | No formal event/outbox for notifications — in-process scheduler only | LOW | `notification/**` |
| ARC-4 | `packages/core` barrel export pulls `node:crypto`/`postgres` into client bundles if imported carelessly | MEDIUM | mitigated by subpath exports (`@planchie/core/weather`) |
| ARC-5 | No API versioning strategy documented | LOW | `apps/web/src/app/api/**` |

## 5. Recommendations

1. **ARC-1** — add a shared "rules" module per domain that both dev-store and DB path call, so
   the rule exists once. (Incremental; do per-domain as touched.)
2. **ARC-2** — converge the admin read-models behind one interface with a dev and a DB adapter.
3. **ARC-4** — keep the subpath-export discipline; add a lint rule or test that fails if a
   client component imports the core barrel.
4. **ARC-5** — document the API versioning decision in an ADR (URL prefix vs header).

## 6. What must not change without an ADR

- Modular monolith (no microservices).
- Single Postgres source of truth (no second DB).
- Admin as a separate app/origin (trust boundary).
- Dev/DB parity requirement.
