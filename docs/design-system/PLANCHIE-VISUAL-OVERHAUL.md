# PlanChie Visual Experience & Interaction Overhaul

> Status: in progress · Started 2026-12-13 · Owner directive: full visual/interaction
> evolution toward world-class quality, Persian-first, without breaking product logic.

This document is the living record of the overhaul: the audit, the Aceternity research,
the component-selection methodology, what was built, and what remains. It is honest about
constraints — it does not claim work that was not done.

---

## 0. The decisive constraint (read this first)

The directive names **Aceternity UI** (`https://ui.aceternity.com/components`) as the primary
external reference. After auditing the actual codebase and the reference, one fact governs the
whole approach:

| Fact | Evidence |
|---|---|
| PlanChie has **no Tailwind CSS** | `apps/web/package.json` has no `tailwindcss`; no `tailwind.config.*`; no `postcss.config.*` |
| PlanChie styles with **plain CSS + design tokens** | `apps/web/src/app/globals.css` defines ~800 custom properties (`--color-*`, `--space-*`, `--radius-*`, `--glass-*`, `--ease-*`, `--dur-*`) |
| Aceternity components are **Tailwind + Framer Motion** | Confirmed from the reference site: "built with Tailwind CSS and Motion/Framer Motion", shadcn-compatible |
| PlanChie already ships **GSAP + Lenis** | `apps/web/package.json`: `gsap@^3.15.1`, `lenis@^1.3.30`; used in `components/motion/` |

**Consequence.** Copy-pasting Aceternity source would require introducing Tailwind *and* a second
animation engine (Framer Motion) alongside GSAP. The directive itself forbids this:

- "Do not introduce a new architectural framework without a demonstrated technical need."
- "Do not introduce duplicate animation engines or multiple competing global scroll controllers."
- "Do not duplicate existing libraries unnecessarily."

So the correct, directive-compliant path is: **reimplement the *patterns* Aceternity popularised
natively**, in the existing token system, with the existing GSAP/Lenis motion layer. We take the
*ideas* (spotlight, bento, magnetic button, glare card, text reveal, moving border, stateful
button, timeline) and build them as first-class PlanChie primitives — RTL-safe, reduced-motion
aware, zero new dependencies.

This is not a downgrade. It is the only way to get Aceternity-grade polish while keeping one
coherent design language, one animation engine, and a bundle that stays small.

---

## 1. Application audit (Phase 0)

### 1.1 Stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript.
- **Monorepo:** pnpm workspace — `apps/web` (:3000), `apps/admin` (:3001), `packages/core`,
  `packages/db`, `packages/shared`.
- **Styling:** plain CSS + CSS custom properties. Per-route CSS (`app.css`, `landing.css`,
  `globals.css`). No Tailwind, no CSS-in-JS.
- **Motion:** GSAP + Lenis (`components/motion/motion-provider.tsx`, `use-gsap.ts`) plus a
  dependency-free `Reveal` (IntersectionObserver) primitive.
- **Maps:** Neshan MapLibre SDK (`@neshan-maps-platform/maplibre-sdk`).
- **Icons:** in-house `components/ui/icons.tsx` (no icon library dependency).
- **Fonts:** Dana (headings) + Vazirmatn (body), Persian-first RTL.

### 1.2 Route inventory

**Web (`apps/web`)** — 47 routes across marketing, product, auth, invite, maintenance.
Key surfaces: landing (`/`), home (`/home`), discover (`/discover`), map (`/map`),
plan detail (`/plans/[id]`), plan wizard (`/plans/new`), groups (`/groups`, `/groups/new`),
profile (`/profile`), passport (`/passport`), calendar (`/calendar`), tickets (`/tickets`),
magazine (`/magazine/*`), admin-in-web (`/admin/*`).

**Admin (`apps/admin`)** — 19 routes: dashboard, analytics, users, roles, staff, plans, groups,
tickets, passports, reputation, invitations, operations, calendar, faq, integrations, settings,
security, login, setup.

### 1.3 Existing design primitives (do not duplicate)

- `components/motion/reveal.tsx` — scroll reveal, reduced-motion aware.
- `components/motion/motion-provider.tsx` — GSAP/Lenis setup.
- `components/ui/` — breadcrumbs, icons, jalali-date, persian-number, toast, world-icon.
- `components/landing/` — hero-carousel, art, scroll (Scene/ScrollRail), host-trust, value-prop.
- `components/discover/` — filter-bar, filter-sheet, rail-card, search-card.
- Glass tokens: `--glass-1/2/3-*`, `--nav-glass-*`, `--lg-glass` (Glisse).
- Motion tokens: `--ease-out`, `--ease-spring`, `--dur-*`.

