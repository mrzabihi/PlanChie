# PlanChie? (پلن چیه؟) — Project Instructions

> **Read `PROJECT_KNOWLEDGE.md` first.** It is the complete, self-contained knowledge base for
> this product. The four source documents in the project root are the authority when exact
> wording matters; `PROJECT_KNOWLEDGE.md` is the fast reference.
>
> **Before building or changing any UI, read `DESIGN.md`.** It is the durable design rulebook
> (surfaces, color, type, RTL, illustration, motion, interaction) distilled from owner
> corrections, each rule with its why.

## What we are building

**PlanChie?** — a Persian, RTL-first experience discovery and collective planning platform,
delivered as a **web app + installable PWA**. The pilot is Tehran.

- **Promise:** «از یه کاری کنیم → یه پلن واقعی»
- **Central entity:** the **Plan** — not Event, not Booking.
- **North Star:** Verified Completed Participations per week.
- **Value cycle:** Inspiration → Discovery → Decision → Planning → Invitation → Experience →
  Memory → Better Discovery.

## Source documents (project root)

| File | Role |
|---|---|
| `PRODUCT_MASTER_PLAN_CHIYE.md` | Strategy, layers, non-negotiables, domain model, KPIs |
| `PLANCHIYE_RFP_PRD_MASTER_V2.md` | Full PRD/RFP, modules, recommendation, AI, design system, roadmap |
| `PLANCHIE_GLOBAL_BRAND_VISUAL_IDENTITY_V1.md` | Brand, personality, color/type/motion, Chiyo, Amber Path |
| `PLANCHIE_GINI_PRODUCT_WORKFLOW_GHERKIN_BLUEPRINT.md` | Actors, permissions, state machines, 21 epics, R0–R10 |

