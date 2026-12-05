# R2 — Create & Publish Onsite · Construction Plan

> PlanChie? (پلن‌چیه؟) · Release gate R2
> Written: 2026-12-05 · Status: **in progress**
> Source of truth: `docs/blueprint/09-delivery-plan.md` §R2, `docs/blueprint/06-story-map.md` Slice 2,
> `docs/blueprint/05-state-machines.md` §1, `docs/blueprint/04-permission-matrix.md`.

## ۱. هدف (Gate)

> «یک میزبان می‌تواند Plan حضوری **رایگان**، Public/Private بسازد و منتشر کند؛ Plan پولی را
> به‌صورت Draft می‌سازد.»

عبور از گیت وقتی است که:
- [ ] یک میزبان Plan معتبر **رایگان حضوری** منتشر کند (Draft → Published).
- [ ] همهٔ **۱۲ ترکیب ابعاد** (`visibility × price × join`) ساخته و تست شود.
- [ ] Plan خصوصی در search/sitemap/autocomplete **نباشد**.
- [ ] **double-submit publish (RC9)** پاس — دو درخواست publish هم‌زمان = یک انتشار.
- [ ] Plan پولی فقط Draft/preview می‌ماند — CTA خرید تا R5 مخفی (بدون دکمهٔ مرده).

## ۲. دامنه (Stories)

| Epic | Stories | وضعیت |
|---|---|---|
| 06 Create Plan | CREATE-001..012 | ویزارد کامل با schedule/location/capacity |
| 05 Plan Detail | DETAIL-001..003 | صفحهٔ اشتراک‌گذاری با وضعیت انتشار |
| 10 Host Dashboard | HOST-001..003 | داشبورد پایهٔ میزبان |
| 18 Trust & Safety | SAFE-001 | report پایه |

خارج از دامنه: join/invite (R4)، پرداخت (R5)، check-in (R6)، search واقعی (R3).

## ۳. تصمیم‌های معماری (ثبت‌شده)

| # | تصمیم | چرا |
|---|---|---|
| R2-D1 | **Publish flow دو مرحله‌ای:** `public → pending_review`، `private → published` مستقیم | D11 تأییدشده: پلن عمومی نیازمند بازبینی تحریریه است؛ خصوصی نه. `Plan.canPublishDirectly()` همین را می‌گوید. |
| R2-D2 | **RC9 idempotency از طریق atomic conditional UPDATE:** `UPDATE plan SET status='published', published_at=now() WHERE id=? AND status='draft'` — ردیف صفر = تکراری، نه خطا | بدون جدول idempotency اضافه؛ DB خودش داور است؛ audit trigger روی تغییر status فعال است. |
| R2-D3 | **`published_at` به جدول plan اضافه می‌شود** (nullable timestamptz) | state machine §1: `published_at` در گذار publish ثبت می‌شود. |
| R2-D4 | **نقش‌ها ساده:** `user.role` (`user`/`curator`/`admin`) + `plan.host_id` — بدون جدول نقش جدا برای R2 | permission matrix فقط Host/Co-host/Curator/Admin را برای R2 لازم دارد؛ co-host با grant در R6. |
| R2-D5 | **Report پایه:** جدول `report` (reporter, plan_id, reason, status) + endpoint درخواستی | SAFE-001 فقط ثبت گزارش می‌خواهد؛ moderation queue در R6. |
| R2-D6 | **ویزارد ۸ مرحله‌ای blueprint در ۵ گام UI جمع می‌شود** (جهان/عنوان → جزئیات → زمان/مکان → ظرفیت/قیمت → بازبینی) | ۸ گام در موبایل سنگین است؛ هر گام UI چند فیلد مرتبط را می‌گیرد؛ دادهٔ ارسالی همان اسکیمای کامل است. |
| R2-D7 | **Dev-store موازی با DB** حفظ می‌شود (بدون DB محلی، UI قابل demo بماند) | مالک بدون Postgres محلی کار می‌کند؛ production همیشه DB. |

## ۴. Schema changes (migration `0003_r2_publish`)

