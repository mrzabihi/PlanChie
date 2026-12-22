# ST04 — نشست مشکوک را خارج کنم

| | |
|---|---|
| **نقش** | عضو |
| **هدف** | نشست مشکوک را خارج کنم |
| **وقتی** | دو نشست معتبر دارم |
| **آنگاه** | نشست فعلی مشخص بماند؛ درخواست و refresh نشست دوم طبق سیاست ابطال رد شود و دستگاه اول فعال بماند |
| **بررسی‌ها** | `security`, `api` |

## What was built

- **`packages/core/src/auth/session.usecase.ts`** — session list and
  owner-scoped revoke:
  - `listSessions(userId)` returns the caller's sessions with `current` marked.
  - `revokeSession(userId, sessionId)` invalidates only a session owned by the
    caller; a foreign or unknown id returns `false` (the route maps it to 404,
    never 403, so session ids do not leak).
  - Revoking the current session through this path is refused — the current
    device stays signed in.
  - A revoked session is rejected on both the request path and the refresh
    path, while the first session stays valid.
- **`packages/core/src/auth/dev-store.ts`** — session records with revocation
  state, cleared by the dev reset helper.
- **`apps/web/src/app/api/sessions/route.ts`** — `GET` the caller's sessions
  (401 when unauthenticated).
- **`apps/web/src/app/api/sessions/[id]/route.ts`** — `DELETE` revoke; 401
  unauthenticated, 404 for a foreign/unknown id.
- **`apps/web/src/app/(product)/settings/sessions-panel.tsx`** — lists sessions,
  labels the current one «این دستگاه (نشست فعلی)» with a tag and no revoke
  button, and offers «لغو نشست» for the others with busy/error states.
- **`apps/web/src/app/(product)/settings/settings-client.tsx`** — mounts the
  panel in the security section.

## Refresh / rotation (2026-12-22)

The story's «refresh نشست دوم طبق سیاست ابطال رد شود» had no refresh path at
all. Added:

- **`packages/core/src/auth/session.usecase.ts`** — `refreshSession(token)`:
  validates the presented token exactly like the request path (not revoked, not
  expired, not idle, user active), issues a NEW token, and replaces the stored
  hash in place. The old token stops working immediately. Dev path uses
  `devRotateSession` (re-keys the same session record under the new hash, so
  the session list keeps one row); prod path is a conditional
  `UPDATE session SET session_hash=… WHERE id=… AND session_hash=… AND
  revoked_at IS NULL` — zero rows (a concurrent revoke) → `null`.
- **`packages/core/src/auth/dev-store.ts`** — `devRotateSession(oldHash,
  newHash, expiresAt)`.
- **`apps/web/src/app/api/sessions/refresh/route.ts`** — `POST`, reads the
  session cookie (`readSessionToken`), sets the rotated cookie
  (`setSessionCookie`), 401 when the token is not a live session, `private,
  no-store`.
- **`apps/web/src/app/api/sessions/route.ts`** and
  **`apps/web/src/app/api/sessions/[id]/route.ts`** — `Cache-Control: private,
  no-store` on every response.

## Tests

- `packages/core/src/auth/session.test.ts` — **8 tests**: lists both sessions
  and marks the current one; revoking the second invalidates it and keeps the
  first alive; refuses to revoke the current session through this path; cannot
  revoke another user's session (owner-scoped); returns false for an unknown
  session id; **refresh rotates the token (old token dies, new token validates,
  same session row, still two sessions)**; **refresh rejects a revoked session
  while the first session can still refresh**; **refresh rejects an unknown
  token**.

## Verification

- `npx vitest run packages/core/src/auth/session.test.ts` → **8 tests passed**.
- `npx vitest run` → **152 files, 1541 tests passed** (38 skipped).
- `npx tsc -b` → clean; `tsc -p apps/web` → clean.
- `node scripts/audit-security.mjs` → passed.
- Live probe on `:3000` (recorded in the progress note): 2 sessions listed
  (1 current), revoke other → 200, revoked session → 401, first session → 200.
- Independent review remains pending.
