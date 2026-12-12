# PlanChie — Full Platform UX/UI Redesign & Product Experience Engineering

Implementation plan (authoritative for the redesign epic). This is a **refine, not rebuild**
mandate: the codebase is already substantially built (46 pages, ~50 components, ~50 API routes,
breadcrumbs, sticker artwork resolver, idempotent publish). The epic closes the named gaps in the
owner's four mandated workstreams, in this order:

1. Draft + Wizard architecture
2. Reputation data model + rules (three independent identities)
3. Shared Motion infrastructure (GSAP + Lenis)
4. Asset Registry + sticker usage

Design of each part is completed *along the way*, not as a decorative layer at the end.

---

## 1. Discovery — what exists today (verified)

| Area | Status |
|---|---|
| Routes | 46 `page.tsx` across `(product)` / `(marketing)` / `(auth)` + invite / maintenance / offline. |
| Breadcrumbs | **Already built** — `@/lib/breadcrumbs` + `@/components/ui/breadcrumbs`, used on `/plans/new` and others. |
| Create-Plan wizard | 5-step (`چه تجربه‌ای → چه زمانی → کجا → با چه کسانی → با چه هزینه‌ای`), persists a draft on every step (`POST /api/plans` then `PATCH /api/plans/[id]`), live preview plate, location privacy (address-band only). |
| Draft persistence | Core use-cases exist: `createDraftPlan`, `updateDraftPlan`, `listMyPlans`, `getPlan`. **Gap:** no API route exposes them to the client (only `POST /api/plans` and `PATCH /api/plans/[id]` exist) → no resume, no "my drafts" list, `draftId` is ephemeral client state. |
| Publication | Already idempotent (RC9 atomic conditional `UPDATE` in `publish-plan.usecase.ts`); public → `pending_review`, private → `published`, paid blocked until R5. |
| Pricing | `priceTier.amount bigint` (IRR minor units) exists in schema, but the wizard only collects `free`/`paid` + capacity — **no amount input**. |
| Reviews | Only editorial plan review (`#30`, approve/needs_revision) + `report` table. **No post-event user ratings** — the three reputation identities do not exist. |
| Motion | **No GSAP/Lenis** in app code. Only CSS-based `components/motion/reveal.tsx`. Central Lenis + shared GSAP layer must be built fresh. |
| Stickers | Real registry already in code: `packages/core/src/artwork/{meta,resolve,validate,types}.ts` + generated 448-sticker `index.json`; files at `apps/web/public/brand/stickers/v1/{webp,icons}/NNN-slug.webp`. Sensitive/topic/world/surface maps already curated in `meta.ts`. |

## 2. The ten discovery deliverables (consolidated here)

1. **Page inventory** — 46 pages (see route groups above).
2. **UX defect report** — top gaps: wizard cannot resume/autosave; no draft list; no price amount; no post-event reviews; no shared motion; sticker placement is not yet contextual per page.
3. **Component / design-system map** — `components/ui/*`, `components/sticker/*` (`PlanCover`), `components/map/*` (`LocationPicker`, `NeshanMap`), `components/motion/reveal.tsx`, `components/landing/*`, `components/layout/*`.
4. **Route / breadcrumb map** — breadcrumbs already wired for core product routes.
5. **Wizard workflow map** — see §3 below.
6. **Group / invitation map** — invitation (QR + server-side code) already built and E2E-verified (`J2`); groups exist as an entity; group-creation with stickers is a remaining gap.
7. **Review domain assessment** — post-event ratings are greenfield; editorial review exists.
8. **Scroll / animation architecture assessment** — none; CSS reveal only. Build central Lenis + shared GSAP.
9. **Sticker asset inventory** — 448 stickers + icons, dual `webp`/`icons` variants; registry exists in code, needs re-sync.
10. **Parallel execution plan with agent ownership** — §4.

## 3. Wizard + draft architecture (Phase 1)

Current flow: client keeps all state, creates on first "next", then PATCHes. Missing pieces and the plan:

- **Resume** — add `GET /api/plans` (list my plans, incl. drafts) and `GET /api/plans/[id]` (host-scoped single plan) that delegate to the existing `listMyPlans` / `getPlan` use-cases. Wire the wizard to accept `?draft=<id>` (server-side prefetch → full prefill + seed `draftId`) and add a "ادامه پیش‌نویس" affordance on the plans page.
- **Autosave** — debounced `PATCH` after the first create (idempotent; identical payload → no-op), with a "ذخیره شد" affordance and never blocking navigation.
- **Step persistence** — persist the last reached step on the draft so resume returns to it.
- **Pricing in integer minor units** — add `amount` + `currency` (IRR, Rial) to the wizard and `createDraftPlan`/`updateDraftPlan` inputs, persisted to `priceTier`; publication stays R5-gated (paid drafts remain drafts — already enforced).

Agent ownership: `planchie-backend-engineer` (API + use-cases), `planchie-frontend-engineer` (wizard UI), `planchie-database-architect` (priceTier), `planchie-qa-engineer` + `planchie-test-engineer` (contract + concurrency tests).

## 4. Reputation (Phase 2) — three independent identities

Schema (new, all versioned/append-only where a history matters):

- `experience_rating` — کیفیت خود رویداد (محتوا، نظم، ارزش تجربه، کیفیت اجرا). Target: `plan`.
- `organizer_rating` — اعتبار برگزارکننده (پاسخ‌گویی، تعهد، ارتباط، مدیریت). Target: host/organizer.
- `group_rating` — کیفیت تجربه اجتماعی گروه (تعامل، فضای گروه، هماهنگی، رفتار اعضا). Target: `group`.

Each is a **separate** aggregate — never merged into one ambiguous score. Shared rules: eligibility
only after server-verified participation/attendance (never a bare link view), moderation queue +
flag/report, admin analytics (per-identity distribution + trend), non-negotiable #5 (every rating
carries source + `checked_at` + confidence). No public feed of ratings that leaks private-plan
attendance.

Agent ownership: `planchie-database-architect` (schema + invariants), `planchie-backend-engineer`
(eligibility + moderation + analytics), `planchie-qa-engineer`, `ecc:security-reviewer`.

## 5. Motion infrastructure (Phase 3)

- **One central Lenis** instance for main-app scroll, mounted once (a `MotionProvider`), with
  independent scroll for sidebar/modals (Lenis is *not* applied to nested overflow containers).
- **One shared GSAP layer** (a `gsap` module that owns `gsap.registerPlugin(ScrollTrigger)` and
  exposes `animateReveal`, `animateStagger`, etc.) so plugins register exactly once.
- **Cleanup** — every effect returns `ctx.revert()` / kills its ScrollTriggers; a page-exit hook
  clears stragglers.
- **Reduced motion + mobile** — respect `prefers-reduced-motion` (skip to end state) and disable
  heavy scroll-jacking on touch/small viewports.

Agent ownership: `planchie-frontend-engineer`, `planchie-product-designer`, `planchie-qa-engineer`,
`ecc:a11y-architect`.

## 6. Asset Registry + sticker usage (Phase 4)

- **Re-sync** `scripts/stickers-sync.mjs` against the actual files under `public/brand/stickers/v1/`
  (confirm 448 ids ↔ files, regenerate `index.json`, assert no dangling paths).
- **Contextual placement** — choose stickers per page from the registry *by semantic category*
  (nature sticker in a nature/category context, not random corner decoration). Drive auto-selection
  through the existing `resolveArt` (topic → world → surface) so placement is explainable.
- Add a visible `Sticker` component that reads the registry (id → fa/en/path) and renders the
  correct variant (`webp` for surfaces, `icons` for small glyphs).

Agent ownership: `planchie-graphic-designer` (registry curation + taxonomy), `planchie-frontend-engineer`
(component + placement), `planchie-qa-engineer`.

## 7. Cross-cutting (folded into the four phases, not separate)

Sidebar RTL scrollbar + collapsible categories, global breadcrumbs (mostly present — extend the
stragglers), design-system consistency, accessibility (WCAG 2.2 AA), and responsiveness are done
as part of each phase's page work, never as a trailing decoration pass.

## 8. Definition of done

Each phase ships: code + tests (unit/contract/concurrency as applicable) + full typecheck green +
`pnpm build` green + a written acceptance note. No fabricated data, no dead buttons, no
nonfunctional admin controls, no false "production-ready" status. No commit/push/deploy without
explicit owner approval.
