# «غافلگیرم کن» — Server-Authoritative Weighted Wheel

> Directive: `PlanChie_SIMO_Surprise_Wheel_FA.txt`. This document is the
> implementation contract, API reference, migration/rollback notes, and the
> T01–T08 evidence map.

## 1. What it is

The static «غافلگیرم کن» teaser in `/discover` is replaced by a real
interactive weighted-random wheel whose result is chosen **only on the server**
and revealed after a fixed 5-second animation. The wheel is not a parallel
discovery engine: it reuses the existing discovery filters, publish rules,
plan/group stores, discount engine, admin RBAC, and internal admin bridge.

- **Web path:** `/discover` → the wheel card (same content column width).
- **Admin path:** `/surprise-wheel` → «مدیریت گردونهٔ غافلگیرم کن».
- **Feature flag:** `policy.enabled` / `policy.emergencyStop` (admin settings).
  Turning it off restores the previous static surprise path; recorded gift
  allocations are never lost.

## 2. Selection (directive §۴)

1. **Eligible set** — same discovery + publish rules: city, Tehran time window,
   world, search text, selected type, price, active scope; published / approved /
   active / visible / actionable; excludes cancelled, finished, suspended, full
   capacity, blocked, age-mismatch, access-mismatch, private/confidential.
   Admin priority never bypasses these.
2. **Type then item** — independent type draw (default 70/25/5, admin-configurable)
   then item draw. Item weight = `base × priority × interest × freshness`
   (base 1, priority 1–5, interest 1 or 1.5, freshness 1). Scaled integer units
   with overflow control; zero multiplier removes the item.
3. **No immediate repeat** — with ≥2 same-type options the immediately preceding
   result in that type is temporarily excluded; with one option a repeat is
   possible and explicitly declared (`repeated: true`).
4. **CSPRNG** — WebCrypto `crypto.getRandomValues` uniform integer in
   `[0, sum of weights)`; first item whose cumulative sum exceeds the number wins.
5. **Gift share** — independent cap; if a content type is removed its share
   redistributes only among other content types (5% gift, no group → plan 95% +
   gift 5%); no gift / unauthenticated / budget exhausted → gift share zero and
   70:25 renormalizes to 70/95 and 25/95; no eligible content → no spin.
6. **Explainability** — «چطور انتخاب می‌شه؟» copy is verbatim:
   «از بین گزینه‌های سازگار با فیلترهات، یکی تصادفی انتخاب می‌شه. بعضی پیشنهادها شانس نمایش بیشتری دارن.»

