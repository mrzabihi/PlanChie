# PlanChie? — Execution Plan

> **Living document.** Phases, dependencies, tasks, acceptance criteria, and status.
> This is the *current-phase tracker*; the authoritative release-gate definitions live in
> `docs/blueprint/09-delivery-plan.md` (R0–R10) and the architecture in `docs/architecture/`.
> This file does not replace them — it tracks the **UI-first build** that runs alongside R2.
>
> Last updated: 2026-12-01

---

## How to read this

- **Phase** = a small, reviewable unit of work with a visible output.
- **Status:** `ready` · `in-progress` · `blocked` · `done`.
- Each task links to a requirement in `PLAN-CHIE-REQUIREMENTS.md` and, where relevant, an ADR.
- The build is **UI-first**: where a backend/service does not exist, we build the interface plus a
  clear connection boundary and record the limitation — we never fake a service as real.

---

## Phase 0 — Recon & safety ✅ done

| Task | Output | Status |
|---|---|---|
| Audit repo, git, docs, brand assets | Gap report | done |
| Confirm landing / auth / app boundaries | Route groups + middleware | done |
| Record requirements, decisions, phase plan | This doc set | done |
| Check secrets, local files, `.gitignore` | `.env.local` git-ignored; `.env.example` safe | done |

**Acceptance:** no secret committed; boundaries documented; plan recorded.

---

## Phase 1 — Design system & foundation ✅ done (baseline)

| Task | Output | Status |
|---|---|---|
| Design tokens (color, type, spacing, radius, shadow) | `globals.css` tokens | done |
| Persian typography (Vazirmatn runtime, Dana headings) | root layout | done |
| RTL, light/dark theme, system preference | `ThemeProvider` + `ThemeScript` | done |
| Shared UI components (button, card, badge, field, toast) | `components/ui/*` | done |
| Motion primitives + `prefers-reduced-motion` | `components/motion/*` | done |
| Responsive + a11y rules | `globals.css`, focus styles | done |

**Acceptance:** tokens applied; both themes render; reduced-motion honored.
**Gap:** `DESIGN.md` not yet written (see Phase 7 / visual upgrade order).

---

## Phase 2 — Landing ✅ done

| Task | Output | Status |
|---|---|---|
| Persian landing with scroll narrative | `(marketing)/page.tsx` | done |
| Sections: hero, 7 worlds, how-it-works, sample plans, groups, personalized, ad-slot, trust, FAQ, CTA, footer | same | done |
| Login/signup + plan cards link to app (new tab, `rel=noopener`) | `app-link.tsx` | done |
| Desktop + mobile review in Chrome | verified | done |

**Acceptance:** all sections render; CTAs open app routes in a new tab; sample data labeled.

---

## Phase 3 — Blog ⬜ not started

| Task | Output | Status |
|---|---|---|
| Article list + article page, brand-consistent | `(marketing)/blog/*` | ready |
| Empty/error states, breadcrumb | — | ready |
| Sample content clearly labeled (no CMS yet) | — | ready |

**Dependency:** none (can proceed). **Note:** not in the original UI-first scope; added by the
final execution order. Treated as a small marketing slice.

---

## Phase 4 — Auth (phone + OTP) ✅ done (hardening pending)

| Task | Output | Status |
|---|---|---|
| Two-step flow: country + phone → OTP | `(auth)/auth/login-form.tsx` | done |
| Country picker (searchable, keyboard, name-as-text) | `lib/phone.ts` | done |
| Persian/Arabic/Latin digits; `09…`/`9…`/`+98…`/`0098…`; E.164 canonical | `lib/phone.ts` + tests | done |
| Masked number on OTP step; change-number | login-form | done |
| 6-digit OTP, paste, resend cooldown, attempt limit | login-form + usecase | done |
| Dev OTP `405405` server-side only, env-gated, fail-closed | `dev-mode.ts`, `dev-store.ts` | done |
| Apple/Google/Email → accessible "coming soon" toast | login-form | done |
| Inline field errors + toast + live region | login-form | done |
| Safe `next` redirect (internal allowlist) | `lib/config/redirect.ts` | done |

**Hardening still required (see `PLAN-CHIE-STATUS.md`):**
- OTP hash should be **HMAC with a server secret** (currently `sha256(code+identifierHash)`).
- Explicit **production fail-closed startup guard** if `AUTH_DEV_MODE`/`DEV_OTP_CODE` set in prod.
- **SMS provider interface** (`SmsAdapter`) so a real panel plugs in without touching OTP logic.
- **Request rate-limit** on OTP request (per identifier + per IP).

---

## Phase 5 — Web app ✅ done (UI-first)

| Task | Output | Status |
|---|---|---|
| Discover (search + world/delivery/price filters) | `(product)/discover/*` | done |
| Plan detail (public preview, status, disabled join) | `(product)/plans/[id]` | done |
| Create plan wizard (3 steps + live preview) | `(product)/plans/new` | done |
| Groups (sample, labeled) | `(product)/groups` | done |
| Profile + interests + logout | `(product)/profile` | done |
| Public vs private visibility in wizard | new-plan-form | done |
| Landing → app via config (no scattered hardcoded URLs) | `lib/config/domains.ts` | done |

**Acceptance:** every route renders without a DB (dev store); login-gated routes redirect with `next`.

---

## Phase 6 — PWA & mobile ✅ done (baseline)

| Task | Output | Status |
|---|---|---|
| Manifest + icons (192/512/maskable) | `manifest.ts`, `public/icons/*` | done |
| Installable shell + offline fallback | `sw.js`, `(product)/offline` | done |
| Bottom navigation (mobile) | `bottom-nav.tsx` | done |
| No sensitive data in offline cache | sw.js scope | done |

**Gap:** install-prompt capability detection + manual "Add to Home Screen" guidance (Phase 7).

---

## Phase 7 — QA & wrap-up 🟡 in progress

| Task | Output | Status |
|---|---|---|
| typecheck / lint / test / build | all green (48 tests, 21 routes) | done |
| Chrome review of all routes | verified | done |
| Auth hardening (HMAC OTP, prod guard, SMS adapter, rate-limit) | — | ready |
| `DESIGN.md` + visual upgrade (Paper Tiger-inspired) | — | ready |
| Error pages (404/403/500), breadcrumbs | — | ready |
| Final status + next-session start point | `PLAN-CHIE-STATUS.md` | in-progress |

---

## Next phase

**Phase 7 completion** → then **R2 (Create & Publish Onsite)** per
`docs/blueprint/09-delivery-plan.md`, once the auth hardening and visual upgrade land.
