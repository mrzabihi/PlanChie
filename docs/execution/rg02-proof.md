# RG02 — هویت پلن‌چیه؟ در جریان کامل یکسان بماند

| | |
|---|---|
| **نقش** | عضو |
| **هدف** | هویت پلن‌چیه؟ در جریان کامل یکسان بماند |
| **وقتی** | پس از ورود مجدد کشف و گذرنامه و خاطره را می‌بینم |
| **آنگاه** | دارایی مجاز درست و پایدار باشد؛ خرابی فایل فرم را مسدود نکند و بسته کامل ۴۴۸تایی بارگیری نشود |
| **بررسی‌ها** | `ui`, `api` |

## Gap found

- The host's persisted sticker choice (`artChoice`) was stored on the plan but
  never reached the discovery read-model, the passport experience index, or a
  memory linked to a plan — so after a re-login the card fell back to world art
  and the chosen identity was lost.
- The sticker registry (`apps/web/src/lib/sticker-assets.ts`) imports the
  267 KB `index.json` (1090 stickers). Resolving art inside a client component
  would ship the whole bundle to the browser.
- The friends/groups list showed only a monogram for an owned group, ignoring
  the emblem the owner picked.

## What was built

- **`packages/core/src/discovery/types.ts`** — `DiscoveryPlan` carries
  `artChoice: { kind: string; id?: number | null } | null` and `artSrc?`.
- **`packages/core/src/discovery/source.ts`** — `devToDiscovery` propagates the
  persisted choice (sticker id only, never the whole object).
- **`packages/core/src/passport/experiences.usecase.ts`** — every
  `PassportExperienceItem` carries the plan's `artChoice`.
- **`packages/core/src/magazine/memory.usecase.ts`** — `MemoryView` carries
  `artChoice` resolved from the linked plan via `memoryArtChoice()`; a missing
  plan or a plan without an explicit sticker yields `null`.
- **`apps/web/src/lib/plan-art.ts`** (new) — the single server-side bridge:
  `artChoiceSrc(unknown)` narrows the jsonb value and resolves a sticker id
  through `stickerPath`; unknown ids and non-sticker choices return `null`
  (never a fabricated path). `withPlanArt` / `withPlanArtList` attach `artSrc`.
- **Server resolution** — `discover/page.tsx`, `home-data.ts`,
  `home-nearby.tsx`, `map/page.tsx`, `api/discovery/route.ts`,
  `passport/page.tsx`, `api/magazine/memories/mine/route.ts` and
  `friends/page.tsx` resolve `artSrc` on the server before rendering.
- **Sticker-first cards** — `rail-card.tsx` and `home-card.tsx` `artFor()`
  return `plan.artSrc` before world art, falling back to world art when unset.
- **Per-item art** — `experience-index.tsx` (passport index), the passport
  shareable-stamps list, `memory-studio.tsx` and `relations-client.tsx`
  (owned-group emblem via the new `groupArt` prop) render a 44 px
  `sticker-thumb` when art exists, and keep their existing fallback otherwise.
- **No client bundle** — no `"use client"` module imports `sticker-assets` or
  `stickerPath`; client components receive `artSrc` as a plain string prop.

## Verification

- `npx vitest run packages/core/src/discovery/rg02-art.test.ts apps/web/src/lib/plan-art.test.ts apps/web/src/lib/plan-art-ui.test.ts`
  → **3 files, 22 tests passed**.
  - `rg02-art.test.ts` (5): discovery carries the sticker id; no choice → null;
    passport index carries it; a memory linked to a plan carries it; a memory
    with no plan → null.
  - `plan-art.test.ts` (7): sticker resolves to the same URL as `stickerPath`;
    unknown id → null; non-sticker / malformed jsonb → null; `withPlanArt`
    does not mutate; list mapping.
  - `plan-art-ui.test.ts` (10): `artFor` prefers `artSrc` in both cards; the
    server pages resolve art; passport/memory/friends render per-item art; no
    client module imports the sticker registry.
- `npx tsc -b` → clean.
- `npx vitest run` (full suite) → 145 files / 1485 tests passed, 2 files / 38
  tests skipped (before the three new files were added).

## Re-review fix (2026-12-22, second pass)

Independent review PASS with one gap closed: the home «زنده‌ها» rail passed
`collectDiscoveryPlans({ when: "now" })` straight into `HomeLiveNow` without
`withPlanArtList`, so it rendered world art even when the plan had a chosen
sticker. `apps/web/src/app/(product)/home/page.tsx` now wraps the live items in
`withPlanArtList(...)`, making the live rail sticker-first like every other
discovery surface.
