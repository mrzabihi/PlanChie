# Plan media — cover, gallery, thumbnail

**Status:** implemented 2026-12-29 on `feat/discovery-p0`.
**Surface:** `/plans/new` (step 1 «چه تجربه‌ای»), plan detail `/plans/[id]`, discovery cards.

## What it is

The plan wizard now accepts **real uploaded photos** in addition to the sticker
cover. A host can:

- upload one or more JPEG/PNG photos (each < 1 MB) from the device — file picker
  on desktop, gallery/camera on mobile, plus drag & drop on desktop;
- see a live thumbnail grid with a **cover** badge and a **thumbnail** badge;
- pick which photo is the cover, pick an explicit thumbnail, or delete a photo;
- watch real upload progress (XHR `upload.onprogress`).

The first upload becomes the cover automatically. Deleting the cover promotes
the next remaining photo; deleting the last photo falls back to the auto
(sticker) cover.

## Contract

| Layer | File | Notes |
|---|---|---|
| Core usecase | `packages/core/src/plan/plan-media.usecase.ts` | validate + EXIF-strip (`validateAndCleanPhotoStrict`), sharp thumbnail (480px webp q72, fallback to cleaned original), dev-store blob Map, owner-only upload/delete, cover promotion |
| Artwork | `packages/core/src/artwork/resolve.ts` | `ArtContext.mediaUrl` wins over the legacy `/media/<key>` path |
| Web API | `apps/web/src/app/api/plans/[id]/media/route.ts` | `GET` gallery, `POST` multipart `file`, `PATCH` `{coverId?, thumbId?}` |
| Web API | `apps/web/src/app/api/plans/[id]/media/[mediaId]/route.ts` | `GET` bytes (live-gated, `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`), `DELETE` owner-only |
| UI | `apps/web/src/components/plan/plan-media-uploader.tsx` | uploader grid, cover/thumbnail/delete actions, HEIC + format + size errors, progress |
| Art resolution | `apps/web/src/lib/plan-art.ts` | `artChoiceSrc(choice, planId)` resolves `upload` → `/api/plans/<id>/media/<key>` |
| Cover components | `plan-cover.tsx`, `plan-cover-server.tsx` | accept `planId` so uploaded covers render on the wizard, detail page, and cards |

### Access rules

- Upload/delete/PATCH: **host only**; a foreign plan id returns **404** (IDOR).
- `GET` bytes: the host always sees their own draft media; anyone else sees it
  only while the plan is `published` **and** `public`. A draft/private plan's
  media is never served to a non-host.
- No static path, no public cache. The media URL is the live-gated route.

### Limits

- `PHOTO_MAX_BYTES` = 1 MB per file (shared with profile photos).
- `PLAN_MEDIA_MAX` = 12 photos per plan.
- Accepted formats: JPEG, PNG. HEIC/HEIF is rejected with an actionable Persian
  message telling the host to convert to JPEG/PNG.
- Rate limit: 20 uploads / 60 s per user (`plan:media:<userId>`).

## Tests

- `packages/core/src/plan/plan-media.test.ts` — 9 tests: upload + 480px
  thumbnail + auto cover, second upload does not steal cover, non-image
  rejection, foreign host 404, cap enforcement, cover promotion on delete,
  last-photo fallback to auto, foreign delete 404, explicit thumbnail set/clear.
- `apps/web/src/app/api/plans/[id]/media/route.test.ts` — 7 tests: auth 401,
  upload 200 + live-gated URL, oversize 413, non-image 422, foreign host 404,
  no-store/nosniff headers + stranger 404 on draft, PATCH cover + DELETE.
- `apps/web/src/lib/plan-art.test.ts` — upload → media URL resolution.

## Evidence

- `docs/discovery/screenshots/plan-media-uploader-desktop.png` — two uploaded
  photos, cover badge, thumbnail/delete actions.
- `docs/discovery/screenshots/plan-media-uploader-heic-error.png` — HEIC
  rejection message.

## Known limitations

- **Dev-store only.** The blob store is an in-memory `globalThis` Map behind
  `isDevNoDbMode()`. A production DB path (a `plan_media` bytea table + a
  migration) is not yet written; the usecase throws `Errors.internal()` outside
  dev mode. This is the next step for production.
- **No video gallery yet.** The directive asks for mixed photo/video; this
  slice ships photos only. Video needs a separate transcode/poster pipeline.
- **No crop UI.** The directive asks for non-destructive crop + focal point;
  this slice ships cover/thumbnail selection without a crop rectangle.
- **No undo on delete.** Delete is immediate (the directive asks for undo).
- **Thumbnail is not persisted to the plan row.** `setPlanThumbnail` stores the
  explicit thumbnail id in the dev-store Map; it is not yet a `plan` column.
- **Discovery cards** resolve uploaded covers through `withPlanArt` only when
  the plan is published/public (the media route gates on that).
