# PlanChie? — Aggregated Requirements

> **Living document.** Consolidated requirements from all owner prompts, mapped to the
> authoritative sources (PRD/RFP, brand doc, Gherkin blueprint, architecture, ADRs).
> Where two instructions conflict, precedence is: **explicit recent owner decision → brand doc →
> RFP/PRD → Gherkin blueprint → repo state → assumptions.** Conflicts and resolutions are recorded
> in `PLAN-CHIE-DECISIONS.md`.
>
> Last updated: 2026-12-01

---

## Legend

- **Source:** where the requirement comes from.
- **Status:** `met` · `partial` · `open` · `out-of-scope (this phase)`.
- **Trace:** the phase/task in `PLAN-CHIE-EXECUTION.md` or the ADR that governs it.

---

## A. Product & non-negotiables (from `PRODUCT_MASTER_PLAN_CHIYE.md`)

| # | Requirement | Status | Trace |
|---|---|---|---|
| A1 | Plan is the central entity (not Event/Booking) | met | domain model, ADR-0005 |
| A2 | Free & low-cost experiences matter equally | met | plan price model |
| A3 | Quality/trust before quantity | met | trust section, editorial review |
| A4 | Browsing/discovery/magazine work without signup | met | `/discover`, landing public |
| A5 | No fabricated data; every time-sensitive datum has source/checked_at/confidence | partial | sample data labeled; real data pending R2 |
| A6 | Explainable recommendations; hard constraints never violated | partial | UI boundary only; engine is R3 |
| A7 | Privacy by default (no public feed/followers/DM/live location) | met | profile privacy copy, no feed |
| A8 | Paid membership only after server-verified payment | out-of-scope | R5 |
| A9 | No overselling; money ops idempotent | met (DB) | invariants in CI |
| A10 | AI never changes money/capacity/permission/moderation | met (boundary) | ADR-0009 |
| A11 | Social connection opt-in + mutual consent | met | groups copy |
| A12 | Support evidence-based; sponsored labeled, never buys rank | met | ad-slot labeled |
| A13 | Mobile, RTL, WCAG 2.2 AA, weak-network first | partial | baseline done; audit pending |
| A14 | No critical external API dependency | met | runtime font, no build-time fetch |
| A15 | Location-pin logo protected; Chiyo restrained | met | icons exported, not redesigned |
| A16 | Real brandbook palette (Cream/Gold/Earth/Ink + Night); Dana + Vazirmatn | met | tokens |

---

## B. Landing / app / auth domain split (owner order 2026-11-30)

| # | Requirement | Status | Trace |
|---|---|---|---|
| B1 | `planchie.com` landing; `app.planchie.com` app; auth at `app/auth` | met | middleware, `lib/config/domains.ts` |
| B2 | Centralized domain config (no scattered host checks) | met | `lib/config/domains.ts` |
| B3 | Landing login/signup opens app auth in a **new tab** (`rel=noopener noreferrer`) | met | `app-link.tsx` |
| B4 | Validate `next`; internal allowlist only; reject external redirects | met | `lib/config/redirect.ts` + tests |
| B5 | Public plan link separate from private invite token | met | plan detail; invite is R4 |
| B6 | Local dev simulates the real flow | met | single-origin path simulation |
| B7 | Cookie/CORS aligned with real deployment | partial | host-only session; prod config pending |

---

## C. Auth (owner order — phone + OTP)

