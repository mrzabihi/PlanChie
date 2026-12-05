# PlanChie — Illustration Asset Map

> Status: **complete inventory, measured in-browser** · Date: 2026-12-01
> Source collection: `Visual Identity/Assets/ILLUSTRATION/no 2/` (originals untouched).
> Web copies: `apps/web/public/brand/{story,worlds,scenes}/`.
> Every dimension and transparency value below was measured by decoding the actual
> PNGs in the browser (canvas `getImageData`), **not** read from filenames.

## 0. The decisive fact

**All 17 web illustrations are transparent PNGs** (corner alpha = 0; `world-nature.png`
has one invisible stray pixel at alpha 1 on its left edge — visually transparent). This
means they are **editorial plates, not photographs**: they must float un-framed on the
cream paper with a soft glow and a silhouette drop-shadow. They must **never** be placed
inside a rounded card, cropped with `object-fit: cover`, or given a background fill.

This single fact drives every usage decision below and is the rule the landing page now
follows (`.lp-scene-figure` and `.lp-hero__float` both float the art).

## 1. Story plates — `public/brand/story/`

| File | W×H | Ratio | Transparent | Visual content | Used in |
|---|---|---|---|---|---|
| `hero-idea-to-real-plan.png` | 1774×887 | 2.00 | ✓ | Mascot + three-step journey: discover → plan → meet, threaded by the gold path | **Hero** (`HeroArt`) |
| `idea-takes-shape.png` | 2172×724 | 3.00 | ✓ | Wide banner: idea → route/calendar → in-person gathering | **#story** beat |
| `build-a-plan.png` | 1672×941 | 1.78 | ✓ | Mascot shaping an idea into a plan (calendar + map) | **#plan** beat |
| `get-together.png` | 1663×945 | 1.76 | ✓ | Friends around a table with the mascot — a shared plan realised | **#invite** beat |
| `global-remote-planning.png` | 1752×897 | 1.95 | ✓ | People in different places planning together (globe + frames) | **#groups** beat |
| `discover-experiences.png` | 1752×897 | 1.95 | ✓ | Discovering new experiences | available (discovery) |
| `online-film-watch-party.png` | 1672×941 | 1.78 | ✓ | Host + film screening + guest critic + mascot | available (online plans) |

## 2. World plates — `public/brand/worlds/`

One bespoke clay illustration per world, mapped 1:1 to the seven Persian world IDs in
`apps/web/src/lib/worlds.ts`. All 1536×1024 (ratio 1.5), transparent.

| File | World (fa) | World id | Used in |
|---|---|---|---|
| `world-calm.png` | آرامش | آرامش | **#worlds** card |
| `world-adventure.png` | ماجراجویی | ماجراجویی | **#worlds** card |
| `world-social.png` | اجتماعی | اجتماعی | **#worlds** card |
| `world-creativity.png` | خلاقیت | خلاقیت | **#worlds** card |
| `world-culture.png` | فرهنگ | فرهنگ | **#worlds** card |
| `world-nature.png` | طبیعت | طبیعت | **#worlds** card |
| `world-night.png` | شبانه | شبانه | **#worlds** card |

World cards use `object-fit: contain` inside a soft art panel (the art is the card's
identity, not a cropped photo), with a `scale(1.04)` hover on the art only.

## 3. Legacy scenes — `public/brand/scenes/`

Older 1536×1024 transparent plates. **No longer referenced by the landing page** after
the swap to the purpose-built story plates above; kept for the app surfaces.

| File | Visual content | Status |
|---|---|---|
| `clay-ticket-orbit.png` | Ticket, calendar, location pin orbiting | unused on landing (was #plan) |
| `friends-outing.png` | Friends planning an outing | unused on landing (was #invite) |
| `local-meetup.png` | Local meetup planning | unused on landing (was #groups) |

## 4. Section-by-section art direction (as implemented)

| Section | Plate | Composition | Motion |
|---|---|---|---|
| Hero | `hero-idea-to-real-plan` | Right column, floats over a radial glow; copy left | Pointer parallax (≤12px, desktop only) + 9s float; reduced-motion → static |
| #story | `idea-takes-shape` | Wide 3:1 banner, full column width | Reveal fade+rise once |
| #plan | `build-a-plan` | Left plate, copy right | Reveal + hover lift 4px |
| #worlds | 7 × `world-*` | Horizontal rail of art cards | Art `scale(1.04)` on hover |
| #invite | `get-together` | Right plate, copy left | Reveal + hover lift |
| #groups | `global-remote-planning` | Left plate, copy right | Reveal + hover lift |

## 5. Motion rules (from the collection README + Emil skills)

- The PNGs are **flattened** — per-object parallax requires splitting layers first. We
  therefore apply motion to the **whole plate** (translate/rotate) and to a soft glow,
  never fake per-object depth.
- Pointer-driven parallax is **desktop + fine-pointer only**; disabled on touch.
- `prefers-reduced-motion` → every plate is static and complete; no float, no parallax,
  no draw-on.
- All Persian copy stays HTML (never baked into the image) so RTL, wrapping, and type
  remain crisp.

## 6. Rules for future use

1. **Never** put a transparent plate inside a card, frame, or `object-fit: cover` crop.
2. Give every plate a radial glow behind it and a silhouette `drop-shadow` — not a box shadow.
3. Keep the mascot restrained: hero, story beats, and world identity only — never on every
   card, never in checkout (brand non-negotiable #15).
4. Do not overwrite or delete the originals in `Visual Identity/`.
5. New plates must be measured (dimensions + corner alpha) before use — do not trust filenames.
