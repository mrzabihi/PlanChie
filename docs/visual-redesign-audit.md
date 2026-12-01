# Visual Redesign — Audit (Phase 1)

> Date: 2026-12-01 · Scope: landing + web app visual/experience transformation.
> This is the discovery record that precedes the redesign. It does not change behavior.

## 1. Stack & structure

- **Framework:** Next.js 15 (App Router), React 19, TypeScript, RTL-first.
- **Styling:** one global stylesheet `apps/web/src/app/globals.css` (CSS variables + utility
  classes). No Tailwind, no CSS-in-JS. This is the single source of design tokens today.
- **Route groups:**
  - `(marketing)` → landing (`/`), header/footer, public.
  - `(auth)` → `/auth` phone + OTP.
  - `(product)` → `/home`, `/discover`, `/plans`, `/plans/new`, `/plans/[id]`, `/groups`,
    `/profile`, `/offline`.
- **Host split:** `middleware.ts` maps `planchie.com` → landing, `app.planchie.com` → app.
- **Data:** dev in-memory stores (no DB locally); sample plans clearly labeled `isSample`.
- **Motion:** a single `Reveal` component (IntersectionObserver → `.is-visible`), CSS transitions.
  No animation library installed. `prefers-reduced-motion` honored globally.

## 2. Brand assets (real, in `apps/web/public/brand/`)

| File | Use |
|---|---|
| `logo-mark.png` | The protected location-pin logo mark (header, footer, icons). |
| `logo-outline.png` | Outline lockup variant. |
| `chiyo-poses.png` | The Chiyo mascot (living pin) — multiple poses. |
| `chiyo-dark.png` | Chiyo in a night/dark treatment. |
| `app-icons.png` | App icon sheet. |
| `brand-values.png` | Brand values board. |

**Rule:** never redraw, morph, or replace the logo/Chiyo. Only move, scale, and animate with
restrained motion (enter, gentle float, slight look/rotate). No face morphing.

## 3. Typography

- **Bonyan** is the brand Persian typeface. Full family available at
  `Visual Identity/Assets/Bonyan v1.0/01 Font Family/webfont/woff2/`:
  Thin, ExtraLight, Light, Regular, Medium, SemiBold, Bold, ExtraBold, Black.
- **Current state:** the app does **not** load Bonyan. It falls back to Vazirmatn (runtime CDN)
  and Dana (not present). This is the single biggest identity gap.
- **Action:** copy 7 weights (Light→Black) into `apps/web/public/fonts/bonyan/` and wire
  `@font-face` with real file names. No guessing, no substitution.

## 4. Palette (official)

| Token | Hex | Role |
|---|---|---|
| Cream | `#F6F2E9` | Base background (day) |
| Sand | `#E7D8B5` | Secondary surface |
| Gold | `#CBB183` | Accent / action |
| Earth | `#6B5F4E` | Muted text / borders |
| Ink | `#2E2A25` | Primary text |

Status colors (pomegranate/sage/sky) remain for feedback only.

## 5. Current visual problems (why it feels primitive)

1. **No brand typeface** — generic fallback fonts; Persian hierarchy is flat.
2. **Generic glyph icons** — worlds/trust use text glyphs (`☾ ⛰ ◍ ✦ ❖ ❦ ☄ ✓ ◍ ✦ ☾`) that read
   as placeholders, not a designed icon system.
3. **Repetitive section rhythm** — heading + paragraph + 3–4 equal cards, repeated. No narrative,
   no scene transitions, no visual storytelling.
4. **Flat hero** — a gradient block with a card; no spatial composition, no depth, no motion story.
5. **Glass is under-used and inconsistent** — one `--glass-bg`; no layered depth, no refraction,
   no controlled highlights. App surfaces are mostly flat cream cards.
6. **Weak motion** — only a single fade-up reveal; no scroll-linked scenes, no stagger rhythm,
   no micro-interactions on controls.
7. **App feels like a plain form app** — cards, inputs, nav are functional but not premium; no
   liquid-glass hierarchy, no floating nav, no refined states.
8. **Footer copy** is generic ("تهران — ساخته‌شده برای وب…") and not brand-closing.
9. **No design-system doc** — tokens live only in CSS; no documented scale/usage.

## 6. Constraints to preserve

- All routes, auth flow, forms, dev stores, sample-data labeling, privacy rules, RTL, a11y,
  `prefers-reduced-motion`, and the protected logo/Chiyo must remain intact.
- No fabricated data, stats, team, or claims.
- No scroll hijacking; motion via transform/opacity; mobile lighter than desktop.

## 7. Creative direction (decided)

- **Landing:** cinematic, editorial, story-driven — a continuous scroll journey
  (start → discover → invite → build → groups → host → close), inspired by Paper Tiger's rhythm
  but built entirely from PlanChie's own identity, palette, type, and mascot.
- **App:** premium **Liquid Glass** — layered translucent surfaces, floating nav, refined depth,
  controlled highlights — used intentionally (nav, panels, cards, modals, toasts), never over
  content that needs contrast.
- **One design system** shared by landing and app; documented in `DESIGN_SYSTEM.md`.
