# ST07 — search history and personalization controls: proof

Story: «تاریخچه جستجو و شخصی‌سازی را کنترل کنم» — on a shared device, the
member clears their search history and turns personalization off; cleared data
never comes back, discovery falls back to the generic public recommendation,
and nothing leaks to the next account on the same device.

## What was built

- **Schema + migration** — `packages/db/src/schema/search-history.ts`,
  `packages/db/migrations/0043_search_history_st07.sql`,
  `packages/db/migrations/meta/_journal.json` (idx 43),
  `packages/db/src/schema/index.ts`
  - `user_search_history` (id, user_id FK → user ON DELETE CASCADE, query,
    created_at) + `user_search_history_user_created_idx`. Idempotent SQL.
  - `packages/db/src/invariants.integration.test.ts` TRUNCATE list includes
    `user_search_history`.
- **Dev store** — `packages/core/src/auth/dev-store.ts`,
  `packages/core/src/profile/dev-store.ts`
  - `DevUser.tasteConsent` (default false) + `devGetTasteConsent` /
    `devSetTasteConsent`; `__planchieSearchHistoryDevStore` and
    `__planchieInterestsDevStore` with `devListSearchHistory` (newest first,
    same-millisecond tie-break), `devAddSearchHistory`,
    `devClearSearchHistory`, `devGetInterests`, `devSetInterests`; both cleared
    in `devResetProfileStore`.
- **Use-case** — `packages/core/src/profile/search-history.usecase.ts`
  - `getMyPersonalization` / `updateMyPersonalization` — consent via
    `user.taste_consent` (default false), worlds via `user_preference.worlds`
    (validated against the seven canonical world ids, de-duplicated); with
    consent off, interests are reported empty.
  - `getPersonalizationForUser` — fail-closed server-side read for discovery
    (guest / missing user / error → `{ consent: false, interests: [] }`).
  - `recordSearch` — no-op unless consent is on; collapses consecutive
    duplicates; caps history at 50 rows (prod path prunes older rows).
  - `listMySearchHistory` — owner-scoped, newest first, limit clamped.
  - `clearMySearchHistory` — hard `DELETE` (no soft-delete flag), so cleared
    data can never come back.
  - Dev + Postgres paths; exported from `packages/core/src/profile/index.ts`.
- **API** — `apps/web/src/app/api/profile/personalization/route.ts` (GET/PATCH),
  `apps/web/src/app/api/profile/search-history/route.ts` (GET/POST/DELETE)
  - Session-scoped (`getCurrentUser()` → 401 `UNAUTHENTICATED`), owner-scoped,
    `Cache-Control: private, no-store`, `AppError` → HTTP status, ZodError →
    400 `INVALID`, unexpected → 500 `INTERNAL`.
- **Discovery** — `apps/web/src/app/(product)/discover/page.tsx`
  - Removed the shared-device non-HttpOnly `planchie-interests` cookie read;
    interests now come from the signed-in account only and only when consent
    is on. Consent off / guest → no `filters.interests` (generic public
    recommendation).
- **Search recording** — `apps/web/src/components/discover/search-card.tsx`
  - `submit()` POSTs the query to `/api/profile/search-history` (best-effort,
    `keepalive`); the endpoint is a no-op for guests and consent-off accounts.
- **Interests picker** — `apps/web/src/app/(product)/profile/interests.tsx`
  - No more `localStorage` / cookie mirror; loads and saves via
    `/api/profile/personalization`; consent radiogroup (روشن/خاموش); chips
    disabled while consent is off; loading/error/saved states.
- **Shared-device purge** — `apps/web/src/lib/auth/device-traces.ts`
  - `purgeDeviceTraces()` removes the legacy `planchie-interests` localStorage
    key and cookie; called on logout in `profile/logout-button.tsx` and
    `components/layout/user-menu.tsx`.
- **Settings UI** — `apps/web/src/app/(product)/settings/search-history-panel.tsx`
  - Lists the owner's recorded searches and clears them (hard delete) with
    loading/empty/error/cleared states; wired into the existing «علاقه‌مندی‌ها»
    section of `settings-client.tsx` (no new section id, pinned order intact).
  - `apps/web/src/lib/settings-search.ts` — «تاریخچه», «تاریخچه جست‌وجو»,
    «شخصی‌سازی», «پاک کردن تاریخچه» added to the existing `interests` entry.

## Verification

- `npx tsc -b` — clean.
- `npx vitest run` — 105 files passed, 1139 tests passed (17 skipped).
  - `packages/core/src/profile/search-history.test.ts` — 14 tests: consent
    default off, opt-in + world validation/de-dup, consent off hides stored
    worlds, fail-closed guest read, forbidden without user id, no recording
    while consent off, newest-first recording, consecutive duplicate collapse,
    hard clear, per-account isolation, empty query rejected.
  - `apps/web/src/lib/settings-search.test.ts` — new ST07 case («تاریخچه»,
    «تاریخچه جست‌وجو», «شخصی‌سازی», «پاک کردن تاریخچه» → interests).
- `npx eslint` on all changed files — 0 errors.
- `node scripts/audit-ui-text.mjs` — 484 violations, unchanged baseline (no
  new violation in any ST07 file).
- `node docs/execution/gate.mjs` — exit 0.
- Production builds (`apps/web` and `apps/admin`, `NEXT_DIST_DIR=.next-build`)
  — both green.

## Independent review

Pending — `review: "pending"`, `reviewer: ""`. Automated tests do not replace
the independent security review required for privacy/account surfaces.
