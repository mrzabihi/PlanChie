# Kashi design-system audit — PlanChie (2026-12-14)

A product-wide audit of PlanChie against the **Kashi** Persian design system (a
Persian UI system inspired by Kashan tilework: geometric discipline, RTL correctness,
Persian typography rigor, accessible contrast), followed by a **selective** integration
of only the justified items. PlanChie's own identity — Cream/Gold/Earth/Ink + Night
palette, Bonyan/Vazirmatn type, Liquid Glass, the protected location-pin logo, and Chiyo
— is preserved. Nothing here replaces the palette, fonts, logo, or mascot.

## Method

Read the token layer (`apps/web/src/app/globals.css`), the surface CSS
(`(product)/app.css`, `(marketing)/landing.css`, `magazine.css`), and representative
pages. Checked: token completeness, focus appearance, contrast, RTL, Persian typography,
spacing/radius scales, and reduced-motion.

## Findings and decisions

| # | Finding | Kashi principle | Decision | Action |
|---|---|---|---|---|
| 1 | `--color-focus` referenced 21× but **never defined** — those focus outlines were invalid and could fail to render | Focus must be visible (WCAG 2.2 Focus Appearance) | **ADOPT** | Defined `--color-focus` (ink on light, cream on night) |
| 2 | `--space-10` used but undefined | Complete spacing scale | **ADOPT** | Added `--space-10: 128px` |
| 3 | `--radius-full` used but undefined | Complete radius scale | **ADOPT** | Added `--radius-full: 999px` |
| 4 | `--color-text-subtle` = `#8a7d6a` → **3.73:1** on cream, below AA 4.5:1 | Accessible contrast | **ADOPT** | Darkened to `#6f6353` → 5.43:1 |
| 5 | Persian body line-height 1.75–1.85 | Persian text needs generous leading | **KEEP** | Already correct — no change |
| 6 | ZWNJ (نیم‌فاصله) used consistently in copy | Persian orthography | **KEEP** | Already correct |
| 7 | Reduced-motion handled in 12 places | Motion respect | **KEEP** | Already correct |
| 8 | Geometric tile-pattern ornamentation as a global motif | Kashi signature | **REJECT** | Would fight PlanChie's clay/paper identity and the protected logo; not adopted |
| 9 | Kashi's own palette / typefaces | — | **REJECT** | Conflicts with the brandbook palette + Bonyan/Vazirmatn (non-negotiable #16) |

## What was integrated

Only the four **ADOPT** items — all are correctness/accessibility fixes that make the
existing PlanChie system *work as intended*, not a restyle:

- `--color-focus` (light + night) — restores visible focus rings on 20+ components.
- `--space-10`, `--radius-full` — completes the scales so existing usages resolve.
- `--color-text-subtle` darkened to pass WCAG AA.

## What was deliberately not integrated

The Kashi **visual language** (tilework ornament, its palette, its typefaces) is not
adopted: it would replace PlanChie's identity, which the brand rules protect. The audit
takes Kashi's *discipline* (complete tokens, visible focus, AA contrast, Persian leading)
and leaves its *surface* alone.

## Verification

- No undefined CSS custom properties remain except `--i`, which is set inline per item
  as a stagger index (legitimate).
- Contrast: ink 16.15:1, muted 7.85:1, subtle 5.43:1 on cream — all ≥ AA.
- Web build green after the change.
