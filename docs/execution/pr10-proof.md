# PR10 — خاطره و آلبوم مستقل از مهر

> **نقش:** عضو · **هدف:** خاطره و آلبوم مستقل از مهر داشته باشم
> **وقتی:** نوشته و عکس خصوصی دارم
> **آنگاه:** یک خاطره را عمومی و سپس خصوصی می‌کنم
> **بررسی‌ها:** `ui`, `security`

## What was built

- **Memory media usecase** (`packages/core/src/magazine/memory-media.usecase.ts`):
  `uploadMemoryMedia` validates + EXIF-strips bytes with the existing dependency-free
  `validateAndCleanPhoto` (PNG/JPEG, < 1 MB, corrupt rejected with the same Persian
  messages), derives a 480px WebP thumbnail with `sharp` (falling back to the cleaned
  original if the image pipeline is unavailable), stores both as bytes, and appends the
  photo to the PRIVATE `media` list only — never to `publicMedia`, never changing status.
  `deleteMemoryMedia` removes a photo from both the private list and the consented public
  snapshot. `getMemoryMediaForViewer` is the single live gate: on EVERY request it re-reads
  the memory and serves bytes only while `status === "published"` AND the photo is in the
  consented `publicMedia` snapshot — or the caller is the owner. `listMyMemoryMedia` is the
  owner album read and never consults publication status (album independence from the seal).
  Owner-scoped: foreign memory → 404; max 12 photos per memory.
- **Dev store** (`packages/core/src/magazine/dev-store.ts`): `DevMemoryMediaBlob` +
  `memoryMediaBlobs` map with HMR backfill and reset.
- **API**:
  - `POST /api/magazine/memories/[id]/media` — multipart upload (401 unauthenticated,
    413 over 1 MB, `AppError` → `toJSON()/httpStatus`, 500 fallback).
  - `GET /api/magazine/memories/[id]/media/[mediaId]` — live-gated byte serving
    (`?variant=thumb` for the thumbnail), `Cache-Control: private, no-store`,
    `X-Content-Type-Options: nosniff`, 404 when closed (no existence leak).
  - `DELETE /api/magazine/memories/[id]/media/[mediaId]` — owner removes a photo.
- **UI**:
  - `memory-studio.tsx` — photo upload/remove per memory, private thumbnails, and on submit
    an explicit checkbox picker of which photos enter the public snapshot plus the explicit
    consent checkbox; revoke confirm states the public version disappears and the private
    copy stays.
  - Public memory detail renders `publicMedia` through the live-gated route; the public list
    shows the first photo as a thumbnail.
  - `/albums` now reads `listMyMemoryMedia` (status-agnostic) and shows thumbnails.
  - CSS added to `magazine.css` and `memory.css`.
- **Tests** (`packages/core/src/magazine/memory-media.test.ts`, 12 tests): private-first
  upload; owner-only read; non-image/oversized rejection; foreign upload/delete → 404;
  12-photo cap; only the selected memory publishes; a photo not in `publicMedia` stays
  private even when the memory is published; after revoke the page, list, original,
  thumbnail and old link are all closed while the private copy and photo survive; deleting
  a photo removes it from the public snapshot; album independence for private and revoked
  memories; canonical URL round-trip.

## Verification

- `npx tsc -b` — clean.
- `npx vitest run` — 115 files passed / 1 skipped; **1241 passed / 19 skipped** (+12).
- `npx eslint` on all changed files — 0 errors, 0 warnings.
- `node scripts/audit-ui-text.mjs` — **467** (baseline was 484; the new copy is clean and
  four pre-existing violations in the memory pages were fixed).
- `node docs/execution/gate.mjs` — `{ total: 45, claimedVerified: 0, pending: 45, issues: [] }`.
- `node scripts/audit-security.mjs` — passed.
- Production builds: `apps/web` and `apps/admin` both green (`NEXT_DIST_DIR=.next-build`).

## Notes

- The memory module is dev-store only (there is no `memory` table in `packages/db`); the
  media bytes follow the same dev-store pattern. A production DB path for memories + media
  is still to be added with the rest of the magazine persistence work.
- `sharp@0.35.6` was added to `packages/core` (it was already in the pnpm store via
  Next.js) for thumbnail generation.

## Independent review

Pending — `review: "pending"`, `reviewer: ""`. A security review of the live-gated media
route (revocation closure, owner scoping, no-store headers) and browser proof of the studio
upload/revoke flow are still required; automated tests do not replace them.
