# REDESIGN_PROGRESS — PlanChie (پلن‌چیه؟)

> Resume file. If work is interrupted, read this first. It records what is done,
> what is pending, and the verification status of each route. Last updated: 2026-12-05.

## Design language (the rulebook)

The durable rulebook is **`DESIGN.md`** (Warm · Editorial · Tactile). Every UI change
must follow it. Key rules that shaped this pass:

- Glass is **rare** — sticky header, floating chips over clay scenes, the auth card only.
  Never stack glass on glass. Dense content (forms, lists) stays on solid paper.
- **Illustrations float un-framed** — transparent clay plates with a radial glow and a
  silhouette drop-shadow. Never inside a card, frame, cover-crop, or tinted box.
- Headings are **Banyan Light (300)** — never Bold/Black, no negative tracking.
- **Force physical order with `direction: ltr`** where RTL auto-flow would reverse intent.
- No repeated "Heading → paragraph → three cards" grid. Editorial rows and asymmetric
  composition instead.

## Route status

| Route | Surface | Status | Verified |
|---|---|---|---|
| `/` | marketing | Redesigned (scroll narrative, floating plates) | ✅ rendered, 40/40 reveals fire, no console errors; hero headline balanced to 2 lines at 1440 & 390 |
| `/auth` | auth | Redesigned (phone-first glass card, country selector left / number right) | ✅ rendered; Google/Apple/Email toasts fire; phone OTP login works |
| `/home` | product | Redesigned (asymmetric hero, floating world rail, editorial experience rows) | ✅ 390/768/1280; no overflow |
| `/discover` | product | Redesigned (filter bar, editorial result rows) | ✅ 390/768/1280; all 8 images load; LCP priority set |
| `/plans` | product | Redesigned (hairline ledger rows, status dot) | ✅ empty + populated states; create flow verified |
| `/plans/new` | product | Redesigned (3-step wizard, live floating preview) | ✅ full create flow → row appears in `/plans` |
| `/plans/[id]` | product | Redesigned (editorial article + paper aside) | ✅ sample + real plan; private-plan guard works |
| `/groups` | product | Redesigned (editorial rows, floating world plates) | ✅ rendered |
| `/profile` | product | Redesigned (editorial head + paper sections) | ✅ rendered; interests use real line icons |
| `/offline` | product | Redesigned (empty-state) | ✅ rendered |

## Components built

- `components/ui/icons.tsx` — 24×24 line-icon family (replaces text glyphs).
- `components/ui/world-icon.tsx` — seven neutral line icons for the Worlds.
- `components/layout/app-nav.tsx` — desktop nav + mobile bottom nav, real active state
  (with `exclude` so `/plans/new` does not also activate «پلن‌های من»).
- `components/layout/user-menu.tsx` — account menu, client-side logout via fetch.
- `components/layout/app-header.tsx` — sticky glass header.
- `app/(product)/app.css` — product-surface editorial primitives (hero, rows, wizard,
  plan detail, groups, profile).
- `app/icon.tsx` — generated favicon (fixes the `/favicon.ico` 404).

## Quality gates

- `npx tsc -p apps/web --noEmit` — **clean**.
- `npx eslint src` (apps/web) — **clean** (0 errors, 0 warnings).
- Console errors on `/`, `/home`, `/discover`, `/plans`, `/plans/new`, `/plans/[id]`,
  `/groups`, `/profile`, `/auth` — **none**.
- Responsive: 360 / 390 / 768 / 1280 / 1440 — no horizontal overflow; header fits at
  768 (CTA hidden 768–900); bottom nav present < 768; desktop nav hidden < 768.
- Both themes (day / night) inspected on home, discover, plan detail.
- No-JS fallback added (`<noscript>` in root layout) so scroll-reveal content is never
  permanently invisible without JavaScript.

## Known follow-ups (not defects)

- ~~Production `pnpm build` not yet run~~ — **run 2026-12-05: green, 22 routes built.**
- ~~Redesign uncommitted~~ — **committed 2026-12-05 as `9b0d47a`** (55 files, +4130/−1145).
- `DESIGN_AUDIT.md` / `DESIGN_SYSTEM.md` are summarized in `DESIGN.md`; the standalone
  audit/system docs are optional expansions.
- Real discovery, the 3-layer recommender, payments, and group membership are R3+ scope;
  their controls are honestly disabled with "coming soon" copy — never faked.

## Closure (2026-12-05)

The 2026-12-01 total design reconstruction is **complete and closed**:

- All 10 routes redesigned and verified (table above).
- Quality gates: `tsc --noEmit` clean · `eslint src` clean · `pnpm build` green (22 routes).
- Everything committed on `main` as `9b0d47a`.
- Dev server running on `:3000` for owner review.

Next phase per the delivery process: R2 (the next vertical slice after R1 foundation).