## 3. API contract (directive §۵)

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/api/discover/surprise/availability` | public | status, spin permission, available types, limitation reason, `giftRequiresLogin`, `policyVersion`, `animationMs`, `typeWeights`. `Cache-Control: private, no-store`. |
| `POST` | `/api/discover/surprise/spins` | public (session optional) | Requires `Idempotency-Key` (8–128 chars). Body is a whitelist of frozen filter fields only — client-sent winner/weight/value/id is ignored. Returns `201` with `spinId`, `status`, `startedAt`, `revealAt`, `remainingMs`, `animationMs` — **never** the result. |
| `GET` | `/api/discover/surprise/spins/{id}` | owner only | `pending` before `revealAt`, then `revealed` with the result or `failed` with a reason. Foreign id → `404` (IDOR). `Cache-Control: private, no-store`. |
| `GET` | `/api/discover/surprise/last` | owner only | Last-result recovery for refresh / multiple tabs. |
| `GET/POST` | `/api/internal/admin/surprise-wheel` | `ADMIN_SERVICE_TOKEN` | Admin bridge: `view=all|policy|priorities|campaigns|report|audit`; actions `policy`, `priority`, `priority.pause`, `priority.reset`, `campaign`, `simulate`. |

**Timing:** the server records `revealAt = now + 5000ms` at request acceptance;
the UI animates from its own start. No DB transaction is held open for 5 seconds
and no thread sleeps — reveal time is read from the record. A slow network after
5 s keeps the wheel fixed and shows «در حال دریافت نتیجه…»; there is no infinite
spin and no local result substitute.

**Idempotency:** one concurrent attempt per account/session; a repeated
`Idempotency-Key` returns the same spin; double tap / parallel tabs / timeout /
retry create no new result or counter.

**Reveal-time revalidation:** content access is re-checked at reveal; if a plan
became private/cancelled/full, a valid content replacement is chosen in the same
attempt and the reason is recorded; if none exists the attempt is marked
`failed` and the quota is returned. A recorded valid result is never changed by
refresh.

## 4. Gift allocation (directive §۵)

- Gift only for an authenticated account and an active campaign with valid stock
  and budget; guests may still get content. The UI discloses before spin that
  login is needed for the gift.
- Per-account, per-campaign, daily, and total caps are independent of content
  suggestions; exceeding a cap never breaks content suggestions.
- Real code allocation, owner record, stock decrement, budget reservation, and
  result record happen in **one atomic step** (`devAllocateGift`); a percent
  campaign reserves its maximum committed cost (`budgetCost`).
- A recorded code is never lost by closing the panel; copying/viewing does not
  consume it; real consumption happens in checkout with owner/validity/uniqueness
  checks.
- «کپی کد» gives real feedback; «استفاده از هدیه» goes to the allowed destination;
  «هدیه‌های من» re-views allocated gifts.

## 5. Admin panel (directive §۶)

`/surprise-wheel` — «مدیریت گردونهٔ غافلگیرم کن»:

- **تنظیمات کلی** — enable switch, emergency stop, Tehran window, type shares
  (must sum to 100), gift caps, attempt limits, freshness policy, reason.
- **اولویت محتوا** — multiplier 1–5, pause/resume, reset to base weight,
  overlapping rules for one item rejected, expired priority back to base.
- **هدیه‌ها** — campaigns linked to real stock/value/budget/caps; codes are
  never shown in a public table.
- **شبیه‌ساز** — conditional probability inside type and final probability
  separately, before/after effect and exclusion reason; writes **nothing**.
- **گزارش** — card view, start, reveal, result open, save, join, booking, gift
  allocation/consumption, repeat rate, errors — keyed by unique `spinId`;
  re-opening a result is not a new spin.
- **تاریخچهٔ تغییرات** — allowed role, version, time, admin, reason,
  before/after value.

Read requires `admin.flag.read`; write requires `admin.flag.write`. A
report-reader admin has no change right. Policy changes have no retro effect on
recorded attempts.

## 5.1 Experimental sample switch (directive §7.3)

Imported sample records (`demo: true` plans, channels with a `sourceKey`) are
**never** selectable in a normal spin. They become selectable only when the
admin turns on `policy.includeSamples` (default `false`, HMR-safe backfill in
the dev store, `include_samples boolean NOT NULL DEFAULT false` in migration
0054). While the switch is on:

- every selected sample carries `demo: true` and the UI renders the explicit
  «نمونه» badge on both the plan and the group result card;
- `isGiftAvailableFor` returns unavailable, so **no real gift code is ever
  allocated** from an experimental spin (the simulator agrees: gift share 0);
- the admin picker and simulator use the same flag, so what the admin sees is
  what the wheel can pick.

**Delete between start and reveal:** `getSpin` revalidates the selected item at
reveal time. A plan that became private/cancelled/full, or a group that was
deleted or made unjoinable, is hidden; at most **one** content replacement is
chosen in the same attempt and the reason is recorded. With no replacement the
spin is marked `failed` and the quota is returned. A sample item is also hidden
if the switch was turned off between start and reveal.

## 6. Migration + rollback

- **Migration:** `packages/db/migrations/0053_surprise_wheel.sql` (additive,
  idempotent, journaled) + `0054_surprise_wheel_policy_v2.sql` (policy
  `placements`/`design`/`include_samples`, spin `placement`; additive,
  idempotent, journaled, with revert recipe + conflict report in the header).
  Drizzle schema: `packages/db/src/schema/surprise-wheel.ts`.
- **Tables:** `surprise_wheel_policy`, `surprise_wheel_spin`,
  `surprise_wheel_priority`, `surprise_gift_campaign`,
  `surprise_gift_allocation`, `surprise_wheel_report_event`,
  `surprise_wheel_audit`.
- **Invariants:** unique `idempotency_key`; unique `spin_id` per allocation;
  unique `(campaign_id, code)`; unique `(spin_id, event)`.
- **Rollback:** drop the seven tables in reverse dependency order (see the
  header of `0053_surprise_wheel.sql`). Recorded gifts are preserved by **not**
  dropping `surprise_gift_allocation` unless the owner explicitly asks.
- **Conflict report:** run the duplicate-key query in the migration header
  before applying; no rows are deleted.

## 7. Tests (T01–T08)

| ID | Coverage | Where |
|---|---|---|
| T01 | Mobile 320/390 + desktop 1366/1920, RTL, keyboard, reduced motion; screenshots at start/mid/stop and result types | `docs/discovery/screenshots/wheel-*.png`; manual browser QA |
| T02 | Controlled clock: hidden before 5000 ms, revealed at 5000 ms, refresh/return does not duplicate | `usecase.test.ts` (T02 block), `spins/route.test.ts` |
| T03 | Injected randomness boundaries 0,2,3,4 for weights 3,1,1 → A,A,B,C; 100,000 simulations vs expectation | `selection.test.ts` |
| T04 | 70/25/5 with 60% conditional plan → 42% final; no group, no gift, explicit filter, all-zero, no content | `selection.test.ts`, `usecase.test.ts` |
| T05 | Private plan with highest priority, finished session, hidden group, expired campaign, fixture content never results; eligible record outside first page selectable | `usecase.test.ts` (T05 block) |
| T06 | One code + 50 concurrent users on forced gift path → exactly one allocation, zero stock; two parallel tabs → one attempt; another user cannot read result/code | `usecase.test.ts` (T06 block), `spins/route.test.ts` (IDOR) |
| T07 | Disconnect after gift recorded, return, copy, use, second consumption; gift stays in account and consumed once | `usecase.test.ts` (T07 block) |
| T08 | Admin weight change, window end, no permission, simulator with no consumption, non-duplicated report, plan cancellation behind open panel | `usecase.test.ts` (T08 block) |

Run: `npx vitest run packages/core/src/discovery/surprise-wheel/ apps/web/src/app/api/discover/surprise/spins/route.test.ts`

## 8. Known limitations (honest)

- The wheel currently runs on the in-memory dev store (`isDevNoDbMode()`); the
  DB schema + migration 0053 are in place but the production DB path is not yet
  wired to the wheel usecases.
- There is no `/groups/[id]` route; the group result links to
  `/groups?group=<id>` and the join-request path is the existing group flow.
- The gift «استفاده از هدیه» destination is `/plans` (the allowed destination
  is not yet a checkout-specific deep link).
- `gh pr create` is blocked by the harness permission gate; the branch is
  pushed and the PR must be opened by the owner.
