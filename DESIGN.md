# DESIGN.md — PlanChie? (پلن‌چیه؟)

> **Read this before building or changing any UI in this repo.**
> Every rule below traces to an explicit owner instruction, a correction, or a confirmed
> decision. Each rule carries its *why* and a dated source comment. When a rule and a
> new instruction conflict, the newer instruction wins — update the rule, don't ignore it.
>
> Companion documents: `docs/redesign/design-direction.md` (the visual language),
> `ILLUSTRATION_ASSET_MAP.md` (measured asset inventory), `PROJECT_KNOWLEDGE.md` (product).

---

## 0. The one idea

**PlanChie turns a small idea into a real plan — a journey.** The interface is a *warm,
tactile, editorial journey*: cream paper, clay characters, one gold route, big quiet type.
Three words: **Warm · Editorial · Tactile.**

<!-- 2026-12-01: owner — "فقط Design Direction" first; the whole product must share one visual language. -->

---

## Surfaces

- **Glass is rare and meaningful, never the default surface.** Glass is allowed only for:
  the sticky header, floating chips that sit *over* a clay scene, and the auth card. Dense
  content, forms, FAQ, lists, and anything the user must read carefully are **solid**
  (`--color-bg-elevated`), never blurred.
  Why: when every card is translucent nothing has hierarchy and body text loses contrast.
  <!-- 2026-12-01: owner — "پالت رنگی اش حفظ بشه ولی شیشه ای و گلس liquid glass و galssmorphism باشه" — glass is required, but the direction doc records that glass-everywhere was the failure. -->
- **Never stack glass on glass.** A glass panel never sits on another glass panel.
  Why: two blurs compound into mud and destroy legibility.
- **Every glass surface has a solid fallback** via
  `@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))`.
  Why: Firefox/older engines and reduced-transparency users must still get a readable card.
- **Raised surfaces separate from the paper with a soft shadow, not a heavy border.**
  A 1px sand border is fine as a hairline; a thick or dark border is not.
  Why: cream paper + heavy borders reads as a wireframe, not a printed field guide.

## Color

- **Use the real brandbook palette only** — Cream `#f6f0e6`, Sand `#e7d8b5`, Gold
  `#c6a154`, Earth `#6b5f4e`, Ink `#1a1a1a` (+ Night theme). Never introduce a new hue.
  Why: brand non-negotiable #16; the brandbook overrides the doc's proposed palette.
  <!-- 2026-11-30: CLAUDE.md non-negotiable #16. -->
- **Gold is never body text on cream.** Gold is for large display accents, the Amber Path,
  and button fills with ink text. Body/secondary text uses ink or earth.
  Why: gold-on-cream fails WCAG AA at body sizes.
- **No purple gradients, no neon, no cold gray.** Warmth is the identity.
  <!-- 2026-12-01: design-direction.md §9 "What we will NOT do". -->
- **Status colors (success/warn/error) are the only exception** to the palette, and only
  as status, never as decoration.

## Typography

- **Headings are Bonyan Light (300). Never Bold/Black.** Emphasis inside a heading uses
  Medium (500) or a gold underline stroke — never a heavier weight.
  Why: Persian display type at 700–900 reads heavy and generic; the brand wants light display.
  <!-- 2026-12-01: design-direction.md §3, owner-approved. -->
- **No negative `letter-spacing` on Persian, no `scaleX`, no `white-space: nowrap`** to force
  a long heading onto one line. Let it wrap; control the column width instead.
  Why: negative tracking and horizontal scaling break Persian letter joining and look cheap.
- **No `text-align: justify`** on headings, buttons, or short text.
- **Body line length is capped (~62ch); lead paragraphs ~46ch.** Headings are capped by
  column width, not by shrinking the font.
- **Bonyan only.** No second display font, no Inter/Roboto/system fallback as a design choice.
  <!-- 2026-11-30: CLAUDE.md — "Typography is Dana (headings) + Vazirmatn (body)" was superseded by the owner's Bonyan decision; Bonyan is the single family. -->
- **Every heading is checked in the browser at 360px** — nothing may clip, overlap, or hide
  behind glass.

## Spacing & layout

- **Asymmetric editorial composition.** Big type on one side, a clay scene bleeding off the
  edge on the other. Overlap only when it serves the story, never as decoration.
- **No repeated "Heading → paragraph → three cards" grid.** Each section gets a composition
  that fits its content: a two-column beat, a horizontal rail, a single product moment, a
  full-bleed scene.
  Why: the repeated 3-card grid was the single most "AI template" tell in the old build.
  <!-- 2026-12-01: design-direction.md §2.2 and §7. -->
- **Text never bleeds past the container; scenes may.** Equal left/right content edges.
- **Generous vertical rhythm** between sections (`--space-8/9`), one idea per screen where
  it fits.
- **Use the spacing scale tokens** (`--space-1..9`), never ad-hoc pixel gaps.

## RTL & direction

- **The document is native RTL** (`<html lang="fa-IR" dir="rtl">`). Use logical properties
  (`margin-inline`, `inset-inline`, `padding-block`) by default.
