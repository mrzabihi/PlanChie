# ST06 — نمایش مناسب انتخاب کنم

| | |
|---|---|
| **نقش** | عضو |
| **هدف** | نمایش مناسب انتخاب کنم |
| **وقتی** | تم سیستم یا کاهش حرکت فعال است |
| **آنگاه** | رنگ و حرکت مطابق انتخاب بدون پرش اولیه اعمال شود و دفترچه در حالت ساده خوانا بماند |
| **بررسی‌ها** | `mobile`, `desktop` |

## What was built

- **`apps/web/src/lib/motion-preference.ts`** — pure preference logic:
  `MotionMode = "system" | "reduce" | "full"`, `MOTION_STORAGE_KEY =
  "planchie-motion"`, `parseMotionMode` (unknown → `system`), `resolveMotion`
  (system follows the OS `prefers-reduced-motion`; explicit choices override
  it), and `isSimpleBook` (reduce → simple passport book).
- **`apps/web/src/components/theme/motion-script.tsx`** — a tiny inline,
  render-blocking script mounted in the root `<head>` (`app/layout.tsx`) that
  sets `html[data-motion]` before first paint, so there is no flash of an
  animated state.
- **`apps/web/src/components/motion/motion-preference-provider.tsx`** — syncs
  the stored choice with the OS media query and writes `data-motion` on change.
- **`apps/web/src/components/motion/motion-provider.tsx`** — disables Lenis and
  GSAP ScrollTrigger when motion resolves to `reduce`.
- **`apps/web/src/components/pwa/splash-script.tsx`** — the splash is skipped
  when motion is reduced.
- **`apps/web/src/components/passport/passport-book.tsx`** — when
  `motion === "reduce"` the book renders every page stacked and readable
  (`passport-book--simple`, `passport-book__page--simple`) instead of the
  animated spread.
- **`apps/web/src/app/(product)/settings/settings-client.tsx`** — the appearance
  section has a «حالت حرکت» `role="radiogroup"` with system / reduce / full.
- **`apps/web/src/app/(product)/app.css`** and
  **`apps/web/src/app/(product)/passport/passport-book.css`** — simple-mode
  styles and reduced-motion rules.

## Tests

- `apps/web/src/lib/motion-preference.test.ts` — **4 tests**: parses known modes
  and falls back to system; system follows the OS reduced-motion flag; explicit
  choices override the OS flag; reduced motion puts the passport book in simple
  mode.

## Verification

- `npx vitest run apps/web/src/lib/motion-preference.test.ts` → **4 tests passed**.
- `npx tsc -b` → clean.
- Browser proof (system theme / reduced motion, no first-paint flash) and
  independent review remain pending.
