# SE01 — دسترسی افقی و عمودی کنترل شود

| | |
|---|---|
| **نقش** | مسئول امنیت |
| **هدف** | دسترسی افقی و عمودی کنترل شود |
| **وقتی** | شناسه شیء، نقش و فیلدهای ممنوع را در درخواست آزمایشی تغییر می‌دهم |
| **آنگاه** | پاسخ و تغییر غیرمجاز رد و عدم تغییر داده در DB اثبات شود |
| **بررسی‌ها** | `security`, `db` |

## What was built

**Horizontal access control — `listCollaborators` (IDOR fix)** — `packages/core/src/plan/collaborator.usecase.ts`:

- `listCollaborators(planId, actor)` now requires an actor and calls `assertHost(planId, actor.userId, actor.role)` before reading any row.
- `assertHost` accepts the plan's host or an `admin`; any other signed-in user gets `FORBIDDEN` (403) before a single collaborator row is read — so a stranger can no longer enumerate who helps run someone else's plan, including private/draft plans.
- The mutation use-cases (`addCollaborator`, `setCollaboratorRole`, `removeCollaborator`) already asserted host; they now share the same host-or-admin rule.

**Route** — `apps/web/src/app/api/plans/[id]/collaborators/route.ts`:

- `GET` passes `{ userId: user.userId, role: user.role }` into `listCollaborators`, so the plan id in the URL is never trusted on its own.

**Existing call sites** — `packages/core/src/plan/collaborator.test.ts` (4 calls) and `packages/core/src/profile/blocking.test.ts` (1 call) updated to pass the host actor.

**SE01 test suite** — `packages/core/src/plan/se01.test.ts` (17 tests):

- **Horizontal (foreign object id):** a foreign user cannot list a plan's collaborators (`FORBIDDEN`, host still sees the row, store unchanged); an admin may list; a foreign user cannot add/change/remove a collaborator (store still one row, role unchanged); a foreign user cannot update another host's draft plan (title unchanged); cannot publish/cancel/archive another host's plan (status unchanged); cannot list/create/disable discount codes (one code, still active); cannot list/create/edit/delete split bills (one bill, total unchanged).
- **Vertical (role tampering):** a plain user cannot review a plan (`FORBIDDEN`, status stays `pending_review`); a scoped curator cannot review outside their world; an unscoped curator reviews nothing (fail closed); a limited admin role (`viewer`, `support_agent`) lacks write permissions (`can`); a per-admin override grants only the named permission (`effectivePermissions`).
- **Forbidden fields (mass assignment):** `createDraftPlan` ignores `hostId`, `status`, `seatsTaken`, `publishedAt`; `updateDraftPlan` ignores the same fields (title updates, ownership/status/seats/publishedAt unchanged); `addCollaborator` rejects an unknown role; `createDiscountCode` rejects an out-of-range percent; a host cannot publish a paid plan through a `status` field.

## Verification

- `npx vitest run packages/core/src/plan/se01.test.ts` → **17 tests passed**.
- `npx vitest run packages/core/src/plan/collaborator.test.ts packages/core/src/profile/blocking.test.ts` → **31 tests passed** (existing call sites still green).
- `npx vitest run` (full) → **136 files / 1432 tests passed** (34 pre-existing skips).
- `npx tsc -b` and `npx tsc -p apps/web --noEmit` → clean.
- `npx eslint` on all changed files → 0 errors, 0 warnings.
- `node scripts/audit-ui-text.mjs` → **466** (baseline unchanged).
- `node scripts/audit-security.mjs` → passed (only the 4 pre-existing geo routes flagged).
- `node docs/execution/gate.mjs` → clean (`{total:45, claimedVerified:0, pending:45, issues:[]}`).

## Notes

- The fix is a usecase-level authorization check, so both the dev no-DB path and the DB path enforce it identically; the route cannot bypass it.
- Foreign reads return `FORBIDDEN` (403) rather than `NOT_FOUND`; the plan id is not used to probe existence beyond the host check.
- No schema or migration change; no data was modified by the rejected requests (asserted against the dev stores in every test).

## Independent review — Pending
