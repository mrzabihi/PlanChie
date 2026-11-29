# ۰۴ — معماری بک‌اند (Backend Architecture)

> **PlanChie? · نسخه ۱.۰ · ۲۰۲۶-۱۱-۲۹** · Accepted
> ADR: 0005 (module boundaries)، 0006 (recommendation)، 0010 (security)

---

## ۱. ساختار پروژه (monorepo)

```
planchie/
├── apps/
│   └── web/                    # Next.js app
│       ├── app/                # App Router (pages + route handlers)
│       ├── components/         # UI
│       └── lib/                # client utils
├── packages/
│   ├── core/                   # domain + application (framework-agnostic)
│   │   └── modules/
│   │       ├── identity/
│   │       ├── plan/
│   │       ├── membership/
│   │       ├── commerce/
│   │       ├── checkin/
│   │       ├── discovery/
│   │       ├── recommendation/
│   │       ├── editorial/
│   │       ├── taste/
│   │       ├── social/
│   │       ├── trust/
│   │       ├── notification/
│   │       └── organizer/
│   ├── db/                     # schema, migrations, repositories
│   ├── shared/                 # types, errors, utils, events
│   └── config/                 # eslint, tsconfig, tokens
├── workers/                    # Python: embedding + recommendation
├── infra/                      # docker-compose, Dockerfile, CI
└── docs/
```

## ۲. ساختار هر ماژول

```
modules/plan/
├── domain/
│   ├── plan.entity.ts          # invariants, state transitions
│   ├── plan.errors.ts
│   └── plan.events.ts
├── application/
│   ├── create-plan.usecase.ts
│   ├── publish-plan.usecase.ts
│   └── plan.repository.ts      # interface
├── infrastructure/
│   └── postgres-plan.repository.ts
├── interface/
│   ├── plan.routes.ts
│   └── plan.dto.ts
└── index.ts                    # public API
```

## ۳. الگوهای کلیدی

### ۳.۱ Use-Case (Application)
هر use-case:
1. authz guard را صدا می‌زند
2. transaction را باز می‌کند
3. domain را اجرا می‌کند
4. repository را ذخیره می‌کند
5. domain event را publish می‌کند
6. DTO برمی‌گرداند

### ۳.۲ Repository
- interface در application، پیاده‌سازی در infrastructure.
- **بدون JOIN بین ماژول‌ها.**
- queryهای پیچیده در read-model جدا.

### ۳.۳ Domain Event
```ts
type DomainEvent = {
  id: string;
  type: string;
  version: number;
  payload: unknown;
  occurredAt: Date;
};
```
- in-process dispatch + pg-boss برای async.
- idempotent handler.

### ۳.۴ Idempotency
- mutationهای مالی/عضویت: `idempotency_key` اجباری.
- جدول `idempotency_record` (key, response, created_at) با TTL.

## ۴. Authz Guard (ساختاری، غیرقابل دور زدن)

**مشکل:** یک تابع `authorize()` که handler «باید» صدا بزند، قابل فراموش‌شدن است. Next.js route handler می‌تواند مستقیم repository را صدا بزند.

**راه‌حل ساختاری:**

```ts
// هر route فقط از طریق wrapper تعریف می‌شود
export const GET = withAuthz('plan:read', async (ctx, { id }) => {
  // ctx.authz تضمین‌شده است
  return planService.get(id, ctx.authz);
});

// repository فقط با AuthzContext کار می‌کند
class PostgresPlanRepository {
  async findById(id: string, authz: AuthzContext): Promise<Plan | null> {
    // authz اجباری — بدون آن type error
  }
}
```

**تضمین‌ها:**
1. **Type-level:** repository متد بدون `AuthzContext` ندارد.
2. **Lint rule:** import مستقیم repository در `app/` ممنوع؛ فقط از طریق service.
3. **CI test:** همهٔ routeها enumerate می‌شوند و assert می‌شود هر کدام policy دارد.
4. **Middleware:** route بدون policy در startup fail می‌شود.

