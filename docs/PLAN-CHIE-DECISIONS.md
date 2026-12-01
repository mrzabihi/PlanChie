# PlanChie? — Decisions & Assumptions

> **Living document.** Architecture, design, and assumption decisions made during the UI-first
> build, with rationale. The authoritative ADRs live in `docs/decisions/ADR-0001…0013` and the
> owner decision log in `docs/decisions/DECISION-LOG.md` (D1–D11). This file records the
> **build-phase** decisions that sit on top of them and does not override any ADR.
>
> Last updated: 2026-12-01

---

## Precedence (when instructions conflict)

1. Explicit recent owner decision
2. Brand doc (`PLANCHIE_GLOBAL_BRAND_VISUAL_IDENTITY_V1.md`)
3. RFP/PRD (`PLANCHIYE_RFP_PRD_MASTER_V2.md`)
4. Gherkin blueprint (`PLANCHIE_GINI_PRODUCT_WORKFLOW_GHERKIN_BLUEPRINT.md`)
5. Actual repo state
6. Assumptions

If the brand doc conflicts with **security, payment, privacy, accessibility, or data accuracy**,
those win.

---

## Build-phase decisions

### BD-1 — One Next.js app, two route groups, host-based split
**Decision:** A single Next.js app with `(marketing)`, `(product)`, `(auth)` route groups; a
`middleware.ts` maps host → surface (`planchie.com` → landing, `app.planchie.com` → app).
**Why:** avoids two deployments for the pilot; keeps landing/app visually and structurally distinct
while sharing the document shell, theme, fonts, and service worker.
**Trace:** `apps/web/src/middleware.ts`, `lib/config/domains.ts`.

### BD-2 — Dev auth adapter (no DB) is fail-closed
**Decision:** An in-memory auth store is active **only** when `NODE_ENV !== "production"` **and**
`AUTH_DEV_MODE === "1"`. The dev OTP (`405405`) is read from a git-ignored `.env.local` only and is
never returned, logged, or bundled.
**Why:** lets the owner run and review the full flow locally without Postgres, without weakening
production.
**Trace:** `packages/core/src/dev-mode.ts`, `auth/dev-store.ts`, `otp.usecase.ts`.
**Open:** add an explicit production startup guard + HMAC OTP (see requirements C11–C14).

### BD-3 — Dev plans store (no DB) mirrors the real use-cases
**Decision:** `plan/dev-store.ts` + `get-plan.usecase.ts` provide in-memory plans for local review,
gated the same way as the auth adapter.
**Why:** every product route renders without a database; the real DB path is unchanged.
**Trace:** `packages/core/src/plan/dev-store.ts`.

### BD-4 — Phone normalization is dependency-free (for now)
**Decision:** A small, tested `lib/phone.ts` handles Iran first-class + light E.164 for others,
instead of pulling in `libphonenumber-js`.
**Why:** the rules needed are small and testable; avoids a heavy dependency for the pilot. Revisit if
multi-country coverage grows.
**Trace:** `apps/web/src/lib/phone.ts` + `phone.test.ts` (19 tests).

### BD-5 — Fonts load at runtime, not at build
**Decision:** Vazirmatn loads via a runtime `<link>` (CDN) with a system-font fallback; no
`next/font/google`.
**Why:** `next/font/google` hangs the build in this sandbox (no network) and violates non-negotiable
#14 (no critical build-time external dependency).
**Follow-up:** self-host Dana + Vazirmatn woff2 and switch to `next/font/local`.
**Trace:** `apps/web/src/app/layout.tsx`.

### BD-6 — Sample data is always labeled
**Decision:** Every sample plan/group is visibly marked «نمونه» / «نمایشی» and never presented as a
real statistic or event.
**Why:** non-negotiable #5 (no fabricated data).
**Trace:** `lib/sample-plans.ts`, landing + discover + groups.

### BD-7 — Toast provider is mounted at the root
**Decision:** `ToastProvider` wraps the app in the root layout so auth/app toasts actually render
(previously imported but unused — a real bug caught by lint).
**Trace:** `apps/web/src/app/layout.tsx`.

### BD-8 — PWA icons are exported from the protected logo, never redesigned
**Decision:** `scripts/gen-pwa-icons.ps1` scales `public/brand/logo-mark.png` into 192/512/maskable
icons; the maskable variant pads the logo into the 80% safe zone on brand cream.
**Why:** non-negotiable #15 (logo protected).
**Trace:** `apps/web/public/icons/*`, `scripts/gen-pwa-icons.ps1`.

---

## Assumptions (recorded, not facts)

- **AS-1:** The pilot is Tehran/Iran; Iran is the default country and gets first-class phone rules.
- **AS-2:** Local dev runs single-origin (`localhost:3000`) and simulates the landing/app split by
  path; production uses subdomains. A port-based alternative is documented in
  `docs/deployment/domains-and-routing.md`.
- **AS-3:** No real SMS provider is configured locally; the dev flow simulates delivery without
  showing the code. Production must configure a provider or fail closed.
- **AS-4:** The blog is a small marketing slice added by the final order; it uses labeled sample
  content until a CMS/API exists.

---

## Open decisions (need owner input only if they affect security/behavior)

- **OD-1:** Whether to adopt `libphonenumber-js` for broader country coverage (currently
  dependency-free). Low risk to defer.
- **OD-2:** Whether the session cookie should be host-only on `app.planchie.com` (preferred) or
  shared across `.planchie.com`. Default: host-only.
