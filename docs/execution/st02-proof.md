# ST02 — per-field profile visibility: proof

Story: «نمایش پروفایل و فعالیت‌ها را کنترل کنم» — when the owner switches a
section from public to private and a second account refreshes the page, the
fresh request must not receive the forbidden field in search, feed, profile or
suggestions, and the previous data must be invalidated.

## What was built

- **Pure gate** — `packages/core/src/profile/visibility.ts`
  - `VisibilityLevel = "public" | "private"`, seven fields
    (`name`, `handle`, `avatar`, `bio`, `city`, `birthDate`, `activities`).
  - Privacy-first defaults: name/handle/avatar public (the fields the
    collaborator picker already exposed), bio/city/birthDate/activities private.
  - `isFieldVisible`, `applyIdentityVisibility` (redacts a private field to
    `null` for any non-owner viewer), `searchableIdentityFields`,
    `isDiscoverable`, `mergeVisibility`, `toVisibilityLevel` (unknown values
    fail closed to `private`).
- **Use-cases** — `packages/core/src/profile/visibility.usecase.ts`
  - `getMyVisibility(userId)` (owner-scoped, `Errors.forbidden()` on empty id),
    `getVisibilityForUser(userId)` (gate read, defaults on missing row),
    `updateMyVisibility(userId, input)` (zod-validated partial merge; dev store
    + Postgres upsert-on-conflict), `visibilityFromColumns` (NULL → default).
- **Dev store** — `packages/core/src/profile/dev-store.ts`
  - Fourth global `__planchieProfileVisibilityDevStore`, `devGetVisibility` /
    `devSetVisibility`, cleared by `devResetProfileStore()`.
- **Schema + migration** — `packages/db/src/schema/user-profile.ts`,
  `packages/db/migrations/0041_profile_visibility_st02.sql`,
  `packages/db/migrations/meta/_journal.json` (idx 41)
  - Seven `text NOT NULL DEFAULT` columns + seven `CHECK (… IN ('public','private'))`
    constraints; idempotent (`ADD COLUMN IF NOT EXISTS`, `DROP CONSTRAINT IF EXISTS`).
- **Server-side enforcement** — `packages/core/src/plan/collaborator.usecase.ts`
  - `resolvePublicIdentity` applies `applyIdentityVisibility(…, "other")` in both
    dev and prod branches, so a private field is `null` on every collaborator card.
  - `searchPeople` (dev + prod) matches only public fields and redacts the
    returned identity; a user who hides both name and handle is not discoverable.
    The prod query gates `ilike` on `handle_visibility` / `name_visibility`
    (NULL treated as the public default).
- **API** — `apps/web/src/app/api/profile/visibility/route.ts`
  - `GET` / `PATCH`, owner-scoped from the session, `Cache-Control: private, no-store`,
    401 `UNAUTHENTICATED`, 400 `BAD_REQUEST` on bad JSON, 400 `INVALID` on a bad
    level, 500 `INTERNAL` on unexpected failure.
- **UI** — `apps/web/src/app/(product)/settings/visibility-panel.tsx`
  - Real per-field segmented control (عمومی / خصوصی) backed by the API,
    optimistic update with revert on failure, loading + error + saved states.
  - New «حریم خصوصی» section in `settings-client.tsx` (replaces the old
    «به‌زودی» placeholder for per-field privacy), searchable via
    `settings-search.ts` («حریم خصوصی», «عمومی», «خصوصی», …), profile page
    privacy copy updated.

## Verification

- `npx tsc -b` — clean.
- `npx vitest run` — 103 files passed, 1114 tests passed (17 skipped).
  - `packages/core/src/profile/visibility.test.ts` — 14 tests: defaults,
    owner vs other gate, redaction, discoverability, fail-closed coercion,
    merge, NULL-column fallback, use-case persistence, invalid level rejection,
    empty-id forbidden, profile update does not reset policy.
  - `packages/core/src/plan/collaborator.test.ts` — 18 tests (4 new ST02 cases):
    private name not matched/returned, private handle not matched/returned,
    both-private user hidden, private avatar redacted on the collaborator card.
  - `apps/web/src/lib/settings-search.test.ts` — 8 tests (visibility section
    found by «حریم خصوصی» and «عمومی»).
- `npx eslint apps packages` — 0 errors.
- `node scripts/audit-ui-text.mjs` — 484 violations, unchanged baseline (no new
  violation in any ST02 file).
- `node docs/execution/gate.mjs` — exit 0.

## Independent review

Pending — `review: "pending"`, `reviewer: ""`. Automated tests do not replace
the independent security review required for profile/privacy surfaces.
