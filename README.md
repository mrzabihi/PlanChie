# PlanChie? — پلن چیه؟

> **از یه کاری کنیم → یه پلن واقعی**

PlanChie is a Persian, RTL-first experience discovery and collective planning platform,
delivered as a **web app + installable PWA**. The pilot is Tehran.

The central entity is the **Plan** — not an Event, not a Booking.

---

## Status

**R1 — Foundation** is code-complete. See [`docs/r1/R1-ACCEPTANCE.md`](docs/r1/R1-ACCEPTANCE.md).

| Area | State |
|---|---|
| Monorepo (pnpm workspace) | ✅ |
| Database schema + migrations | ✅ written, ⏳ not yet applied to a live Postgres |
| Auth (OTP + sessions) | ✅ |
| RTL shell + design tokens + PWA | ✅ |
| Plan draft domain + My Plans | ✅ |
| CI + observability | ✅ |

## Repository layout

```
apps/web              Next.js 15 App Router, React 19, RTL
packages/core         Domain entities + use-cases (auth, plan)
packages/db           Drizzle schema, client, migrations
packages/shared       Errors, Result, ids
packages/config       Shared config placeholders
docs/                 Blueprint, architecture, ADRs, R1 acceptance
plans/                Construction plans
Visual Identity/      Brandbook (protected logo, palette, Chiyo)
```

## Getting started

```bash
pnpm install
cp .env.example .env          # fill in DATABASE_URL etc.
docker compose up -d postgres redis
pnpm db:migrate
pnpm dev                      # http://localhost:3000
```

### Checks

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

## Documentation

Read [`PROJECT_KNOWLEDGE.md`](PROJECT_KNOWLEDGE.md) first — it is the fast reference for the
whole product. The four source documents in the repo root are the authority when exact wording
matters.

| File | Role |
|---|---|
| `PRODUCT_MASTER_PLAN_CHIYE.md` | Strategy, layers, non-negotiables, domain model, KPIs |
| `PLANCHIYE_RFP_PRD_MASTER_V2.md` | Full PRD/RFP, modules, recommendation, AI, roadmap |
| `PLANCHIE_GLOBAL_BRAND_VISUAL_IDENTITY_V1.md` | Brand, personality, color/type/motion, Chiyo |
| `PLANCHIE_GINI_PRODUCT_WORKFLOW_GHERKIN_BLUEPRINT.md` | Actors, permissions, state machines, epics, R0–R10 |

Architecture decisions live in [`docs/decisions/`](docs/decisions/) (ADR-0005 … ADR-0013).

## Non-negotiables

1. Plan-centric, not transaction-centric.
2. Free and low-cost experiences matter as much as paid ones.
3. Quality and trust before quantity.
4. Browsing, discovery, and the magazine work **without signup**.
5. **No fabricated data.** Every time-sensitive datum carries source, `checked_at`, confidence.
6. Recommendations are explainable; hard constraints are never violated.
7. **Privacy by default.** No public feed, followers, DM, live location, or public attendance.
8. **Paid membership only after server-side verified payment.**
9. **No overselling** under concurrency. All money operations are idempotent.
10. AI never changes payment, membership, capacity, permission, or moderation state.
11. Social connection is opt-in and mutual-consent.
12. Support is evidence-based. Sponsored content is labeled and never buys editorial rank.
13. Mobile, RTL, accessibility (WCAG 2.2 AA), and weak-network first.
14. No critical dependency on an external API.
15. The location-pin logo is protected — no redesign without owner approval.
16. Use the real brandbook palette (Cream/Gold/Earth/Ink + Night), Dana + Vazirmatn.

## License

Proprietary. All rights reserved.