```ts
function withAuthz(policy: Policy, handler: Handler) {
  return async (req) => {
    const ctx = await buildContext(req);          // authentication
    const decision = await evaluate(policy, ctx);  // object-level
    if (!decision.allow) throw new ForbiddenError();
    return handler({ ...ctx, authz: decision.context }, req.params);
  };
}
```

- policyها declarative (نه if پراکنده).
- field filter در DTO، نه در handler.

## ۵. Error Model

```ts
type AppError = {
  code: string;          // e.g. CAPACITY_FULL
  message_fa: string;
  details?: unknown;
  retryable: boolean;
  httpStatus: number;
};
```
- بدون leak داخلی.
- کدهای ثابت برای تست.

## ۶. Transaction & Concurrency

### ۶.۱ ظرفیت — منبع حقیقت `plan.seats_taken`

**قاعدهٔ سخت:** ظرفیت با شمارندهٔ `plan.seats_taken` کنترل می‌شود، نه با شمارش membership. **holdها هم صندلی می‌گیرند.**

```sql
-- گرفتن صندلی (join رایگان یا hold سفارش پولی) — اتمی
BEGIN;
  SELECT seats_taken, capacity FROM plan WHERE id = :plan FOR UPDATE;
  -- اگر capacity IS NOT NULL و seats_taken >= capacity → CAPACITY_FULL
  UPDATE plan SET seats_taken = seats_taken + 1 WHERE id = :plan;
  -- سپس insert membership یا order(held)
COMMIT;
```

| رویداد | اثر روی `seats_taken` |
|---|---|
| join رایگان (confirmed) | +1 |
| order → held | +1 |
| order → expired/cancelled/failed | −1 |
| membership cancelled/refunded | −1 |
| payment fulfill | ۰ (صندلی قبلاً در hold گرفته شده) |

> **چرا این overselling را می‌بندد:** ۱۰ کاربر هم‌زمان hold می‌گیرند؛ هر hold صندلی را اتمی مصرف می‌کند؛ وقتی ظرفیت پر شد، hold بعدی رد می‌شود — حتی قبل از پرداخت.

### ۶.۲ سایر عملیات

| عملیات | مکانیزم |
|---|---|
| payment fulfill | transaction + idempotency + seats_taken از قبل گرفته شده |
| check-in | unique index + upsert attempt |
| invitation use | `UPDATE ... WHERE uses_count < max_uses RETURNING` |
| publish | idempotency + status guard |

## ۷. Job Queue (pg-boss)

| Job | idempotency |
|---|---|
| embed-plan | plan_id + source_hash |
| embed-user | user_id + version |
| recompute-group | plan_id |
| send-notification | event_id |
| recheck-catalog | catalog_item_id + due |
| anonymize-account | user_id |
| analytics-rollup | date |
| **expire-holds** | sweep `order_live_holds WHERE hold_expires_at < now()` → `expired` + `seats_taken−1` (شامل `reconciliation_required`) |

> **expire-holds حیاتی است:** بدون آن، hold منقضی صندلی را برای همیشه قفل می‌کند. هر ۱ دقیقه اجرا می‌شود؛ idempotent (فقط holdهای زنده).

## ۸. Adapterها

| Adapter | interface | fallback |
|---|---|---|
| Payment | `PaymentAdapter` | sandbox / manual |
| SMS | `SmsAdapter` | email |
| Email | `EmailAdapter` | — |
| Map | `MapAdapter` | static/manual |
| Media | `StorageAdapter` | local |
| AI | `AIAdapter` | template |

## ۹. معیار موفقیت

- [ ] هر ماژول فقط از `index.ts` دیگران import می‌کند.
- [ ] authz در یک نقطه.
- [ ] هر mutation مالی idempotent.
- [ ] هر job idempotent.
- [ ] هر adapter fallback دارد.
