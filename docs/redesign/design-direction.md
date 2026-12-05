# PlanChie? — Design Direction (unified visual language)

> Status: **approved direction for implementation** · Date: 2026-12-01
> This is the single visual language every surface (landing, auth, app shell, internal
> pages) must obey. It replaces the previous "liquid-glass everywhere + 3-card grids"
> approach. It keeps the brand palette, the Bonyan typeface, and the protected pin
> mascot exactly as they are.

## 1. The one idea

**PlanChie turns a small idea into a real plan — a journey.** The whole interface is
built as a *warm, tactile, editorial journey*: paper ground, clay characters, a single
gold route that threads the page, and big quiet type. It should feel like a beautifully
printed field guide to good times — not a SaaS dashboard, not an AI template.

Three words: **Warm · Editorial · Tactile.**

- **Warm** — cream paper, clay 3D, gold light. Never cold gray, never neon, never purple.
- **Editorial** — huge light-weight Persian headings, generous leading, asymmetric
  composition, real hierarchy. Type does the heavy lifting; decoration does not.
- **Tactile** — the clay scenes and the mascot are the "photography." Surfaces feel like
  paper and glass you could touch. Motion is physical, not decorative.

## 2. What was wrong before (why we are not patching it)

1. **Hero collision.** The display heading overlapped the mascot card; the mascot sat in a
   plain white rounded box; floating chips were placed at random percentages and drifted
   over text. Composition was unbalanced.
2. **Repetition.** "Heading → paragraph → three cards" repeated for every section. No
   narrative, no rhythm, no reason for each section to exist.
3. **Wrong type weight.** Headings used Bold/Black (700–900). Persian display type at that
   weight reads heavy and generic. The brand wants **Light** display type.
4. **Glass everywhere.** Every card was translucent, so nothing had hierarchy and text
   legibility suffered. Glass must be *rare and meaningful*.
5. **The best assets were unused.** The clay scenes (`friends-outing`, `local-meetup`,
   `clay-ticket-orbit`) — the most distinctive thing PlanChie owns — were not on the page.

## 3. Typography (the biggest lever)

Bonyan is self-hosted, weights 300–900. Rules:

| Role | Weight | Size | Line-height | Notes |
|---|---|---|---|---|
| Display (hero H1) | **Light 300** | `clamp(2.6rem, 6.4vw, 5.25rem)` | 1.14 | Never Bold. Never negative tracking. |
| Section H2 | **Light 300** | `clamp(1.9rem, 4.2vw, 3.25rem)` | 1.2 | One idea per heading. |
| Card / sub H3 | **Medium 500** | `1.375rem` | 1.35 | |
| Lead paragraph | Regular 400 | `clamp(1.05rem, 1.6vw, 1.25rem)` | 1.9 | Max ~46ch. |
| Body | Regular 400 | `1rem` | 1.85 | Max ~62ch. |
| Eyebrow / label | **SemiBold 600** | `0.8125rem` | 1 | `letter-spacing: 0.06em` (positive only). |
| Button | **SemiBold 600** | `1rem` | 1 | |

Hard rules (from the owner brief):
- **No Bold/Black on headings.** Emphasis inside a heading uses Medium (500) or a gold
  underline stroke — never a heavier weight.
- **No negative `letter-spacing`** on Persian, no `scaleX`, no `white-space: nowrap` to
  force long headings onto one line. Let them wrap naturally; control column width instead.
- **No `text-align: justify`** on headings, buttons, or short text.
- Body line length capped (~62ch) for readability; headings capped by column, not by
  shrinking the font.
- Every heading must be checked visually in the browser at 360px — nothing may clip,
  overlap, or hide behind glass.

## 4. Color — semantic use of the real palette

Palette is fixed (from `Visual Identity/`). We only assign *roles*:

| Token | Value | Role |
|---|---|---|
| `--color-bg` | cream `#f6f0e6` | Paper ground for the whole page. |
| `--color-bg-elevated` | `#fffdf8` | Solid cards, forms, dense content. |
| `--color-surface-2/3` | sand `#e8dcc0` / `#e7d8b5` | Quiet bands, chips, dividers. |
| `--color-text` | ink `#1a1a1a` | Primary text. |
| `--color-text-muted` | earth `#6b5f4e` | Secondary text. |
| `--color-action` | gold `#c6a154` | Primary action, the Amber Path, accents. |
| `--color-action-hover` | earth-800 `#6b4f2e` | Pressed / hover action. |
| `--color-path` | gold | The route line. |

Night theme keeps the same roles with the existing dark tokens. **Contrast is checked in
both themes**; gold is never used for body text on cream (too low contrast) — only for
large display accents, the path, and button fills with ink text.

## 5. Surfaces — a strict hierarchy (glass is rare)

1. **Paper (default).** Cream ground with a very subtle grain overlay (SVG noise, ~3%
   opacity). This is 90% of the page.
2. **Solid card.** `--color-bg-elevated`, 1px sand border, soft shadow. For dense content,
   forms, FAQ, lists. **No blur.**
3. **Glass (rare).** Only for: the sticky header, floating chips that sit *over a clay
   scene*, and the invite card. Uses `--glass-2/3` tokens. Never stack glass on glass.
   Always has a `@supports not (backdrop-filter)` solid fallback.

Rule: if a surface holds text the user must read carefully, it is **solid**, not glass.

## 6. The Amber Path (the narrative spine)

A single continuous gold route line is the brand's connective motif. It appears:
- in the hero, drawing from the mascot outward as the page loads;
- as a thin connector between the "journey" beats (idea → plan → people → experience);
- as a subtle underline stroke under one key word per section.

It is drawn with `stroke-dashoffset` driven by scroll progress (`--p`), and is **static
and complete** under `prefers-reduced-motion`.

## 7. Composition

- **Asymmetric editorial layout.** Big type on one side, a clay scene bleeding off the
  edge on the other. Overlap is allowed when it serves the story; never as decoration.
- **One section per screen** on desktop where it fits; generous vertical rhythm
  (`--space-8/9` between sections).
- **No repeated 3-card grid.** Each section gets a composition that fits its content:
  a two-column beat, a horizontal world rail, a single product moment, a full-bleed scene.
- **Equal left/right content edges** within the container; scenes may bleed past the
  container but text never does.

## 8. Motion language

Physical, quiet, purposeful. See `motion-spec.md` for the full table. Summary:
- **Hero entrance:** one staggered reveal on load (eyebrow → heading → lead → CTAs →
  scene). ~600ms total, `--ease-out`.
- **Scroll reveals:** sections fade+rise 16px once, via IntersectionObserver. Never re-run.
- **The path draws** with scroll progress.
- **Clay scenes** get a tiny pointer parallax on desktop only (≤8px), none on touch.
- **Cards lift 2px** on hover; buttons press on `:active`.
- **Reduced motion:** everything becomes a static, complete layout. No parallax, no
  draw-on, no float. Content is fully legible with JS disabled.

## 9. What we will NOT do

- No purple gradients, no generic SaaS hero, no "three identical feature cards."
- No glass on every surface; no heavy blur behind body text.
- No fake stats, testimonials, prices, capacities, or live events. Sample content is
  labeled as a *type of experience*, never a real event.
- No stock photos or reference-site assets. Only PlanChie's own clay scenes and logo.
- No new display font. Bonyan only.
- No redesign of the protected pin logo or the mascot's identity.

## 10. How this applies beyond the landing

The same tokens, type scale, surface hierarchy, and motion rules govern the auth surface
and the app shell. The landing is the reference implementation; the app inherits it.