```sql
-- 1. published_at
ALTER TABLE plan ADD COLUMN published_at timestamptz;

-- 2. user role
ALTER TABLE "user" ADD COLUMN role text NOT NULL DEFAULT 'user';
ALTER TABLE "user" ADD CONSTRAINT user_role_chk CHECK (role IN ('user','curator','admin'));

-- 3. report table (SAFE-001)
CREATE TABLE report (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid REFERENCES "user"(id),
  plan_id uuid NOT NULL REFERENCES plan(id) ON DELETE CASCADE,
  reason text NOT NULL,
  details text,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 4. plan_location/plan_stop/price_tier already exist from 0001 — R2 wires them into use-cases.
```

## ۵. Use-cases (packages/core/src/plan/)

| Use-case | ورودی | رفتار |
|---|---|---|
| `updateDraftPlan` | id, patch (title/desc/world/axes/capacity/schedule/location) | فقط host و فقط در `draft`؛ validation مثل create |
| `publishPlan` | id, actorId | atomic conditional update؛ public→pending_review، private→published؛ RC9-safe |
| `cancelPlan` | id, actorId | host/admin؛ published→cancelled با اطلاع (R2: بدون اعضا، فقط وضعیت) |
| `getHostDashboard` | hostId | آمار پلن‌ها + آخرین گزارش‌ها (برای admin/curator) |
| `createReport` | planId, reason, details, reporterId? | ثبت گزارش؛ rate-limit پایه |

## ۶. API surface (apps/web/src/app/api/)

| Route | Method | Auth | رفتار |
|---|---|---|---|
| `/api/plans` | POST | user | create draft (موجود) |
| `/api/plans/[id]` | GET | public(public plan)/host | detail (موجود، گسترش یافته) |
| `/api/plans/[id]` | PATCH | host | update draft |
| `/api/plans/[id]/publish` | POST | host | publish (RC9-safe) |
| `/api/plans/[id]/cancel` | POST | host/admin | cancel |
| `/api/reports` | POST | user (یا guest+rate-limit) | ثبت گزارش |

## ۷. Frontend (طبق DESIGN.md)

- **ویزارد `/plans/new`** → ۵ گام: جهان/عنوان → جزئیات → زمان/مکان → ظرفیت/قیمت → بازبینی.
  فیلدهای جدید: تاریخ شروع (Jalali-friendly input)، مدت، نام مکان، باند آدرس، ظرفیت.
- **`/plans/[id]`** → دکمهٔ «انتشار» برای host در وضعیت draft (private→published، public→pending_review
  با توضیح صادقانه)؛ badge وضعیت؛ لغو انتشار.
- **`/plans/[id]/manage`** → داشبورد میزبان پایه: وضعیت، ظرفیت، لینک اشتراک، گزارش‌ها (خالی).
- **Report** → دکمهٔ «گزارش تخلف» در detail (برای همه) → فرم ساده reason.

## ۸. Test plan

| تست | چه چیزی را اثبات می‌کند |
|---|---|
| 12-combination matrix (unit/integration) | هر ترکیب visibility×price×join معتبر ساخته می‌شود؛ CTA مطابق price |
| RC9 double-submit publish (integration) | دو publish هم‌زمان → یک published_at، یک ردیف audit |
| Private-not-in-search (integration) | private plan در کوئری discovery نیست |
| Publish flow (integration) | public→pending_review؛ private→published؛ published_at ثبت |
| Authz (unit) | non-host نمی‌تواند update/publish/cancel کند |
| Paid-stays-draft (unit) | publish روی paid → خطای صریح «تا R5» |
| Report (unit) | ثبت گزارش با reason الزامی |

## ۹. ترتیب ساخت

1. Migration `0003_r2_publish` + schema types.
2. Use-cases + unit tests.
3. API routes + authz.
4. Frontend (wizard, detail, manage, report).
5. Integration tests (در CI با Postgres؛ محلی skip).
6. R2-ACCEPTANCE.md + demo.

## ۱۰. ریسک‌ها

| ریسک | کاهش |
|---|---|
| Dev-store با DB واگرا شود | هر use-case هر دو مسیر را با همان شکل ورودی/خروجی پیاده می‌کند |
| pending_review بدون curator واقعی گیر کند | R2 فقط وضعیت را ثبت می‌کند؛ صف بازبینی R6 است؛ copy صادقانه در UI |
| مایگریشن روی DB محلی اجرا نشود | مثل R1: تولید با drizzle-kit، اعتبارسنجی استاتیک، اجرا در CI |
