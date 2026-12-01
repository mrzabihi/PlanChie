# PlanChie? — Design System

> Single source of truth for the visual language shared by the landing and the web app.
> Tokens live in `apps/web/src/app/globals.css`. This doc explains intent and usage.

## 1. Typeface — Bonyan

The official Persian typeface, self-hosted at `/public/fonts/bonyan/` (7 weights, woff2),
wired via `@font-face` in `globals.css`. No CDN dependency.

| Weight | Token use |
|---|---|
| 300 Light | large display accents (rare) |
| 400 Regular | body text |
| 500 Medium | UI labels, secondary headings |
| 600 SemiBold | buttons, nav, emphasis |
| 700 Bold | section headings |
| 800 ExtraBold | hero / display |
| 900 Black | oversized display only |

**Persian rules:** no artificial letter-spacing on body text; generous line-height (1.75 body,
1.08 display); headings never justified; CTA/headings never justified.

## 2. Color

| Token | Day | Role |
|---|---|---|
| `--color-bg` | Cream `#F6F2E9` | page base |
| `--color-surface` | Cream 100 | cards |
| `--color-surface-2/3` | Sand | nested surfaces |
| `--color-text` | Ink `#2E2A25` | primary text |
| `--color-text-muted` | Earth `#6B5F4E` | secondary text |
| `--color-action` | Gold `#CBB183` | accent / action |
| `--color-action-hover` | Earth 800 | hover / links |

Night theme (`[data-theme="night"]`) flips surfaces to dark and gold to light. Status colors
(pomegranate/sage/sky) are feedback only.

## 3. Liquid Glass

Three intentional layers — never blanket the page in blur.

| Class | Blur | Use |
|---|---|---|
| `.glass--1` | 10px | chips, inline panels, subtle |
| `.glass` (2) | 18px | cards, floating panels |
| `.glass--3` | 28px | nav, modals, toasts |

- `.glass-edge` adds a top light-catch highlight (the "liquid" refraction cue).
- Text on glass must keep AA contrast; if a surface needs density, use a solid surface instead.
- `@supports not (backdrop-filter)` falls back to a solid readable surface.

## 4. Type scale

`--text-xs … --text-6xl` plus `--text-display` (fluid `clamp`). Helpers: `.display`, `.eyebrow`,
`.lead`, `.prose`.

## 5. Spacing, radius, elevation

- Spacing: 8pt grid `--space-1…9`.
- Radius: `--radius-sm/md/lg/xl/pill`.
- Elevation: `--shadow-sm/md/lg/gold` + `--glass-shadow(-strong)`.

## 6. Motion

- Durations `--dur-fast/base/slow`; easings `--ease-out`, `--ease-spring`.
- Motion is transform/opacity only; scroll reveals fire once; mobile is lighter than desktop.
- `prefers-reduced-motion` disables non-essential motion globally (already enforced).

## 7. Components

Shared classes: `.btn` (+ variants), `.card`, `.badge`, `.chip`, `.field`, `.toast`, `.modal`,
`.skeleton`, `.tabs`. App and landing both consume these — no per-page bespoke styling.

## 8. Accessibility

- RTL at the structural level (`dir="rtl"`, logical properties).
- Visible focus (`:focus-visible`), 44×44 touch targets, semantic headings, ARIA on controls.
- Decorative icons hidden from AT; operational icons carry Persian labels.
