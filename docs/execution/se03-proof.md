# SE03 — تصویر نامطمئن وارد حسابم نشود

| | |
|---|---|
| **نقش** | عضو |
| **هدف** | تصویر نامطمئن وارد حسابم نشود |
| **وقتی** | فایل خراب، نوع جعلی و تصویر بیش‌ازحد بزرگ داریم |
| **آنگاه** | در سرور رد شود، فایل عمومی باقی نماند و آواتار قبلی از دست نرود |
| **بررسی‌ها** | `security`, `api` |

## What was built

**The gap:** `validateAndCleanPhoto` in `packages/core/src/profile/image.ts` only checked
magic bytes and size. A corrupt file, a text file with a forged JPEG/PNG header, or a
decompression bomb passed the structural check and was stored.

**The fix — a real decode gate:**

- `verifyPhotoDecodes(cleaned)` — lazily imports `sharp` (already a declared dependency of
  `@planchie/core`), decodes the cleaned bytes with `failOn: "error"` and
  `limitInputPixels: PHOTO_MAX_PIXELS` (25,000,000). Returns `false` on any decode failure.
- `validateAndCleanPhotoStrict(input)` — runs the structural validator + EXIF strip, then
  `verifyPhotoDecodes`. A corrupt or forged file returns `{ ok: false, error: "corrupt" }`
  before anything is stored.
- `PHOTO_MAX_PIXELS` — decompression-bomb guard: a tiny file can declare huge dimensions.
- `uploadProfilePhoto` (`packages/core/src/profile/photo.usecase.ts`) and
  `uploadMemoryMedia` (`packages/core/src/magazine/memory-media.usecase.ts`) now call the
  strict gate. On rejection the use-case returns/throws before touching the store, so the
  previous photo/avatar is untouched and no file is written anywhere public.
- No public static path is involved: photos are stored as bytes and served only through the
  owner-scoped `/api/profile/photo` route (`private, no-store`).

**Tests — `packages/core/src/profile/photo-upload.test.ts` (11 tests):**

- Corrupt JPEG (magic bytes only) → `corrupt`.
- Corrupt PNG (magic bytes only) → `corrupt`.
- Forged type (text behind a JPEG header) → `corrupt`.
- Truncated real JPEG → `corrupt`.
- Oversized buffer → `too_large`.
- Decompression bomb (20,000×20,000 declared) → `corrupt`.
- Real JPEG with EXIF → accepted, EXIF stripped, cleaned bytes decode.
- Real PNG with tEXt → accepted, metadata stripped, cleaned bytes decode.
- Upload use-case: corrupt upload rejected and the previous photo bytes are unchanged.
- Upload use-case: forged + oversized uploads store nothing (`getProfilePhoto` → null).
- Upload use-case: only cleaned bytes (no EXIF) are stored.

**E2E — `scripts/e2e-profile-photo.mjs`:** updated to use real images (sharp-generated) and
adds SE03 checks: corrupt JPEG → 400, forged type → 400, decompression bomb → 400, and the
previous photo survives all three.

## Verification

- `npx vitest run packages/core/src/profile/photo-upload.test.ts packages/core/src/profile/image.test.ts packages/core/src/magazine/memory-media.test.ts` → **34 tests passed**.
- `npx tsc -b` → clean.
- `npx eslint` on the changed files → 0 errors, 0 warnings.
- Full suite → see the run recorded in the session log.

## Notes

- The structural validator stays synchronous and dependency-free; the decode gate is async
  and lazy so the pure validator remains usable without the native binary.
- `sharp` was already a dependency of `@planchie/core` (used by memory thumbnails), so no new
  dependency was added.
- The old `se03-probe.test.ts` (untracked recon probe) was removed and replaced by the real
  test file.

## Independent review — Pending