| # | Requirement | Status | Trace |
|---|---|---|---|
| C1 | Two-step: country+phone → OTP | met | login-form |
| C2 | Country picker searchable, keyboard, name-as-text (not flag-only) | met | `lib/phone.ts` |
| C3 | Accept Persian/Arabic/Latin digits; `09…`/`9…`/`+98…`/`0098…` | met | `phone.ts` + 19 tests |
| C4 | Canonical E.164; never double the country code | met | `normalizePhone` |
| C5 | Masked number on OTP step; change number | met | login-form |
| C6 | 6-digit OTP, paste-friendly, autofill, RTL-correct | met | login-form |
| C7 | Resend cooldown; attempt limit; clear error states | met | login-form + usecase |
| C8 | Consume OTP on success; secure session from backend | met | verifyOtp + createSession |
| C9 | Never log/URL/console OTP, full number, or token | met | usecase + dev-store |
| C10 | Dev code `405405` server-side only, env-gated, fail-closed | met | `dev-mode.ts` |
| C11 | OTP stored as **HMAC with server secret** (not plain hash) | **open** | hardening |
| C12 | Production fail-closed startup guard if dev flags set | **open** | hardening |
| C13 | SMS provider interface (`SmsAdapter`) | **open** | hardening |
| C14 | OTP request rate-limit (per identifier + IP) | **open** | hardening |
| C15 | Apple/Google/Email → accessible "coming soon" toast, no fake flow | met | login-form |
| C16 | Inline field errors + toast + live region; no raw exceptions | met | login-form |
| C17 | Distinguish offline/timeout/rate-limit/unauthorized/not-found | partial | error taxonomy in shared |

---

## D. Web app (owner order)

| # | Requirement | Status | Trace |
|---|---|---|---|
| D1 | Discover with search + filters | met | `/discover` |
| D2 | Plan detail with public preview + private protection | met | `/plans/[id]` |
| D3 | Create-plan wizard (stepped) | met | `/plans/new` |
| D4 | Groups / teams | met (sample) | `/groups` |
| D5 | Profile + interests | met | `/profile` |
| D6 | Recommendation + ad-slot **UI boundaries** | met | landing + app |
| D7 | Glassmorphism targeted (nav/controls), readable content | partial | baseline; visual upgrade pending |

---

## E. PWA & mobile (owner order)

| # | Requirement | Status | Trace |
|---|---|---|---|
| E1 | Manifest + icons + installable | met | `manifest.ts`, icons |
| E2 | Offline fallback | met | `sw.js`, `/offline` |
| E3 | Install capability detection + manual A2HS guidance | **open** | Phase 7 |
| E4 | Bottom nav on mobile; desktop nav from same system | met | `bottom-nav.tsx` |
| E5 | No sensitive data in offline cache | met | sw.js scope |

---

## F. Visual upgrade (owner order — Paper Tiger-inspired)

| # | Requirement | Status | Trace |
|---|---|---|---|
| F1 | Coherent design language applied to real pages | partial | tokens exist; `DESIGN.md` pending |
| F2 | Scroll narrative: discover → invite → join → build → experience → CTA | partial | landing has sections; storyboard pending |
| F3 | Custom PlanChie illustration/characters (not copied) | partial | Chiyo assets exist; usage pending |
| F4 | One animation library (not several overlapping) | met | CSS + motion primitives |
| F5 | `prefers-reduced-motion` + keyboard + screen-reader | met | baseline |
| F6 | Record asset sources/licenses | **open** | Phase 7 |

---

## G. Engineering standards (technical addendum)

| # | Requirement | Status | Trace |
|---|---|---|---|
| G1 | Unique username (service + DB constraint) | out-of-scope | R2 |
| G2 | Group names unique across public+private | out-of-scope | R4 |
| G3 | One canonicalization rule across layers | partial | phone done; names pending |
| G4 | Postgres FTS with Persian normalization (not Bloom) | out-of-scope | R3 |
| G5 | Bounded/stable pagination | out-of-scope | R3 |
| G6 | Cache with freshness + invalidation policy | out-of-scope | R3+ |
| G7 | OWASP ASVS controls; never claim "no bugs" | met (stance) | docs |
| G8 | Mandatory tests for each slice | met | 48 tests |

---

## Out of scope for this phase (explicitly)

- Deployment, public release, PR creation, tags.
- Real SMS provider, real payments, real recommendation engine.
- Blog CMS (structure + labeled sample only).
- Recurring plans, native apps.
