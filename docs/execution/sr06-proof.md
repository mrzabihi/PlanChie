# SR06 — خصوصی شدن فوری را ببینم

| | |
|---|---|
| **نقش** | مالک |
| **هدف** | خصوصی شدن فوری را ببینم |
| **وقتی** | ایندکس قدیمی و کش گرم است |
| **آنگاه** | پلن را خصوصی و از حساب بیگانه جستجو می‌کنم |
| **بررسی‌ها** | عنوان، تصویر، snippet، شمار، facet، اصلاح املا و پیشنهاد ممنوع هیچ‌کدام لو نروند؛ دسترسی جزئیات هم رد شود |
| **برچسب‌ها** | `security`, `search` |

## What was built

**Visibility flip use-case** — `packages/core/src/plan/set-visibility.usecase.ts` (exported from the plan barrel):

- `setPlanVisibility(id, visibility, ctx)` — host or admin flips a live plan's visibility (`public` / `private` / `confidential`).
- Allowed only for live statuses (`published`, `full`, `in_progress`); drafts and terminal states are rejected with `Errors.conflict("فقط پلن زنده را می‌توان خصوصی کرد")`.
- Ownership check mirrors `archivePlan`: `p.hostId !== ctx.userId && ctx.role !== "admin"` → `Errors.forbidden()`.
- **Never touches `status` or `published_at`** — the plan keeps its history and satisfies `plan_published_at_chk`. The DB path is a conditional `UPDATE … WHERE status IN ('published','full','in_progress') AND deleted_at IS NULL RETURNING id` (RC9-safe).
- The `scope='self' AND visibility='public' AND priceModel='paid'` constraint can only be relaxed by a flip to private, so it cannot fail.

**API route** — `apps/web/src/app/api/plans/[id]/visibility/route.ts`:

- `POST /api/plans/[id]/visibility` with a zod-validated `{ visibility }` body.
- 401 when unauthenticated («برای تغییر وضعیت نمایش پلن باید وارد شوی»), 422 on a malformed body, `AppError` → `err.toJSON()` / `err.httpStatus`, unexpected errors → logged 500.

**Host UI** — `apps/web/src/app/(product)/plans/[id]/plan-actions.tsx`:

- `PlanHostActions` now accepts an optional JSON body in its `call` helper and renders a «خصوصی کردن فوری» button when the plan is live and currently public. The button disables while in flight (RC9-safe) and refreshes the page on success.

**Why the flip is immediate (the story's premise)**:

- There is **no search/discovery cache and no pre-built index** in this codebase. `/api/search` and `/api/discovery` both set `export const dynamic = "force-dynamic"` and `Cache-Control: no-store`; `planResults` recomputes from `collectDiscoveryPlans` on every request; nothing reads `plan.search_normal`.
- Every read surface filters on `visibility === "public"` at read time: `devListPublishedPublic()` (plans), `c.visibility === "public"` (channels), and the saved-items readmodel.
- There is **no `facet` concept**; the aggregate surfaces are `DiscoveryResult.counts {now, tonight, week, soon}`, `TypedSearchGroup.count`, and the content snapshot's `byWorld` / `byDelivery` / `byPrice` — all derived from the already-filtered universe.
- Detail access is already denied to a foreign account in two places: `GET /api/plans/[id]` returns 404 unless the caller is the host or the plan is public+published, and the detail page renders `PrivateNotice` for a non-host viewer of a non-public plan.

## Verification

- `npx vitest run packages/core/src/plan/sr06.test.ts` → **6 tests passed**:
  - a public published plan is discoverable and searchable before the flip;
  - after the flip it leaves `devListPublishedPublic()`, `collectDiscoveryPlans` items and counts, the content snapshot (including the `byWorld` facet count), `collectSurprise`, and `searchTyped` (count 0, no items, no cursor, no suggestion, title absent from every group);
  - a typo query does not spell-correct to the hidden title;
  - `status` and `publishedAt` are unchanged by the flip;
  - a foreign account cannot flip visibility and fails the detail gate, while the host still sees the plan;
  - an admin may flip; a draft is rejected with `CONFLICT`;
  - flipping back to public restores discoverability on the next read.
- `npx vitest run` (full) → **131 files / 1382 tests passed** (34 pre-existing skips).
- `npx tsc -b` and `npx tsc -p apps/web --noEmit` → clean.
- `npx eslint` on all changed files → 0 errors, 0 warnings.
- `node scripts/audit-ui-text.mjs` → **466** (baseline unchanged).
- `node scripts/audit-security.mjs` → passed (only the 4 pre-existing geo routes flagged).

## Notes

- The story's «stale index + warm cache» scenario is structurally impossible here: the read path is live and uncached. The test pins the read-time authoritativeness rather than simulating a stale index.
- The flip is reversible: a host can set the plan back to `public` and it reappears on the next read.
- Confidential visibility is supported by the use-case and route; the UI button only offers the immediate «private» flip.

## Independent review — Pending
