# PlanChie website illustrations

14 separate PNG illustrations, in a consistent cream, espresso, sage and gold 3D editorial style based on the PlanChie? mascot.

## Files

- `hero-idea-to-real-plan.png` — discover, plan, and meet; combines the three core steps with the “small idea, real plan” story.
- `discover-experiences.png` — discovering new experiences.
- `build-a-plan.png` — shaping the idea into a practical plan.
- `get-together.png` — friends meeting around a shared plan.
- `idea-takes-shape.png` — idea → route/calendar → in-person gathering.
- `online-film-watch-party.png` — host, film screening, guest critic, and mascot.
- `global-remote-planning.png` — people in different places planning together.
- `world-calm.png` — آرامش.
- `world-adventure.png` — ماجراجویی.
- `world-social.png` — اجتماعی.
- `world-creativity.png` — خلاقیت.
- `world-culture.png` — فرهنگ.
- `world-nature.png` — طبیعت.
- `world-night.png` — شبانه.

## Motion implementation notes

The PNGs are static and include transparency. Use `mousemove`/pointer position to apply a small `translate3d` and `rotateX`/`rotateY` to the illustration or its container, with a slow return to rest. A soft float animation can run on supporting objects. For per-object parallax, split or recreate those pieces as separate layers first; each PNG is one flattened illustration. Respect `prefers-reduced-motion` and disable pointer-driven effects on touch screens.

All website copy should be added as HTML so Persian type, RTL layout and responsive wrapping remain crisp.
