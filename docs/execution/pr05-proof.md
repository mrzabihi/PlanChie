# PR05 — «آواتار دلخواهم را ببینم»: proof

Story: «آواتار دلخواهم را ببینم» — given a default avatar is active, when I pick
from the gallery or upload a file and confirm the crop, then after a reload and
a second sign-in the menu, profile and passport show the same version; cancel
or an invalid file keeps the previous one.

## What was built

- **Square cropper before upload** —
  `apps/web/src/app/(product)/profile/avatar-crop.ts` (pure geometry:
  `computeCropRect`, zoom 1×–3×, pan clamped to the image, 512×512 output) and
  `apps/web/src/app/(product)/profile/avatar-cropper.tsx` (pointer drag, zoom
  slider, canvas draw, «تأیید برش» / «لغو»).
- **Picker wiring** — `apps/web/src/app/(product)/profile/avatar-picker.tsx`
  - File type is validated (PNG/JPG) before the cropper opens; an invalid file
    shows a Persian error and leaves the current avatar untouched.
  - «لغو» closes the cropper without uploading; the previous avatar stays.
  - Confirming uploads the cropped 512×512 JPEG to `/api/profile/photo` and
    makes it the active avatar.
- **One avatar resolver everywhere** — `apps/web/src/lib/profile/avatar-display.ts`
  - `resolveAvatar(avatarUrl, name)` → `image` (same-origin path only),
    `initials` (colour + first letter), or `letter`. External URLs are never
    rendered (no image beacons).
  - Used by `profile-avatar.tsx`, `identity-summary.tsx`, `user-menu.tsx`, and
    the passport (`public/planchie-v2/passport.js` now handles `initials:` and
    same-origin paths only).
- **Header + sidebar show the stored avatar** —
  `apps/web/src/lib/profile/header-avatar.ts` reads the same profile the
  profile card and passport read; `app-header.tsx` and `app-sidebar.tsx` pass
  `avatarUrl` + name into `UserMenu`, so after a reload or a second sign-in
  every surface agrees.
- **Styles** — `apps/web/src/app/(product)/app.css` (cropper stage, frame,
  zoom, actions).
- **Tests** — `avatar-crop.test.ts` (7 cases: landscape/portrait centring,
  zoom bounds, pan edges, non-finite input, fixed output) and
  `avatar-display.test.ts` (5 cases: default path, photo route, initials token,
  letter fallback, external URL rejected).

## Verification

- `npx tsc -b` — clean.
- `npx vitest run` — 110 files passed / 1 skipped; **1181 passed / 19 skipped**
  (+12 new PR05 tests).
- `npx eslint` on the changed files — 0 errors.
- `node scripts/audit-ui-text.mjs` — 484 violations, unchanged from baseline.
- `node docs/execution/gate.mjs` — `{ total: 45, claimedVerified: 0, pending: 45, issues: [] }`.
- Production builds (`NEXT_DIST_DIR=.next-build npx next build`) — web + admin
  green.

## Independent review

Pending — `review: "pending"`, `reviewer: ""`. Automated tests do not replace
the independent review required for profile/upload surfaces; browser proof at
mobile + desktop (gallery pick, upload + crop, cancel, reload, second sign-in)
is still to be captured.
