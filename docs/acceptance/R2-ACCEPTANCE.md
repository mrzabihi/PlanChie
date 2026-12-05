# R2 — Create & Publish Onsite · Acceptance Report

> PlanChie? (پلن‌چیه؟) · Release gate R2
> Date: 2026-12-05 · Result: **PASS (local dev scope)**

## Gate

> «یک میزبان می‌تواند Plan حضوری **رایگان**، Public/Private بسازد و منتشر کند؛
> Plan پولی را به‌صورت Draft می‌سازد.»

## Gate criteria — all met

| # | معیار | وضعیت | مدرک |
|---|---|---|---|
| 1 | انتشار Plan رایگان حضوری (Draft → Published) | ✅ | Browser test: «کویرنوردی در مرنجاب» (private) → «منتشرشده» با `published_at` |
| 2 | ۱۲ ترکیب ابعاد ساخته و تست شود | ✅ | `r2-usecases.test.ts` — ۱۲/۱۲ پاس |
| 3 | Plan خصوصی در search نباشد | ✅ | Integration test (CI) + browser: مهمان فقط PrivateNotice می‌بیند، محتوا هرگز |
| 4 | double-submit publish (RC9) پاس | ✅ | Unit test (دو publish هم‌زمان → یک انتشار) + browser: publish دوم → `already_published` + integration test (CI) |
| 5 | Plan پولی فقط Draft بماند | ✅ | Unit test: publish روی paid → VALIDATION_FAILED؛ UI: hint صادقانه، بدون دکمه مرده |

## Test evidence

**Unit (dev no-DB path) — 28 tests, all green:**
- 12-combination matrix (visibility × price × join) — CREATE-008
- paid + unlimited capacity rejected (D5)
- public → pending_review; private → published + published_at (D11)
- paid cannot publish until R5
- second publish idempotent (already_published)
- RC9: two concurrent publishes → exactly one publication
- authz: non-host cannot publish/update/cancel; admin can cancel
- update draft: schedule + location; non-draft rejected
- cancel: draft rejected (state machine), published cancelled
- report: recorded with reason; invalid reason rejected

**Integration (Postgres, runs in CI) — 17 tests:**
- published_at invariant (both directions)
- RC9 conditional UPDATE atomicity (two concurrent → 1 winner)
- user role CHECK constraint
- report table + status CHECK
- private plan invisible to public discovery predicate

**Browser (owner's Chrome, dev server :3000):**
- 5-step wizard: جهان/عنوان → جزئیات (delivery/visibility/join) → زمان/مکان → ظرفیت/قیمت → بازبینی — all steps render, validate, and submit
- Private plan publish → «پلن منتشر شد» + status badge + «لغو پلن» appears
- Public plan publish → «در بازبینی تحریریه» + honest banner
- Report form → «گزارش شما ثبت شد»
- Host dashboard `/plans/manage`: stat tiles + plan rows with status badges
- Guest (credentials omitted): publish → 401; private plan detail → PrivateNotice only
- Console: no app errors (only dev-server warnings)

**Quality gates:** `tsc --noEmit` clean · `eslint src` clean · `pnpm build` green (25 routes) · `pnpm test` 81 passed / 17 skipped (CI-only integration)

## What was built

**Schema (migration `0003_r2_publish`):** `plan.published_at` (+ CHECK: set exactly at/past published), `user.role` (user/curator/admin + CHECK), `report` table (SAFE-001).

**Use-cases:** `updateDraftPlan`, `publishPlan` (RC9-safe conditional transition), `cancelPlan`, `getHostDashboard`, `createReport`; `createDraftPlan` + `getPlan` extended with schedule/location; session now carries `role`.

**API:** `PATCH /api/plans/[id]`, `POST /api/plans/[id]/publish`, `POST /api/plans/[id]/cancel`, `POST /api/reports`.

**UI (per DESIGN.md):** 5-step wizard with join-policy + time/place steps; plan detail with host publish/cancel actions, status banners, time/place section, report form; `/plans/manage` host dashboard (stat tiles + ledger rows); «مدیریت» link on /plans.

## Honest limitations (not defects)

- `pending_review` plans wait for curator tooling (R6) — status is recorded, copy is honest.
- Join/invite is R4; the «پیوستن به پلن» CTA stays honestly disabled for non-hosts.
- Dev no-DB store is per-process (resets on dev-server restart) — production always uses the DB.
- Integration tests need Postgres; they run in CI, skipped locally (no local DB per environment).
