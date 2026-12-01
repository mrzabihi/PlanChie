# Visual Redesign — Plan (Phase 2+)

> Execution plan for the landing + app transformation. Status tracked here.

## Phase 2 — Design system (tokens)
- [ ] `@font-face` for Bonyan (7 weights) in `globals.css`; set `--font-heading`/`--font-body`.
- [ ] Refined palette tokens (cream/sand/gold/earth/ink) + day/night surfaces.
- [ ] Liquid-glass token set: `--glass-1/2/3` (bg, border, highlight, blur, shadow).
- [ ] Type scale tuned for Persian (line-height, no artificial letter-spacing on body).
- [ ] Radius, spacing, elevation, motion (durations/easings), state tokens.
- [ ] `DESIGN_SYSTEM.md` documenting usage.

## Phase 3 — Landing (cinematic narrative)
- [ ] Hero scene: breathing space, strong Persian type, Chiyo, start-dot/path motif, dual CTA.
- [ ] Discover scene: real sample plan cards enter the narrative (delivery/visibility/price/world).
- [ ] Invite scene: a plan becomes an invitation card → login gate for private/join.
- [ ] Build scene: 3-step mini storyboard (title/category → time → mode/visibility/price → invite).
- [ ] Groups scene: public/private/team examples.
- [ ] Host scene: individual + team/agency, trust/capacity, labeled ad slot.
- [ ] Closing scene: return to start, warm CTA.
- [ ] Footer: brand-closing copy, real links only.
- [ ] Scroll motion: reveal + parallax + sticky scenes, reduced-motion safe, no hijack.

## Phase 4 — App (liquid glass)
- [ ] App shell: floating glass header, refined nav, mobile bottom nav with safe-area.
- [ ] Shared components: button, card, badge, input, chip, toast, modal, skeleton, tabs.
- [ ] Discover, plan detail, wizard, groups, profile restyled; functionality preserved.

## Phase 5 — QA
- [ ] Browser check 390 / 768 / 1440, RTL, contrast, motion, console.
- [ ] typecheck / lint / build.
- [ ] `visual-redesign-report.md`.

## Guardrails
- Preserve routes, auth, forms, dev stores, sample labeling, privacy, a11y, reduced-motion.
- Never redraw logo/Chiyo. No fabricated data. No scroll hijack. Transform/opacity motion.
