# RG01 — از پوسته واقعی به قابلیت‌ها برسم

| | |
|---|---|
| **نقش** | عضو |
| **هدف** | از پوسته واقعی به قابلیت‌ها برسم |
| **وقتی** | از زندگی من، جستجوی خانه و سایدبار به صفحات می‌روم |
| **آنگاه** | ناوبری شیشه‌ای پنج‌جایگاهی و سایدبار کار کنند؛ پوشش فرم و اجرای دوباره اسپلش رخ ندهد |
| **بررسی‌ها** | `mobile`, `desktop` |

## Gap found

- The shell contract (five-position glass bottom nav, four-group sidebar with
  collapsible drill-down, home search → discover, splash-on-full-load-only)
  was implemented but had no automated contract test, so a refactor could
  silently break a position, an ARIA attribute, the phone clearance, or the
  splash lifecycle.
- No proof document recorded the mobile and desktop checks.

## What was verified

- **Mobile bottom nav** (`apps/web/src/components/layout/app-nav.tsx`,
  `apps/web/src/app/globals.css`):
  - `<nav className="bottom-nav" aria-label="ناوبری پایین">` wrapping
    `<Glass className="bottom-nav__glass">` (Glisse liquid glass).
  - Exactly five positions: خانه / کشف · `MascotCreateButton` (ساخت پلن) ·
    پلن‌های من / زندگی من — the create action is the centre slot.
  - Active destination carries `aria-current="page"`.
  - Hidden on desktop (`.bottom-nav { display: none; }`), shown only at
    `max-width: 767px`, fixed with `env(safe-area-inset-bottom, 0px)` and
    `--bottomnav-h: 64px`.
  - Phone clearance: `.app-main { padding-block-end: calc(var(--space-9) + 64px); }`
    in `app.css` and `calc(var(--bottomnav-h) + var(--space-6))` in
    `globals.css` — the fixed nav never covers form fields.
- **Desktop sidebar** (`app-nav.tsx`, `app-sidebar.tsx`, `globals.css`):
  - Four groups in order: امروز / برنامه‌ها / زندگی من / بیشتر.
  - Collapsible groups expose `aria-expanded`, `aria-controls` and `hidden`;
    the active branch is forced open regardless of stored state.
  - Open state persists under `planchie.sidebar.groups`.
  - Independent scroll container (`overflow-y: auto`, `overscroll-behavior:
    contain`) with the scrollbar on the right in RTL (`direction: ltr` on the
    container, `direction: rtl` on children).
  - Hidden on phones, `display: flex` from `min-width: 768px`; landmark
    `aria-label="ناوبری اصلی"`; active link `aria-current="page"`.
  - The product layout mounts both `<AppSidebar />` and `<AppBottomNav />`.
- **Home search** (`home-search-entry.tsx`, `home-search.ts`):
  `router.push(homeSearchHref(query))` → `/discover` for an empty query,
  `/discover?q=…` (URL-encoded) for a query; the home page mounts the entry.
- **Splash** (`splash-script.tsx`, `knit-splash.tsx`, `app/layout.tsx`):
  - `SplashScript` is a render-blocking inline script in the root `<head>`;
    it decides per full document load only (no `sessionStorage` / seen flag)
    and targets `/`, `/home`, `/invite/*`.
  - `KnitSplash` is mounted once in the root layout, has no `usePathname` /
    `useRouter` hooks, and its decision effect runs once on mount (`[]`) while
    the animation effect depends only on `show` — a client-side route change
    cannot re-trigger it.

## Verification

- `npx vitest run apps/web/src/components/layout/shell-contract.test.ts`
  → **1 file, 19 tests passed** (mobile 6, desktop 8, home search 2, splash 3).
- `npx tsc -b` → clean.
- `node docs/execution/gate.mjs` → 0 issues.
