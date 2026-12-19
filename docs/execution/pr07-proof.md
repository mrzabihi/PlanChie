# PR07 — «دقیقاً بدانم دیگران چه می‌بینند»: proof

Story: «دقیقاً بدانم دیگران چه می‌بینند» — given I have a location, birth date,
friends and a private memory, when I press «نمایش برای دیگران», then the same
authorized-visitor response is used, and confidential data never appears even
in HTML or a public API.

## What was built

- **One server-side builder that reuses the visitor gate** —
  `packages/core/src/profile/public-view.ts`
  - `buildPublicProfileView(userId)` composes `getAccountIdentity`,
    `getUserProfile`, `getVisibilityForUser`, `listMyPlans` and
    `listMyMemories`, then runs the SAME gate every visitor-facing read path
    uses: `applyIdentityVisibility(identity, visibility, "other")` for
    name/handle/avatar and `isFieldVisible(level, "other")` for bio, city,
    birthDate and activities.
  - A field the owner marked `private` is `null` in the returned object — it
    never reaches the preview's HTML or API payload.
  - Sensitive identity data (national id, father name, email, phone) is never
    read into the preview at all.
  - Activities include only `visibility === "public"` AND
    `status === "published"` plans.
  - Memories include only the consented public snapshot (`publicTitle` /
    `publicBody`) of a `published` memory; the private copy is never included.
  - Friends is reported honestly as `{ available: false, note }` because no
    friends/connections model exists yet — no fabricated list.
  - Exported from the profile barrel (`packages/core/src/profile/index.ts`).
- **Owner-scoped, no-store API** —
  `apps/web/src/app/api/profile/preview/route.ts`
  - `GET` requires a session (401 «برای دیدن نمای عمومی باید وارد شوی»), returns
    `{ preview }` with `Cache-Control: private, no-store`, and uses the standard
    `AppError` / 500 envelope.
- **UI — «نمایش برای دیگران» inside the privacy section** —
  - `apps/web/src/app/(product)/settings/visibility-preview.tsx`: fetches
    `/api/profile/preview` with `cache: "no-store"` and renders exactly that
    payload; a `null` field is shown as «خصوصی؛ برای دیگران نمایش داده نمی‌شود».
    The browser never re-derives visibility.
  - `apps/web/src/app/(product)/settings/settings-client.tsx`: renders
    `<VisibilityPreview />` under the «نمایش برای دیگران» subtitle in the
    «حریم خصوصی» section, right below the per-field toggles.
- **Tests** — `packages/core/src/profile/public-view.test.ts` (8 tests):
  privacy-first defaults are null; a field made public appears; hiding
  name/handle redacts them; activities exclude private/draft plans; private
  memories never appear and only the consented public snapshot does; sensitive
  identity data is absent from the serialized view; friends is honestly
  unavailable; an empty user id is forbidden.

## Verification

- `npx tsc -b` — clean.
- `npx vitest run` — 112 files passed / 1 skipped; **1202 passed / 19 skipped**
  (+8 new PR07 tests).
- `npx eslint` on the changed files — 0 errors, 0 warnings.
- `node scripts/audit-ui-text.mjs` — 484 violations, unchanged from baseline.
- `node docs/execution/gate.mjs` — `{ total: 45, claimedVerified: 0, pending: 45, issues: [] }`.
- Production builds (`NEXT_DIST_DIR=.next-build npx next build`) — web + admin
  green.

## Independent review

Pending — `review: "pending"`, `reviewer: ""`. This story carries
`checks: ["ui", "security"]`; automated tests do not replace the independent
security review required for a privacy surface. Browser proof (toggle a field
private → preview shows «خصوصی»; toggle public → value appears; private memory
absent from the API response) is still to be captured.
