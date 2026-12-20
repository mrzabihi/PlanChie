# PR11 — روابط و گروه‌هایم را یکجا ببینم

> **نقش:** عضو · **هدف:** روابط و گروه‌هایم را یکجا ببینم
> **وقتی:** دوست، درخواست، گروه تحت مدیریت و مورد ذخیره‌شده دارم
> **آنگاه:** نقش‌ها تفکیک و وضعیت اسکرول حفظ شود؛ مسدودسازی رابطه و پیشنهادهای ممنوع را قطع کند
> **بررسی‌ها:** `ui`, `api`

## What was built

- **Relations usecase** (`packages/core/src/profile/relations.usecase.ts`):
  - `sendFriendRequest` — mutual consent: a reverse pending request is accepted
    immediately; a blocked pair is rejected; same-direction request is idempotent;
    self-request rejected; unknown user → 404.
  - `respondToFriendRequest` — only the addressee of a pending request may accept or
    decline; anyone else gets 404 (no existence leak).
  - `removeFriend` — hard delete of the connection (unfriend / cancel request); idempotent.
  - `listMyFriends` / `listMyFriendRequests` — owner-scoped; incoming and outgoing are
    kept separate; blocked users are excluded from both.
  - `savePlan` / `unsavePlan` / `isPlanSaved` / `listMySavedItems` — owner-scoped saved
    plans; a private plan owned by someone else resolves to 404 (no existence leak) and
    is filtered out of the saved list if it becomes private later.
  - `listConnectionSuggestions` — active accounts that are not the owner, not blocked
    either way, and not already a friend or pending.
  - `getMyRelationsOverview` — the aggregate for the «زندگی من» hub:
    `{ friends, incomingRequests, outgoingRequests, ownedGroups, savedItems, suggestions }`.
- **Blocking cuts relations** (`packages/core/src/profile/blocking.usecase.ts`):
  `blockUser` now deletes any existing `social_connection` between the pair (dev and DB
  paths). Un-blocking never restores the friendship — fresh consent is required.
- **Dev store** (`packages/core/src/profile/dev-store.ts`): `DevSocialConnection` +
  `DevSavedItem` with pair-keyed / owner-keyed maps, idempotent create/save, hard-delete
  unsave/unfriend, and reset coverage in `devResetProfileStore`.
- **DB schema + migration**:
  - `packages/db/src/schema/relations.ts` — `social_connection` (unique unordered-pair
    expression index on `least/greatest`, self-pair check, status check, both FKs cascade)
    and `saved_item` (unique `(owner_id, plan_id)`, both FKs cascade); re-exported from
    `packages/db/src/schema/index.ts`.
  - `packages/db/migrations/0046_relations_pr11.sql` — idempotent DDL following the
    `0044_blocking_location_st09.sql` pattern; journal entry idx 46.
- **API** (all `private, no-store`, 401 for guests, `AppError` → `toJSON()/httpStatus`,
  ZodError → 400 `INVALID`, 500 fallback):
  - `GET/POST/DELETE /api/profile/friends` — list, send request, remove friend/cancel.
  - `POST /api/profile/friends/respond` — `{ userId, action: "accept" | "decline" }`.
  - `GET/POST/DELETE /api/profile/saved` — list, save, unsave.
- **UI**:
  - `/friends` replaced the placeholder with «روابط من»: five role-separated tabs
    (دوستان، درخواست‌ها، گروه‌های من، ذخیره‌شده‌ها، پیشنهادها) with counts, accept/decline,
    remove friend, cancel request, send request, unsave, and empty states.
  - `scroll-restore.ts` — `useScrollRestore(key)` persists the scroll offset per tab in
    `sessionStorage` and restores it on return (progressive enhancement; private-mode safe).
  - `/profile` («زندگی من») gained a «روابط من» summary card row (friends, incoming
    requests, owned groups, saved plans) linking to `/friends`.
  - Plan detail aside gained `SavePlan` (save/unsave toggle, `aria-pressed`, disabled while
    in flight) for signed-in viewers.
  - CSS added to `apps/web/src/app/(product)/app.css`.
- **Tests** (`packages/core/src/profile/relations.test.ts`, 14 tests): mutual-consent
  accept; reverse request auto-accept; only the addressee may respond; decline creates no
  friendship and allows a fresh request; self/unknown rejected; idempotent request; remove
  friend; blocking cuts friendship + pending request + suggestions and blocks new requests,
  and un-blocking does not restore; owner scoping; saved plans owner-scoped + idempotent;
  private plan not savable and filtered after becoming private; unknown plan 404; overview
  role separation with owned group and saved plan.

## Verification

- `npx tsc -b` — clean.
- `npx vitest run` — 116 files passed / 1 skipped; **1255 passed / 19 skipped** (+14).
- `npx eslint` on all changed files — 0 errors, 0 warnings.
- `node scripts/audit-ui-text.mjs` — **466** (baseline 467; the new copy is clean).
- `node scripts/audit-security.mjs` — passed (the 4 geo routes are pre-existing public
  endpoints).
- `node docs/execution/gate.mjs` — `{ total: 45, claimedVerified: 0, pending: 45, issues: [] }`.
- Production builds: `apps/web` and `apps/admin` both green (`NEXT_DIST_DIR=.next-build`).

## Notes

- The relations/saved module is dev-store only for the in-memory path; the production
  tables (`social_connection`, `saved_item`) and migration `0046` are in place, and the
  usecases carry the DB branch, but no local Postgres is available here to run the
  migration — it is verified statically and applies in CI.
- The `/groups` discovery page still shows the clearly-labelled sample groups; owned groups
  are surfaced in «روابط من» from the real `channel` store.
- The plan-detail save toggle is only rendered for signed-in viewers; a guest sees no
  save control (consistent with the existing `ReportPlan` gate).

## Independent review

Pending — `review: "pending"`, `reviewer: ""`. An independent security review of the
friend-request/blocking interaction (mutual consent, 404 on foreign ids, block cutting
relations) and browser proof of the `/friends` tabs + scroll restore are still required;
automated tests do not replace them.
