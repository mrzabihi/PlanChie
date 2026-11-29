# Construction Plan — PlanChie R0 Blueprint → R1 Foundation

> **Mode:** direct (no git repo, no GitHub CLI)
> **Created:** 2026-11-29
> **Objective:** Turn the four PlanChie source documents into an approved R0 blueprint, then
> execute R1 Foundation as a vertical slice.

---

## Pre-flight

| Check | Result |
|---|---|
| git repo | ❌ not a repo → direct mode |
| gh CLI | not used |
| Existing code | none |
| Source docs | 4 `.md` + `PROJECT_KNOWLEDGE.md` + `CLAUDE.md` |
| Brand assets | `Visual Identity/IMG_4821.JPG`, `IMG_4822.JPG` (JPG only) |

---

## Phase A — R0 Blueprint (DONE, awaiting approval)

| Step | Output | Status |
|---|---|---|
| A1 | `docs/blueprint/01-product-map.md` | ✅ |
| A2 | `docs/blueprint/02-domain-model-erd.md` | ✅ |
| A3 | `docs/blueprint/03-sitemap-ia.md` | ✅ |
| A4 | `docs/blueprint/04-permission-matrix.md` | ✅ |
| A5 | `docs/blueprint/05-state-machines.md` | ✅ |
| A6 | `docs/blueprint/06-story-map.md` | ✅ |
| A7 | `docs/blueprint/07-api-integration-map.md` | ✅ |
| A8 | `docs/blueprint/08-risk-register.md` | ✅ |
| A9 | `docs/blueprint/09-delivery-plan.md` | ✅ |
| A10 | `docs/decisions/ADR-0001..0004` | ✅ |
| A11 | `docs/blueprint/00-README.md` (approval checklist) | ✅ |
| A12 | Adversarial review #1 (Opus) — 12 findings | ✅ |
| A13 | Fix pass #1 — free check-in, offline credential, InviteSession, PriceTier/comped, 9 races, guest rate limits, engine dependency, R2 paid gating, missing entities/endpoints, refunded state, 12-combination matrix | ✅ |
| A14 | Adversarial review #2 (Opus) — 0 Critical/High remaining | ✅ |
| A15 | Fix pass #2 — pending_review in 01, Slice 2 paid wording, CheckIn cardinality + CheckInAttempt, comped authz row, RC citations in gates, ERD completeness | ✅ |

**Exit criterion:** owner approves the checklist in `00-README.md` and answers D1–D11.

---

## Phase B — R1 Foundation (BLOCKED on approval + ADR-0001/0002/0003)

### Step B1 — Stack decision + scaffold
- **Context brief:** ADR-0001 must be Accepted. Read `PROJECT_KNOWLEDGE.md` §21 and
  `docs/blueprint/09-delivery-plan.md` §3.
- **Tasks:** record ADR decision; scaffold repo; configure build, lint, format, test runner;
  set up env/secrets; add `.gitignore` and secret scanning.
- **Verification:** `build` succeeds; `test` runs (even if empty); secret scan clean.
- **Exit:** a running dev server with a placeholder page.
- **Model tier:** strongest (architecture).

### Step B2 — Database + migration runner
- **Context brief:** ADR-0002 Accepted. Read `docs/blueprint/02-domain-model-erd.md`.
- **Tasks:** choose managed Postgres; set up migration runner; create base tables (User,
  Plan, PlanMembership, Invitation, Order, Payment, Ticket, AuditLog); add constraints for
  I1/I2/I3; test on scratch DB.
- **Verification:** migrations apply in order; invariant tests pass; rollback path exists.
- **Exit:** schema v1 applied and tested.
- **Model tier:** strongest (data correctness).

### Step B3 — Auth + session
- **Context brief:** ADR-0003 Accepted. Read `docs/blueprint/04-permission-matrix.md`.
- **Tasks:** register/login/logout; session (httpOnly, rotation); rate limit; guest browsing
  unaffected; delete-account path.
- **Verification:** auth tests; no OTP/token in logs; guest can browse.
- **Exit:** a user can register, log in, log out.
- **Model tier:** default.

### Step B4 — Design tokens + RTL shell + PWA
- **Context brief:** Read `PROJECT_KNOWLEDGE.md` §19 and the brandbook JPGs.
- **Tasks:** tokens from brandbook (Cream/Gold/Earth/Ink + Night); Dana + Vazirmatn; RTL
  layout with logical properties; navigation; PWA manifest + service worker + offline page.
- **Verification:** tokens used (no raw HEX); RTL correct; installable; offline fallback works;
  LCP/CLS measured.
- **Exit:** shell renders in RTL, installable, offline page.
- **Model tier:** default.

### Step B5 — Plan domain base + profile + My Plans
- **Context brief:** Read `docs/blueprint/02` and `05`.
- **Tasks:** create-draft use-case; profile page; My Plans empty state; audit log on create.
- **Verification:** user creates a draft Plan; audit row written; empty states render.
- **Exit:** demo: register → profile → create draft Plan.
- **Model tier:** default.

### Step B6 — CI + observability
- **Context brief:** Read `docs/blueprint/09` §3.
- **Tasks:** CI pipeline (build/test/lint/secret scan); structured logs; metrics; basic alerts.
- **Verification:** pipeline green; logs structured; alert fires on test failure.
- **Exit:** R1 gate satisfied.
- **Model tier:** default.

**R1 Gate:** demo register → profile → create draft Plan; tests green; LCP/CLS measured;
a11y baseline; observability active.

---

## Invariants verified after every step

- No raw HEX in components.
- No secret/token in logs.
- Guest browsing works.
- Private data never in public payloads.
- Tests green.

---

## Anti-patterns to avoid

- ❌ Writing feature code before ADR-0001/0002/0003 are Accepted.
- ❌ Assuming Next.js/React without owner decision.
- ❌ Skipping the concurrency test for capacity.
- ❌ Using the brand doc's proposed palette instead of the brandbook.
- ❌ Adding a dependency without justification.
- ❌ Marking a step done without verification output.

---

## Mutation protocol

- **Split** a step if it exceeds one PR.
- **Insert** a step only with a written reason and owner awareness.
- **Skip** only with explicit owner approval.
- **Reorder** only if dependencies allow; update the graph.
- Every mutation is recorded here with date and reason.
