# Phase 5 — Browser QA & Acceptance Report

> Date: 2026-12-01 · Scope: landing (cinematic rebuild) + app surface (liquid-glass)
> + auth + create-plan + profile. Method: live dev server, DOM snapshots, console
> inspection, then a clean production build. This records what was verified and
> what remains — it does **not** claim the product is bug-free.

## Gates

| Gate | Command | Result |
|---|---|---|
| Typecheck | `pnpm typecheck` | ✅ pass (0 errors) |
| Lint | `pnpm lint` | ✅ pass (0 errors, 0 warnings) |
| Unit tests | `pnpm test` | ✅ 24 passed, 10 skipped (1 Windows `EBUSY` temp-cache teardown, not a test failure) |
| Production build | `pnpm build` | ✅ 21/21 routes generated, compiled in ~9s |
| Middleware | — | ✅ 34.6 kB, builds |

Build emits one **cosmetic** warning: *"The Next.js plugin was not detected in
your ESLint configuration."* `@next/eslint-plugin-next` is not installed. Adding
it is a new dependency; deferred pending a justification decision (it only adds
Next-specific lint rules, not correctness). Lint itself passes clean.

## Routes verified in the browser

| Route | State | Notes |
|---|---|---|
| `/` (landing) | ✅ | Full RTL Persian, all sections render, new-tab app links, theme toggle |
| `/home` | ✅ guest + ✅ authed | Guest CTA vs. authed nav (پلن‌های من / ساخت پلن / پروفایل) |
| `/discover` | ✅ | Search + world/delivery/price filters; filtering works (world=شبانه → 1 card) |
| `/plans/[id]` | ✅ | Sample plan detail, breadcrumb, disabled join with honest "next version" note |
| `/plans` | ✅ | Lists the draft created in the flow |
| `/plans/new` | ✅ | 3-step wizard: title/world → details/visibility/price/capacity → review → submit |
| `/groups` | ✅ | Sample groups, disabled join, "build a group" CTA |
| `/profile` | ✅ | Interests, account id, logout |
| `/auth` | ✅ | OTP step 1 (phone) → step 2 (code) → redirect to `/home` |
| `/this-does-not-exist` | ✅ | **New** Persian 404 (was default English) |

### End-to-end flows exercised
- **OTP login:** phone `9123456789` → code `405405` (dev) → session → authed header.
- **Create plan:** filled title → details → review → "ساخت پیش‌نویس" → redirected to
  `/plans`, draft "صبحانه گروهی در کافه" listed as «پیش‌نویس».
- **Logout:** profile → خروج → header reverts to guest state.

## Fixes applied this pass

1. **Persian 404** — added `app/not-found.tsx` (was Next's English default).
2. **Global error boundary** — added `app/error.tsx` (Persian, retry + home).
3. **`scroll-behavior` warning** — added `data-scroll-behavior="smooth"` to `<html>`.
4. **Image aspect-ratio warning** — removed global `img { height: auto }` (all images
   are `next/image` with explicit dimensions; no plain `<img>` exists). Root cause was
   deeper: `logo-mark.png` is a **tall pin (148×238, ratio ≈ 0.62)** but the header,
   footer, and auth logos rendered it at 36×36 / 32×32 — squashing the protected logo.
   Fixed all four usages to preserve the true ratio (22×36 header, 20×32 footer).
5. **Lint** — removed an unused `WORLDS` import in `groups/page.tsx`.

## Known gaps / deferred (honest)

- **Next ESLint plugin** not installed (cosmetic build warning). Decision pending.
- **Sample data** is clearly labeled «نمونه» everywhere — no fabricated real data
  (non-negotiable #5 respected). Real content arrives with host onboarding.
- **Join / membership / payment** are intentionally disabled with honest copy.
- **Groups** are display-only; group creation/membership is R2+.
- **Screenshots** could not be visually reviewed in this session (image view
  unavailable); QA relied on DOM snapshots + console. A human visual pass is
  recommended before any public deploy.
- **No deploy** performed (owner approval required).

## Verdict

Landing + app surfaces are **functionally complete for this slice** and pass all
automated gates. The product is demo-ready locally. Next: owner visual review,
then decide on the Next ESLint plugin, then proceed to the next roadmap slice.
