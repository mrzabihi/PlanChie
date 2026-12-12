# Discover page redesign — plan (2026-12-07)

Rebuild `apps/web/src/app/(product)/discover` per the owner's discover-redesign brief.

## Guardrails (settled brand rules win over the brief's *suggested* values)

- **Palette** — real brandbook only (Cream/Sand/Gold/Earth/Ink + Night). The brief's
  `#F7F2E8`, `#B88A2E`, … are labelled "پیشنهادی" (proposed) and yield to non-negotiable #16.
- **Typography** — Bonyan only (confirmed in `app/layout.tsx`). The brief's "Vazirmatn" yields
  to the settled Bonyan decision recorded in DESIGN.md.
- **Glass is rare** (DESIGN.md) — the search card is a **solid** surface (`--color-bg-elevated`),
  not glass. Glass is only for the sticky header, floating chips over a clay scene, and auth card.
- **No horizontal page scroll** — horizontal scroll only inside card rails (brief §1.9).
- **WCAG 2.2 AA floor**, 360px-first, RTL-first.

## Execution order (brief §15)

1. **Foundation** (this phase): copy dictionary + Persian writing-rule test + `normalizePersianText`
   + `BrandName`/`PersianNumber`/`JalaliDate` + data-driven `getBreadcrumbs` + unit tests.
2. **Splash upgrade** — cookie `pc_splash_v1` + sessionStorage `pc_splash_tab_v1`, 600–1600 ms,
   dismissible, `prefers-reduced-motion`/`saveData` shortcuts, inline no-flash script.
3. **Search card** — normalization, domains (همه/تجربه‌ها/پلن‌ها/گروه‌ها/افراد/مجله), suggestions,
   URL sync, combobox a11y.
4. **Minimal filter bar + lazy bottom sheets** (`next/dynamic`) + URL sync.
5. **Category rows** (≤10 cards + «مشاهده بیشتر» card at the left end + new-tab link), scroll-snap,
   lazy images.
6. **Recommender** (explainable reason, diversity, deterministic fallback) + surprise.
7. **States / a11y / perf / SEO / analytics.**
8. **QA** — `/design-review` at 3 widths, manual splash matrix, network lazy-sheet proof, writing test.

## Key decisions

- **Breadcrumb path map is reconciled to the *actual* routing** (`?world=` query param,
  `/plans/[id]`, `/home`, `/groups`, `/profile`) — the brief's `/discover/[world]` path scheme is
  not yet a route and would produce dead links.
- Search normalization lives in `apps/web/src/lib/persian-text.ts` (a web-UI concern).
- The copy dictionary (`apps/web/src/lib/discover-copy.ts`) is the single source of truth; the
  writing rules are enforced by `discover-copy.test.ts`, so any bad Persian copy fails CI.

## Acceptance record (2026-12-07)

All eight steps implemented and verified end-to-end in the owner's own Chrome against
`localhost:3000`, plus the automated gate.

**Automated gate (green):**
- `pnpm test` → 356 passed, 17 skipped (373 total).
- `pnpm lint` → clean.
- `pnpm typecheck` → clean.

**Browser QA (chrome-devtools MCP):**
- Breadcrumbs «خانه / کشف» render above the H1.
- Search combobox (`role=combobox` + `aria-haspopup=listbox`) shows normalized fuzzy
  suggestions — «شعر» matches «شبِ شعرِ کوچه‌های پاییزی»; «سینما» (no match) shows none.
- Scope chips render (همه/تجربه‌ها active; پلن‌ها/گروه‌ها/افراد/مجله marked «به‌زودی»).
- Filter icon bar (4 buttons) opens the lazy bottom sheet on demand — confirmed the sheet chunk
  (`…/filter-sheet_tsx.js`) is fetched only after the first click; selection syncs the URL.
- Category rails render all six non-empty worlds in fixed order, each with a «مشاهده همه» link
  and cards opening the plan in a new tab; no page-level horizontal scroll.
- Filtered view shows the cards/map toggle, Persian-digit result count, and clear button.
- `?view=map` shows the «نقشهٔ زنده به‌زودی» fallback (map button `aria-pressed=true`) and
  explicitly states it shows no fabricated points.
- Surprise «غافلگیرم کن» → live plan wins with reason «چون همین حالا در جریان است و هنوز جا دارد»
  (badge «این را برایت انتخاب کردم.»), matching `surprise.ts`.
- Sample note renders as «این داده‌ها نمونهٔ توسعه‌اند، نه تجربه‌های واقعی.» (no dash).

**Splash (fresh-load semantics):**
- `window.__pcSplash = { show: true, reduce: false }`, cookie `pc_splash_v1=1` (180-day),
  sessionStorage `pc_splash_tab_v1=1` all set by the inline no-flash script; overlay shows the
  mascot + brand «PlanChie?» + tagline «هر تجربه، یک پلن تازه.» and auto-dismisses.