### 1.4 Baseline (must not regress)

- Plan lifecycle state machine + editorial gate + atomic publish.
- 5-step plan wizard with auto-save/resume, Jalali picker, disclosure fields.
- Tickets + HMAC QR + host check-in.
- Passport, in-app notifications, admin IAM + BI.
- 694 passing tests, production build green, security + UI-text audits.

---

## 2. Aceternity research (Phase 1)

Full catalogue reviewed (114 free components + paid blocks/templates). Free vs paid was
distinguished; **no paid/All-Access component was used or bypassed**. The relevant free
components, mapped to PlanChie needs:

| Aceternity component | Category | PlanChie fit | Decision |
|---|---|---|---|
| Spotlight | Background | Landing hero focus | **Reimplement** (CSS radial) |
| Bento Grid | Layout | Home discovery, profile, admin KPIs | **Reimplement** (CSS grid) |
| Glare Card | Card | Plan/experience cards | **Reimplement** (pointer-tracked sheen) |
| Magnetic Button | Button | Primary CTAs | **Reimplement** (pointer offset) |
| Text Generate / Reveal | Text | Hero headline | **Reimplement** (word stagger) |
| Moving Border | Button | Featured CTA | **Reimplement** (conic gradient) |
| Stateful Button | Button | Wizard submit / publish | **Reimplement** (state machine) |
| Animated Tabs | Navigation | Profile/admin sections | **Reimplement** (sliding indicator) |
| Timeline | Data | Plan lifecycle, passport | **Reimplement** (CSS) |
| Empty State blocks | Section | Discover/notifications empty | **Reimplement** |
| Liquid Glass | Background | Already have glass tokens + Glisse | **Reuse existing** |
| Hero Parallax / Container Scroll | Scroll | Landing | **Reuse existing** Reveal/Scene |
| 3D Globe / 3D Pin / WebGL | 3D | — | **Skip** (WebGL cost, no need) |
| Aurora / Beams / Meteors / Vortex | Background | — | **Skip** (decorative noise, brand conflict) |
| Cursor-follow / Lens | Pointer | — | **Skip** (mobile-first, no hover) |

**Rejected on principle:** WebGL/3D components (bundle + GPU cost, no product need), heavy
continuous background animations (brand conflict, motion budget), hover-only interactions
(mobile-first product).

---

## 3. Component selection matrix (Phase 2)

| Product area | User goal | Selected pattern | Why |
|---|---|---|---|
| Landing hero | Understand value fast | Spotlight + TextReveal | Focus + editorial headline |
| Landing CTAs | Act | MagneticButton / MovingBorder | Tactile primary action |
| Home discovery | Explore content | BentoGrid + GlareCard | Hierarchy + delight |
| Plan cards | Compare experiences | GlareCard | Subtle depth on touch/hover |
| Plan wizard | Complete a journey | StatefulButton + Timeline | Clear progress + feedback |
| Profile / admin | Scan sections | AnimatedTabs | Fast section switching |
| Passport / lifecycle | Understand history | Timeline | Temporal clarity |
| Empty states | Recover | EmptyState | Guidance, not dead ends |
| Admin KPIs | Read metrics | StatCard (bento) | Information hierarchy |

---

## 4. What was built

See `COMPONENT-MAPPING.md` for the file-level inventory. Summary:

- `apps/web/src/components/visual/` — a small, typed, RTL-safe primitive library
  (Spotlight, BentoGrid, GlareCard, MagneticButton, TextReveal, MovingBorder, StatefulButton,
  AnimatedTabs, Timeline, EmptyState, StatCard), all plain CSS + existing tokens, all
  reduced-motion aware, zero new dependencies.
- Applied to the highest-value surfaces without altering business logic.

## 4.1 Verification (this pass)

- `npx tsc -p apps/web --noEmit` — clean.
- `npx eslint` on the new primitives + landing — clean.
- `npx vitest run` — 694 passed, 17 skipped.
- `NEXT_DIST_DIR=.next-build pnpm --filter @planchie/web build` — green.
- Live check (owner's Chrome, :3000): Spotlight renders on the landing closing
  section (radial gradient present, drift animation active), no horizontal
  overflow at desktop width.
- `node scripts/audit-security.mjs` — passed.

## 5. What remains / known limits

- Full per-page redesign of all 47 web + 19 admin routes is a multi-session effort; this pass
  establishes the system and applies it to the highest-value surfaces. Remaining routes inherit
  the tokens and can adopt primitives incrementally.
- No Tailwind, no Framer Motion, no WebGL — by design (see §0).
- Charts in admin remain the existing dependency-free implementation; no chart library added.