**Brand assets:** `Visual Identity/IMG_4821.JPG` and `IMG_4822.JPG` are the real brandbook
(logo lockups, Chiyo poses, palette, typography, iconography, Do & Don't). They override the
brand doc's *proposed* palette. Only JPG exists — vector SVG has not been extracted yet.

**Conflict precedence:** explicit recent owner decision → brand doc → RFP/PRD → Gherkin
blueprint → actual repo state → Gini proposals → assumptions. If the brand doc conflicts with
**security, payment, privacy, accessibility, or data accuracy**, those win.

## Non-negotiables (never violate)

1. Plan-centric, not transaction-centric. The product is valuable even with zero ticketed events.
2. Free and low-cost experiences matter as much as paid ones.
3. Quality and trust before quantity.
4. Browsing, discovery, and the magazine work **without signup**. Guests can vote/answer
   availability via a scoped link; purchase and account ownership require login.
5. **No fabricated data.** Every time-sensitive datum carries source, `checked_at`, confidence,
   `recheck_due`. No fake places, prices, times, capacities, photos, routes, events, or reviews.
6. Recommendations are explainable; **hard constraints are never violated** by AI or soft ranking.
7. **Privacy by default.** No public feed, followers, DM, live location, or public attendance.
   Private Plans never leak into search, sitemap, autocomplete, or unauthorized APIs.
8. **Paid membership only after server-side verified payment.** A browser redirect is not proof.
9. **No overselling** under concurrency. All money/membership operations are idempotent.
10. **AI never changes** payment, membership, capacity, permission, or moderation state, never
    invents facts, and always has a deterministic fallback.
11. Social connection is opt-in and mutual-consent.
12. Support is evidence-based, not a decorative badge. Sponsored content is labeled and never
    buys editorial rank.
13. Mobile, RTL, accessibility (WCAG 2.2 AA), and weak-network first.
14. No critical dependency on an external API. The product works without AI or any provider.
15. **The location-pin logo is protected** — no redesign without explicit owner approval. The
    rejected road-shaped smile must not return. Chiyo (the living pin mascot) is restrained:
    never on every card, never in checkout.
16. **Use the real brandbook palette** (Cream/Gold/Earth/Ink + Night) from `Visual Identity/`,
    not the brand doc's proposed Amber/Pomegranate/Sage palette — those remain only as status
    colors. Typography is Dana (headings) + Vazirmatn (body).

## Working rules

- **No implementation before the R0 blueprint is approved** (product map, ERD, permission
  matrix, state machines, story map). The stack and hosting are still **Open Decisions** — do not
  assume Next.js/React or any framework without an owner decision recorded as an ADR.
- **Audit before you build.** Read the existing structure, pages, DB, API, tests, docs, and debt.
- **Do not violate a settled decision without a reason.** Do not present an assumption as a fact.
  Do not fabricate data.
- **Justify every abstraction, dependency, or service** before adding it. Prefer a modular
  monolith; microservices are out of scope for v1.
- **Record significant architecture decisions as ADRs** in `docs/decisions/`.
- **Every phase ends with a demo, tests, and an acceptance report.**
- **Do not spend money, deploy publicly, or make destructive changes without owner approval.**

## Specialist agents (use them proactively)

| Agent | Use for |
|---|---|
| `planchie-cto` | Stack/hosting, architecture, ADRs, release gates, trade-offs |
| `planchie-product-manager` | Stories, acceptance criteria, backlog, scope, release mapping |
| `planchie-backend-engineer` | APIs, domain logic, authz, payments, webhooks, idempotency |
| `planchie-database-architect` | Schema, migrations, invariants, concurrency correctness |
| `planchie-infra-architect` | Hosting, CI/CD, secrets, observability, backups, offline scanner |
| `planchie-frontend-engineer` | Pages, components, PWA, RTL, performance, accessibility |
| `planchie-product-designer` | Flows, screens, states, design system, Living Playground |
| `planchie-graphic-designer` | Icons, Chiyo, Amber Path, photography, share cards |
| `planchie-qa-engineer` | Test strategy, acceptance, races, release sign-off |
| `planchie-test-engineer` | Automated unit/integration/contract/E2E/concurrency tests |
| `planchie-cmo` | Positioning, messaging, launch narrative, content strategy |
| `planchie-growth-hacker` | Funnels, activation, retention, honest experiments |

Generic helpers also available: `database-architect`, `test-engineer`, `devops-engineer`,
`error-detective`, `documentation-expert`, `search-specialist`, `task-decomposition-expert`,
`deployment-engineer`, `api-documenter`, `mcp-expert`, plus the `ecc:*` review/audit agents.

## Environment notes

- Windows, PowerShell 5.1 primary shell (no `&&`/`||`/ternary); a Bash tool is also available.
- Node v20.20.2, npm/npx available.
- Compound shell commands and script execution may be blocked by the sandbox classifier — prefer
  single-purpose commands or the dedicated file tools (Read/Write/Edit/Glob/Grep).
- `.claude/settings.local.json` contains PostToolUse hooks that **auto-commit every Write/Edit**
  when the folder is a git repo. They are inert while `d:\PlanChie` is not a git repository.
  Review them before running `git init`.

## Engineering constitution (permanent, mandatory)

The full CTO engineering constitution lives in **`docs/engineering/CONSTITUTION.md`**. It is
binding for Claude Code, Simo CLI, and every agent. Read it before any development session.
The short form:

- **Priority order:** Security > Data Integrity > Correctness > Maintainability > Performance >
  UX > Speed. Never invert it.
- **Zero trust:** server-side authN + authZ on every protected endpoint; RBAC; IDOR/BOLA
  prevention (owner-scoped reads, 404 on foreign ids); strict input validation; rate limiting;
  parameterized queries only; no secrets in source/bundles/logs; env-only config.
- **Data integrity:** migrations only; FKs/constraints/indexes; transactions for multi-step
  critical ops; idempotency for money/membership; unique indexes for de-dup; audit trails.
- **Workflow:** inspect → understand → plan → implement incrementally → test → review
  regressions → update docs. Never rewrite working code blindly; never make unrelated changes;
  never claim done before verifying.
- **Definition of Done:** correct implementation, no TS errors, no lint errors, passing tests,
  no security regression, verified authorization, no unintended DB changes, functional UI
  states, updated docs, successful production build.
- **Persian UI punctuation rule:** user-visible Persian text must not use the Latin `.` or the
  dashes `- – —` as sentence/clause separators. Enforced by `scripts/audit-ui-text.mjs`.

**Living docs:** `ARCHITECTURE.md` (actual architecture), `DEVELOPMENT_LOG.md` (changes,
migrations, tests, known issues, remaining work), `docs/decisions/` (ADRs).

**Automated gates** (`pnpm verify` runs them): `scripts/audit-ui-text.mjs` (Persian
punctuation), `scripts/audit-security.mjs` (secrets, wildcard CORS, unauthenticated routes,
cookie flags), `pnpm audit` (dependency CVEs), plus typecheck, lint, tests, build.

## Current status (2026-12-12)

- R0–R2 closed; CIMO channels/tickets, magazine, admin panel, and the mobile-first redesign
  are implemented. Admission ticket + real QR + scanner landed (owner-only QR, HMAC credential
  with no PII, host-scoped race-safe check-in).
- Next: notification system (#26), admin IAM (#27), admin BI dashboard (#28), and the
  engineering-constitution follow-through (#29).
