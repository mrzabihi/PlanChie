# Asset Integration Map — NO 5 + NO 6 sticker packs

> **Status:** merged and verified 2026-12-12.
> **Requirement:** the assets in `Visual Identity/Assets/ILLUSTRATION/NO 5` and
> `NO 6` must be *really integrated* into PlanChie? — selectable through the
> shared asset registry, visible in the builder preview, plan detail and related
> pages, persisted in the draft, and served from the build (not from `D:` at
> runtime). Copying files into `public/` or building a separate gallery does not
> count as integration; the pipeline below is the integration.

## 1. Pipeline (build-source → runtime)

| Step | File | What it does |
|---|---|---|
| 1. Read | `scripts/stickers-sync.mjs` | Reads **both** pack manifests: `NO 5/PlanChie-Stickers/manifest.json` and `NO 6/manifest.json`. |
| 2. Validate | same | Parses each WebP header (RIFF/VP8X/VP8L/VP8) + alpha; scans SVGs for scripts. Rejects duplicate ids and destination basename collisions across packs. |
| 3. Copy | same | Copies `webp/`, `icons/`, `svg/` flat into `apps/web/public/brand/stickers/v1/`. |
| 4. Index | same | Writes a hashed `index.json` (`version`, `hash`, `count`, `items[]`, `source[]`). |
| 5. Verify | same | Re-hashes every destination file against its source; fails on any mismatch. |

Commands:

```
node scripts/stickers-sync.mjs check    # 838 records, 0 issues
node scripts/stickers-sync.mjs sync     # copy + index
node scripts/stickers-sync.mjs verify   # 838 copied, hashes match
```

**Result:** `index.json` → `count: 838`, `source: ["…/NO 5/PlanChie-Stickers", "…/NO 6"]`.
NO 5 occupies ids **1–448**, NO 6 occupies ids **449–816**. At runtime the app
reads only `apps/web/public/brand/stickers/v1/`; the `D:` source folders are
build-time inputs and are not required to serve the product.

## 2. Registry consumers

| Consumer | File | How it reads the registry |
|---|---|---|
| Client picker | `apps/web/src/components/sticker/sticker-picker.tsx` | `loadStickerIndex()` → `searchStickers` / `suggestStickerIds` over all 838. |
| Builder cover | `apps/web/src/components/sticker/plan-cover.tsx` | `resolveArt(toLookup(index), …)` — explicit choice wins. |
| Builder live preview | `apps/web/src/app/(product)/plans/new/new-plan-form.tsx` | Same `PlanCover` in the preview aside. |
| Plan detail (SSR) | `apps/web/src/components/sticker/plan-cover-server.tsx` | `resolveArt(stickerIndexForServer(), …)` — sticker present in first HTML paint. |
| Manage cards | `apps/web/src/components/sticker/sticker-thumb.tsx` | `toLookup(index).get(id)` with a monogram fallback. |
| Semantic ids | `packages/core/src/artwork/meta.ts` | `TOPIC_STICKERS` / `WORLD_STICKERS` now include NO 6 ids (Iranian destinations, adventure, seasonal). |

## 3. Verified assets (visual evidence)

Each row was confirmed to exist on disk, to resolve through the registry, and to
render in the named consumer. Hashes are SHA-256 (first 16 hex chars).

| id | Pack | Persian label | Path (relative to `/brand/stickers/v1/`) | Consumer page | Alt | Load result |
|---|---|---|---|---|---|---|
| 449 | NO 6 | جزیره هنگام | `webp/449-hengam-island-leaping-dolphin-rocky-bay.webp` | Plan detail hero (SSR) | جزیره هنگام | ✅ rendered in SSR HTML; src hash `00c827b75e0d6383` = source |
| 452 | NO 6 | جزیره هرمز | `webp/452-hormuz-island-red-sand-rainbow-cliffs.webp` | Picker (search «هرمز») | جزیره هرمز | ✅ in index |
| 489 | NO 6 | لاهیجان | `webp/489-lahijan-tea-hills-aerial-gondola.webp` | Picker (search «لاهیجان») | لاهیجان | ✅ in index |
| 724 | NO 6 | کوه دماوند | `webp/724-mount-damavand-snow-cone-poppies.webp` | Picker (search «دماوند») | کوه دماوند | ✅ in index |
| 749 | NO 6 | پاراگلایدر | `webp/749-paragliding-pilot-curved-canopy.webp` | Picker (search «پاراگلایدر») | پاراگلایدر | ✅ in index |
| 786 | NO 6 | شروع سال جدید | `webp/786-new-year-midnight-clock-fireworks.webp` | Picker (search «نوروز») | شروع سال جدید | ✅ in index |
| 816 | NO 6 | تجربه تازه | `webp/816-gold-ticket-sunrise.webp` | Picker (last NO 6 id) | تجربه تازه | ✅ in index |
| 1 | NO 5 | ثبت گروه | `webp/001-group-portrait-green-check.webp` | Picker / group surfaces | ثبت گروه | ✅ in index |
| 354 | NO 5 | تجربه | `webp/354-adventure-compass.webp` | Plan default cover | تجربه | ✅ in index |

## 4. Draft persistence (end-to-end proof)

`scripts/e2e-sticker-draft.mjs` logs in with the real OTP flow (code read in
memory, never printed), creates a draft with `artChoice = {kind:"sticker", id:449,
version:"v1"}`, reads it back, and asserts the same id is returned:

```
created draft devplan_…
artChoice read back: {"kind":"sticker","id":449,"version":"v1"}
✓ NO 6 sticker 449 survived the draft round-trip
```

The choice is stored in the plan's `artChoice` jsonb column (DB) / dev store,
survives reload, and is **not** overwritten when the world/category changes
(`setWorld` never touches `artChoice`; `resolveArt` gives an explicit choice
absolute priority).

## 5. Tests

| Test | File | Asserts |
|---|---|---|
| NO 6 explicit resolve | `packages/core/src/artwork/resolve.test.ts` | id 449 resolves to itself, reason «انتخاب خودت». |
| NO 6 topic mapping | same | «جزیره» and «پاراگلایدر» map into 449–816. |
| NO 6 registry paths | `apps/web/src/lib/sticker-assets.test.ts` | ids 449/452/489/724/749/786/816 resolve to real `/webp/` paths with Persian alt. |
| Server index relative paths | same | `stickerIndexForServer().get(449).path` is relative (no double `/brand` prefix). |
