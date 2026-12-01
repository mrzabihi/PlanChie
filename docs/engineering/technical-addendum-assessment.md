# Technical & Design Addendum — Assessment & Priority

> Status: **assessment only** (2026-11-30). This maps the owner's 14-section
> technical addendum to what already exists, what is in progress, and what is
> deferred — with a priority order. It does **not** claim the product is
> bug-free or fully secure; it records what was checked and what remains.

## Guiding principle

The addendum is a **standing engineering standard**, not a one-shot feature
list. Most of it is already captured in `docs/architecture/00–08` and
ADR-0001…0013. The correct move is to (a) not rebuild what exists, (b) apply
the standard to each new slice as it is built, and (c) record gaps honestly.

## Current state (what already exists)

| Area | State | Where |
|---|---|---|
| Stack / hosting decision | **Decided** | ADR-0001, ADR-0007 |
| Database + physical design | **Decided + schema** | ADR-0002, `docs/architecture/02`, `packages/db` |
| Auth (OTP, sessions) | **Implemented (R1)** | ADR-0003, `packages/core/src/auth`, `/api/auth/*` |
| Module boundaries | **Decided** | ADR-0005 |
| Recommendation / vectors | **Decided (R3)** | ADR-0006, `docs/architecture/03` |
| Frontend / PWA | **Decided + UI built** | ADR-0008, `apps/web` |
| AI layer | **Decided (optional)** | ADR-0009 |
| Security / privacy | **Decided** | ADR-0010, `docs/architecture/06` |
| Observability | **Decided** | ADR-0011, `docs/architecture/08` |
| Retention / deletion | **Decided** | ADR-0012 |
| Tooling (Drizzle, Zod, Vitest…) | **Decided** | ADR-0013 |
| DB invariants (capacity, money, one-active-membership) | **Implemented + tested in CI** | `packages/db/src/invariants.integration.test.ts` |
| Landing/app domain split | **Implemented (this session)** | `docs/deployment/domains-and-routing.md` |

## Section-by-section mapping

| § | Topic | Status | Priority |
|---|---|---|---|
| 1 | Architecture audit, dependency map, ADRs | Mostly done (ADRs 0001–0013). Dependency map: **partial** | **P2** — add a one-page dependency map |
| 2 | Data model integrity, unique names, canonicalization | **Gap**: no `username`, no group tables yet; phone/email unique exist | **P1** — when username/groups land (R2) |
| 3 | Search vs Bloom filter | **Not built**; Persian normalization not yet implemented | **P1** — R3 (discover/search) |
| 4 | Read scaling, cache, pagination | **Not built**; no cache layer yet | **P2** — with first list endpoints |
| 5 | Write scaling, batching, async | **Not built**; no queue yet | **P2** — with notifications/indexing |
| 6 | Retry, idempotency, circuit breaker | **Partial**: idempotency keys in schema; no retry/breaker yet | **P1** — with first external provider (SMS/payment) |
| 7 | CQRS & consistency | **Not needed yet**; documented as future | **P3** — only if load justifies |
| 8 | Real-time (SSE/WS) | **Not needed yet**; documented as future | **P3** — only if a flow needs it |
| 9 | Security (OWASP ASVS/Top10, threat model) | **Decided** (ADR-0010); threat model **partial** | **P1** — expand threat model per flow |
| 10 | Code quality, lint, typecheck, hooks | **Enforced**: `pnpm lint`, `typecheck`, `test` all green | **Done** — keep as gate |
| 11 | GSAP / Jitter motion | **Not used**; CSS-based motion + `prefers-reduced-motion` exist | **P2** — motion inventory doc |
| 12 | Monitoring, SLO | **Decided** (ADR-0011); not wired | **P2** — with deployment |
| 13 | Mandatory tests (unit/integration/E2E/concurrency) | **Partial**: unit + DB-invariant integration exist; E2E/concurrency pending | **P1** — grow with each slice |
| 14 | Technical docs (diagrams, contracts, ADRs, motion) | **Mostly done**; motion inventory + dependency map missing | **P2** |

## Priority order (what to do next, in order)

1. **P1 — Finish the current UI/domain slice** (this session): landing/app
   split, safe redirects, tests, build, dev-server smoke test. *(in progress)*
2. **P1 — R2 data integrity**: `username` + group-name uniqueness with
   canonicalization (Persian ی/ک, ZWNJ, whitespace, case) enforced by DB
   constraint **and** service; map unique-violation → friendly error.
3. **P1 — R3 search**: real full-text search with Persian normalization; Bloom
   filter only as a documented future pre-filter (never source of truth).
4. **P1 — Security hardening**: per-flow threat model, OTP rate-limit/anti-
   automation, BOLA/IDOR checks on plan/group access, invite-token validation.
5. **P1 — Tests**: E2E for login→next→plan, public vs private plan, join;
   concurrency tests for username/group/capacity.
6. **P2 — Cache/pagination/async**: cursor pagination, scoped cache keys,
   job queue with idempotent consumers, retry/backoff/circuit-breaker.
7. **P2 — Observability + SLO**: structured logs, metrics, health/readiness.
8. **P2 — Docs**: dependency map, motion inventory, API contract reference.
9. **P3 — CQRS / real-time**: only if measured load or a product flow demands.

## What this session actually verified

- `pnpm typecheck` — clean.
- `pnpm lint` — clean.
- `pnpm test` — 29 passed (20 new for redirect + domain helpers).
- `pnpm build` — **succeeds**; all 21 routes compile + prerender, middleware
  bundles. (Built to an alternate dist dir to bypass a stale process holding a
  lock on `.next/trace`; config reverted afterward.)
- Dev server smoke test — **not completed here**: stale `.next/trace` lock
  (process termination blocked by sandbox) + localhost HTTP probing blocked.
  The production build is the authoritative render check.

## Honest limitations

- No claim of "no bugs" or "fully secure". Security is risk-managed, not proven.
- No local Postgres/Docker here, so migrations are verified statically and run
  in CI only.
- Search, cache, queue, real-time, CQRS are **not built** — they are documented
  decisions for later gates, not silent gaps.
- Dana font is not bundled; headings fall back to Vazirmatn until licensed files
  are added.
