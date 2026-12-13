# Responsive & RTL Guidelines — PlanChie

PlanChie is Persian-first, RTL, mobile-first. These rules are structural, not cosmetic.

## Breakpoints

| Name | Width | Notes |
|---|---|---|
| small mobile | ≤ 380px | single column, tightest spacing |
| mobile | ≤ 640px | default target; bottom nav |
| large mobile | 641–768px | still single column |
| tablet | 769–1024px | two columns where useful |
| laptop | 1025–1280px | sidebar appears |
| desktop | 1281–1536px | full layout |
| wide | > 1536px | max content width caps |

## RTL rules

1. **Logical properties only.** Use `margin-inline-start/end`, `padding-inline`, `inset-inline`,
   `border-inline`. Never `left`/`right` for layout.
2. **Directional icons flip.** Arrows, chevrons, and progress indicators mirror under
   `[dir="rtl"]`. Non-directional icons (search, heart) do not.
3. **Mixed content.** URLs, emails, phone numbers, and code keep LTR direction via `dir="ltr"`
   on the specific element — never flip the whole container.
4. **Numbers & dates.** Persian digits and Jalali dates via the existing
   `persian-number` / `jalali-date` helpers. Iran timezone (`Asia/Tehran`) for all times.
5. **Grid order.** In RTL the first grid track is the rightmost. Sidebars that must stay on a
   physical side use explicit `grid-column` / `grid-row`, not source order alone.
6. **Scrollbars.** RTL scrollbars paint on the left; a `direction: ltr` scroll container with
   `direction: rtl` children is the established fix for horizontal rails.

## Mobile rules

1. **No horizontal overflow.** Every page is checked at 320–390px. Wide content (tables, rails)
   scrolls inside its own container, never the page.
2. **Touch targets ≥ 44×44px.** Primary actions are reachable with the thumb, never hidden behind
   the keyboard.
3. **Sheets over modals** for pickers on mobile (date, place, filters).
4. **Correct keyboard types:** `inputMode="numeric"` for numbers, `type="tel"` for phones,
   `type="url"` for links, `type="email"` for email.
5. **Safe areas.** Bottom nav and sticky actions respect `env(safe-area-inset-*)`.
6. **Sticky actions** never overlap the last form field; add scroll padding.

## Accessibility (WCAG 2.2 AA)

- Visible focus indicators on every interactive element.
- Contrast ≥ 4.5:1 for body text, ≥ 3:1 for large text and UI.
- Semantic HTML; ARIA only where semantics fall short.
- Keyboard: every flow completes without a pointer.
- `prefers-reduced-motion` honoured everywhere.

## Verification

- TypeScript, ESLint, unit tests, production build.
- Manual/automated checks at 320 / 390 / 768 / 1024 / 1440 widths.
- RTL spot-checks on every changed surface.
- `node scripts/audit-ui-text.mjs` (Persian punctuation) and `audit-security.mjs`.
