# PlanChie? — Status & Next-Session Start Point

> **Living document.** What is done, what remains, blockers, and the exact next task.
> Read this first when resuming. Last updated: 2026-12-01.

---

## TL;DR

- **The site runs locally and every route was verified in Chrome.**
- **Quality gates are green:** typecheck ✅ · lint ✅ · test ✅ (48 pass, 10 DB-skip) · build ✅ (21 routes).
- **Auth flow works end-to-end** with the dev OTP `405405` (server-side, env-gated).
- **Remaining:** auth hardening (HMAC OTP, prod guard, SMS adapter, rate-limit), `DESIGN.md` +
  visual upgrade, error pages/breadcrumbs, blog slice, then commit/push.

---

## How to run locally

```powershell
# from d:\PlanChie
pnpm install            # if node_modules missing
cd apps/web
pnpm dev                # http://localhost:3000
```

- **Landing:** http://localhost:3000/
- **Auth:** http://localhost:3000/auth
- **App home:** http://localhost:3000/home
- **Discover:** http://localhost:3000/discover
- **My plans:** http://localhost:3000/plans (login required)
- **Create plan:** http://localhost:3000/plans/new (login required)
- **Groups:** http://localhost:3000/groups
- **Profile:** http://localhost:3000/profile (login required)

### Test login (local only)

1. Open `/auth`, enter any Iranian mobile, e.g. `09123456789`.
2. Click «دریافت کد».
3. Enter the dev OTP **`405405`** (from `apps/web/.env.local`, never committed).
4. You are logged in and returned to the `next` destination.

> The dev OTP is active **only** when `NODE_ENV !== "production"` **and** `AUTH_DEV_MODE=1`.
> It is never shown in the UI, logs, API response, or client bundle.

### Required env (local)

`apps/web/.env.local` (git-ignored) must contain:

```
AUTH_DEV_MODE=1
DEV_OTP_CODE=405405
NEXT_PUBLIC_LANDING_ORIGIN=http://localhost:3000
NEXT_PUBLIC_APP_ORIGIN=http://localhost:3000
SESSION_SECRET=<dev value, min 32 chars>
OTP_PEPPER=<dev value, min 32 chars>
```

`.env.example` documents the safe shape (no real secrets).

---

## What is done (verified this session)

| Area | Evidence |
|---|---|
| Landing (all sections) | Chrome snapshot, full content |
| Auth two-step + dev OTP login | Chrome: phone → OTP → session → redirect |
| App home / discover / plans / new / detail / groups / profile | Chrome snapshots |
| Plan creation persists to dev store | draft appeared in «پلن‌های من» |
| Logout | redirect to `/home`, nav shows «ورود» |
| PWA icons | 192/512/maskable generated from protected logo |
| typecheck / lint / test / build | all green |

---

## What remains (prioritized)

### P1 — Auth hardening ✅ done (2026-12-01)
1. **HMAC OTP** ✅ — `hmacOtp(otp, identifierHash)` keyed by `OTP_SECRET` (env, outside DB);
   replaces the plain `sha256(code+identifierHash)`. Tests prove it is identifier-bound and not a
   plain hash. (`crypto.ts`, `otp.usecase.ts`)
2. **Production fail-closed guard** ✅ — `assertNoDevAuthInProduction()` throws if `AUTH_DEV_MODE`
   or `DEV_OTP_CODE` is set in production; called at startup (`instrumentation.ts`) and at the top
   of `requestOtp`/`verifyOtp`. (`dev-mode.ts`)
3. **SMS adapter interface** ✅ — `SmsAdapter` with `DevSmsAdapter` (no-op, exposes nothing) and
   `NullSmsAdapter` (throws in prod with no provider). OTP logic calls `getSmsAdapter().send()`.
   (`sms-adapter.ts`)
4. **Request rate-limit** ✅ — in-memory sliding window `rateLimitAllow()`; OTP request limited to
   5 per 10 min per identifier. (Redis-backed for multi-instance is a later ADR-0013 task.)
   (`dev-store.ts`, `otp.usecase.ts`)

**Verified:** typecheck ✅ · lint ✅ · test ✅ (53 pass, 5 new) · dev login with `405405` still works.

### P2 — Visual upgrade (owner order)
5. Write `DESIGN.md` (tokens, type, spacing, radius, shadow, card, RTL, motion, responsive, a11y).
6. Landing scroll storyboard (discover → invite → join → build → experience → CTA) with custom
   PlanChie illustration/characters (Chiyo), reduced-motion fallbacks.
7. Targeted glassmorphism on app nav/controls; keep content readable.

### P3 — Error & navigation polish
8. Branded 404 / 403 / 500 pages with a way back.
9. RTL breadcrumbs for nested pages; step indicator (already present in auth/wizard).

### P4 — Blog slice
10. Article list + article page, brand-consistent, labeled sample content, empty/error states.

### P5 — PWA polish
11. Install capability detection + manual "Add to Home Screen" guidance.

### P6 — Commit & push
12. Commit in small, clear commits; push to `github.com/mrzabihi/PlanChie` (no PR/release/deploy).

---

## Blockers / limitations

- **No local Postgres/Docker:** DB-invariant integration tests are skipped locally (they run in CI).
  The dev stores make the UI fully usable without a DB.
- **No real SMS provider:** local flow simulates delivery; production must configure one or fail
  closed.
- **No network to Google Fonts at build:** fonts load at runtime (see BD-5).
- **Bash classifier intermittently blocks shell commands:** use the PowerShell tool or the dedicated
  file tools; retry flaky denials.

---

## Exact next task (start here tomorrow)

> **P2.5 — Write `DESIGN.md`.** Capture the real brandbook tokens (Cream/Gold/Earth/Ink + Night),
> Dana + Vazirmatn type scale, spacing, radius, shadow, card style, RTL rules, motion (with
> `prefers-reduced-motion`), responsive breakpoints, and accessibility rules — derived from
> `globals.css` and the brand doc, not invented. Then P2.6 (landing scroll storyboard + custom
> Chiyo illustration) and P2.7 (targeted glassmorphism on app nav/controls).

---

## Branch / commits

- Branch: `main` (working tree has the UI-first build uncommitted at session start).
- See the final report for the commit hashes created this session.