- **When a physical order is required, force it with `direction: ltr` on that container —
  never rely on RTL auto-flow to produce it.**
  Why: the phone row must read *country selector on the LEFT, number on the RIGHT*; RTL
  auto-flow reverses that. The owner called this out explicitly.
  <!-- 2026-12-01: owner — "The country selector and dialing code MUST be positioned on the LEFT side of the phone number input... Do not allow automatic RTL rendering to reverse the intended visual order." -->
- **A dropdown anchored inside an LTR-forced row must anchor with physical `left/right`,
  not `inset-inline-start`.**
  Why: the panel's own `direction: rtl` makes `inset-inline-start: 0` resolve to its *right*
  edge, pushing it off-screen left. (Measured bug: panel at `x:-160`.)
  <!-- 2026-12-01: measured fix in globals.css `.country-select__panel`. -->
- **A centred grid column must be `minmax(0, 1fr)`.** An implicit `auto` track sizes to the
  child's max-content width and overflows narrow viewports.
  Why: the auth card measured 425px wide inside a 390px viewport and clipped the country
  selector until the track was made shrinkable.
  <!-- 2026-12-01: measured fix in globals.css `.auth-shell`. -->
- **Tall centred content uses `place-items: safe center`** so the top is never clipped when
  the card is taller than the viewport.

## Illustration & imagery

- **The clay illustrations are transparent editorial plates, not photographs.** They float
  un-framed on the paper with a radial glow behind and a silhouette `drop-shadow`.
  **Never** put one inside a rounded card, frame, or `object-fit: cover` crop, and never give
  it a background fill.
  Why: measured — all 17 web plates have corner alpha 0. Framing a transparent plate wastes
  its silhouette and makes it look like a stock photo.
  <!-- 2026-12-01: ILLUSTRATION_ASSET_MAP.md §0; owner — illustrations must be integral to compositions, "NOT images inside cards". -->
- **Measure before use.** Verify dimensions and corner alpha in the browser; do not trust
  filenames.
  <!-- 2026-12-01: owner — "Do not assume the filenames describe the images accurately. Visually inspect the actual files." -->
- **Never overwrite or delete the originals** in `Visual Identity/`.
  <!-- 2026-12-01: owner — "Do not overwrite or delete original illustration files." -->
- **The mascot is restrained:** hero, story beats, and world identity only — never on every
  card, never in checkout.
  <!-- 2026-11-30: CLAUDE.md non-negotiable #15. -->
- **No stock photos, no reference-site assets.** Only PlanChie's own clay scenes and logo.
- **All Persian copy stays HTML**, never baked into an image, so RTL, wrapping, and type stay
  crisp.

## Motion

- **Motion is physical and quiet, never decorative.** One staggered entrance on load; scroll
  reveals fade+rise 16px once (never re-run); the Amber Path draws with scroll progress.
- **Pointer parallax is desktop + fine-pointer only** (≤8–12px), disabled on touch.
- **`prefers-reduced-motion` → everything is static and complete.** No float, no parallax,
  no draw-on. Content is fully legible with JS disabled.
- **No scroll hijacking, no endless floating objects, no repetitive reveal spam.**
  <!-- 2026-12-01: design-direction.md §8; OPERATION PLAN CHIE §6. -->

## Interaction & states

- **No fake or nonfunctional controls.** Every button does something real or shows an honest
  "coming soon" toast.
  Why: owner required Google/Apple/Email to toast «به‌زودی فعال می‌شود» rather than pretend.
  <!-- 2026-12-01: owner — "ورود با جیمیل و اپل آیدی و ایمیل بعد از کیلیک باید taost بیاد که بزودی فعال میشه". -->
- **Never replace working logic with mocks, and never simulate a successful login.**
  Preserve existing endpoints, OTP, session, and redirect handling.
  <!-- 2026-12-01: owner auth brief — "Do not replace working authentication logic with mock implementations." -->
- **Every interactive element has hover, focus-visible, active, and disabled states.**
- **Loading states are explicit** (button label changes, spinner), never a silent freeze.
- **Errors are inline and announced** (`role="alert"`, `aria-invalid`, `aria-describedby`).

## Accessibility

- **WCAG 2.2 AA is a floor, not a goal.** Contrast checked in both themes; focus-visible
  rings on every control; touch targets ≥ 44px; semantic landmarks.
  <!-- 2026-11-30: CLAUDE.md non-negotiable #13. -->
- **Mobile, RTL, weak-network first.** Test at 360px before 1440px.

## Copy

- **No fabricated data.** No fake stats, testimonials, prices, capacities, or live events.
  Sample content is labelled as a *type of experience*, never a real event.
  <!-- 2026-11-30: CLAUDE.md non-negotiable #5. -->
- **Persian, warm, plain.** Short sentences, no marketing superlatives, no English jargon
  where a Persian word exists.

---

## Verification gates (do not claim done without these)

1. **Rendered, not compiled.** A page is done only when its actual browser rendering was
   inspected at 1440 / 1280 / 768 / 390 / 360, in day and night.
2. **Measured, not assumed.** Responsive bugs are confirmed with `getBoundingClientRect` /
   `scrollWidth` vs `innerWidth` before "fixing".
3. **Functional regression tested.** Navigation, auth, validation, and redirects still work.
4. **No critical console errors.**
   <!-- 2026-12-01: OPERATION PLAN CHIE §11–12. -->
