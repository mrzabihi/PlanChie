# Component Mapping — Aceternity pattern → PlanChie primitive

Every primitive lives in `apps/web/src/components/visual/`, is plain CSS + existing design
tokens, is RTL-safe, respects `prefers-reduced-motion`, and adds **zero** dependencies.

| Aceternity pattern | PlanChie primitive | File | Used on |
|---|---|---|---|
| Spotlight | `Spotlight` | `spotlight.tsx` | Landing hero, closing |
| Bento Grid | `BentoGrid` / `BentoCell` | `bento-grid.tsx` | Home discovery, admin KPIs |
| Glare Card | `GlareCard` | `glare-card.tsx` | Plan/experience cards |
| Magnetic Button | `MagneticButton` | `magnetic-button.tsx` | Primary CTAs |
| Text Generate / Reveal | `TextReveal` | `text-reveal.tsx` | Hero headline |
| Moving Border | `MovingBorder` | `moving-border.tsx` | Featured CTA |
| Stateful Button | `StatefulButton` | `stateful-button.tsx` | Wizard submit / publish |
| Animated Tabs | `AnimatedTabs` | `animated-tabs.tsx` | Profile / admin sections |
| Timeline | `Timeline` | `timeline.tsx` | Passport / lifecycle |
| Empty State | `EmptyState` | `empty-state.tsx` | Discover / notifications |
| Stats card | `StatCard` | `stat-card.tsx` | Admin dashboard |

## Design rules for every primitive

1. **Tokens only** — colours, spacing, radius, shadow, motion come from `globals.css` custom
   properties. No hard-coded hex except where a token does not exist yet (then add the token).
2. **RTL-safe** — use logical properties (`margin-inline`, `inset-inline`, `padding-inline`),
   never `left`/`right` for layout. Directional icons flip via `[dir="rtl"]` rules.
3. **Reduced motion** — every animation is wrapped in a `@media (prefers-reduced-motion: reduce)`
   override that removes transform/opacity animation and shows the final state.
4. **Touch-first** — no interaction requires hover. Hover effects are enhancements; the base
   state is complete without them.
5. **No layout shift** — animations use `transform`/`opacity` only, never width/height/top/left.
6. **Composable, typed** — small props, no boolean soup. Business logic stays out of visuals.

## What was deliberately NOT imported

- Tailwind CSS (project has none; adding it would fork the styling system).
- Framer Motion (GSAP + Lenis already present; a second engine is forbidden by the directive).
- WebGL / 3D components (bundle + GPU cost, no product need).
- Any paid / All-Access block (no authorised access; not bypassed).
