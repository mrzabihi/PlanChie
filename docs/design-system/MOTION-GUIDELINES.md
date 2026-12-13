# Motion Guidelines — PlanChie

Motion explains relationships and gives feedback. It is never decoration for its own sake.

## Engine

- **GSAP + Lenis** are the only animation engines (already installed). Do not add Framer Motion,
  Anime.js, or a second scroll controller.
- Scroll reveal uses the dependency-free `Reveal` (IntersectionObserver) primitive.
- CSS transitions handle hover/focus/state changes.

## Tokens

| Token | Value | Use |
|---|---|---|
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Entrances, reveals |
| `--ease-spring` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | Playful confirmations |
| `--dur-fast` | short | Hover, focus, taps |
| `--dur-base` | medium | Panels, tabs |
| `--dur-slow` | long | Page-level transitions |

## Rules

1. **Animate `transform` and `opacity` only.** Never animate `width`, `height`, `top`, `left`,
   `margin` — they cause layout thrash and jank on mobile.
2. **Durations:** micro-feedback 120–200ms; panel/tab 200–320ms; page 320–480ms. Nothing longer
   than ~500ms for UI feedback.
3. **No scroll-jacking.** Lenis smooths scroll; it never hijacks or locks it.
4. **No infinite/continuous animation** except a single, slow, low-cost ambient effect where it
   genuinely helps (e.g. hero spotlight drift), and it must stop under reduced motion.
5. **Reduced motion is mandatory.** Every primitive ships a
   `@media (prefers-reduced-motion: reduce)` block that removes transforms and shows the final
   state instantly.
6. **Mobile:** hover-dependent motion is replaced by explicit touch states. Pointer-tracked
   effects (glare, magnetic) degrade to a static, complete state on touch devices.
7. **Never hide content behind animation.** Form fields, primary buttons, and event facts are
   visible immediately; animation only enhances their entrance.
8. **Accessibility:** motion must not interfere with keyboard focus, form submission, or
   screen-reader order.

## Per-primitive motion budget

| Primitive | Motion | Reduced-motion fallback |
|---|---|---|
| Spotlight | slow radial drift | static gradient |
| TextReveal | word stagger fade-up | all words visible |
| GlareCard | pointer-tracked sheen | static highlight |
| MagneticButton | small pointer offset | no offset |
| MovingBorder | conic gradient rotation | static border |
| StatefulButton | state cross-fade | instant state |
| AnimatedTabs | sliding indicator | instant indicator |
| Timeline | reveal on scroll | all visible |
