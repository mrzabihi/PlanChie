# CIMO — فاز ۰: معماری، ماتریس دسترسی، ماشین‌حالت‌ها، نقشهٔ Migration

> مرجع دستور: `PlanChie-CIMO-Channels-Tickets.md` (۱۶ بخش). این سند خروجی فاز ۰ است
> (اولویت P0: «تحلیل پروژه و JTBD»): ممیزی وضعیت موجود، مدل دادهٔ هدف، ماتریس
> دسترسی، ماشین‌حالت‌ها و نقشهٔ migration. با هر فاز CD به‌روز می‌شود.

---

## ۱. ممیزی وضعیت موجود (Gap Analysis)

### ۱.۱ آنچه هست (Plan-centric)

| موجودیت | فایل | نکته |
|---|---|---|
| `plan` (۷ محور + timing + scope) | `schema/plan.ts` | موجودیت مرکزی؛ `starts_at/ends_at` مستقیماً روی plan |
| `plan_membership`, `invitation`, `invite_session` | `schema/membership.ts` | همگی `plan_id`-scoped |
| `order`, `payment`, `ticket` | `schema/commerce.ts` | `plan_id`/`membership_id`-scoped |
| `plan_location`, `place`, `plan_stop`, `price_tier`, `report` | `schema/plan.ts` | |
| `user`, `session`, `otp_challenge`, `user_preference` | `schema/identity.ts` | `display_name` هست، `handle` یکتا نیست |
| `magazine_*` | `schema/magazine.ts` | مجله |

### ۱.۲ شکاف‌ها نسبت به CIMO

1. **Channel وجود ندارد** — «کانال رفقای پنجشنبه» به‌عنوان موجودیت پایدار (جمع/برگزارکننده) مدل نشده؛ فقط `plan.scope ∈ {self,group,community,tribe}` اشارهٔ غیررابطه‌ای دارد.
2. **Occurrence وجود ندارد** — نوبت برگزاری از Plan (قالب) جدا نیست؛ زمان روی خود plan است، پس «یک پلن با چند نوبت» ممکن نیست.
3. **@handle یکتا** ندارد (هویت‌های جستجوپذیر).
4. **channel_member / channel_join_request** نداریم (عضویت کانال ≠ عضویت پلن).
5. **view_key / view_grant** نداریم — کلید ۶رقمی مشاهدهٔ دعوت.
6. **DisclosurePolicy** نداریم — افشای زمان‌بندی‌شدهٔ عنوان/کاور/تاریخ/ساعت/آدرس/لینک.
7. **check_in** نداریم — فقط `membership.status='checked_in'`؛ جدول اسکن با dedup وجود ندارد.
8. **device_subscription** (پوش) نداریم.
9. **جست‌وجوی فازی** (pg_trgm / نرمال‌سازی نیم‌فاصله/عربی) ست نشده.
10. **QR شخصی ورود** (Ed25519 signed credential) در `ticket` هست ولی `check_in` برای dedup نیست.

---

## ۲. مدل دادهٔ هدف

```
Channel (کانال) 1 ──< Plan (پلن/قالب) 1 ──< Occurrence (نوبت) 1 ──< Order/Payment
     │                    │                        │
     └─< ChannelMember    └─< PlanJoinRequest      └─< Ticket ──< CheckIn
                                  │                        └─< DisclosureRelease
                                  └─< ViewKey/ViewGrant
```

### ۲.۱ Channel
- `id`, `ownerId → user`, `handle` (slug یکتا، از `@`)، `name`, `description`, `visibility` (`public | private | secret`), `joinPolicy` (`open | approval | invite_only`), `status`, timestamps, `deletedAt`.

### ۲.۲ ChannelMember
- `channelId`, `userId`, `role` (`owner | admin | member`), `status` (`active | invited | banned | left`), `joinedAt`.
- Invariant: یک owner حداقل؛ عضویت فعال یکتا (partial unique).

### ۲.۳ Plan (تغییر حداقلی)
- افزودن `channelId → channel` (nullable — پلن شخصی بدون کانال هم مجاز).
- زمان‌ها از Plan به Occurrence منتقل می‌شوند (Plan می‌ماند «قالب»).

### ۲.۴ Occurrence
- `id`, `planId → plan`, `startsAt`, `endsAt`, `timezone`, `capacity`, `seatsTaken`, `status` (`draft | published | cancelled | completed | in_progress | full`), `disclosurePolicyId`.

### ۲.۵ PlanJoinRequest / Admission
- `id`, `occurrenceId`, `userId`, `status` (`requested | approved | rejected | withdrawn`), `role`, timestamps. ظرفیت روی occurrence.

### ۲.۶ ViewKey / ViewGrant
- `viewKey`: `planId`, `keyHash` (۶رقمی + salt, هش‌شده), `maxUses`, `usesCount`, `expiresAt`.
- `viewGrant`: `viewKeyId`, `userId`, `revealedAt`.

### ۲.۷ DisclosurePolicy / DisclosureRelease
- Policy: برای هر فیلد (`title, cover, date, exact_time, exact_address, meeting_link, qr`) یک `revealRule` (فوری | قبل از شروع با دلتا | پس از تأیید | پس از پرداخت).
- Release: محاسبهٔ `visible_at` و اِعمال در DTO (نه در دیتابیس — هیچ فیلدی نباید raw لو برود).

### ۲.۸ Ticket / CheckIn (تغییر)
- `ticket.occurrenceId` (به‌جای `membershipId` تنها)؛ credential امضاشدهٔ Ed25519؛ `check_in` جدول مستقل با `uniqueIndex(ticketId)` برای جلوگیری از ورود تکراری.

---

## ۳. ماتریس دسترسی (Permission Matrix)

| عمل | مهمان | عضو کانال | عضو پلن (approve) | میزبان/owner | ادمین |
|---|---|---|---|---|---|
| دیدن کانال public | ✅ | ✅ | ✅ | ✅ | ✅ |
| دیدن کانال private/secret | ❌ (مگر با view_key) | ✅ | ✅ | ✅ | ✅ |
| درخواست عضویت کانال | در صورت open | — | — | — | ✅ |
| دیدن Plan public | ✅ | ✅ | ✅ | ✅ | ✅ |
| دیدن Plan private | ❌ (view_key) | ✅ | ✅ | ✅ | ✅ |
| درخواست شرکت در Occurrence | open ✅ / approval ⏳ | ✅ | — | ✅ | ✅ |
| دیدن آدرس دقیق | طبق DisclosurePolicy | طبق DisclosurePolicy | پس از تأیید/پرداخت | ✅ | ✅ |
| صدور بلیت | ❌ | ❌ | پس از پرداخت/تأیید | ✅ | ✅ |
| اسکن QR ورود | ❌ | ❌ | ❌ | ✅ (اسکنر) | ✅ |
| افشای اطلاعات زودتر از موعد | ❌ | ❌ | ❌ | ❌ | ✅ (log) |

اصل: **هیچ اطلاعات مخفی نباید از مسیر نقشه/تقویم/جست‌وجو/پیش‌نمایش لینک لو برود** — فیلتر در read-model، نه فقط در UI.

---

## ۴. ماشین‌حالت‌ها (State Machines)

### ۴.۱ عضویت کانال
`invited → requested → approved → active → banned/left`

### ۴.۲ پذیرش Occurrence
`requested → approved → confirmed → checked_in → attended | no_show`
با `cancelled | rejected | withdrawn | expired` در هر مرحلهٔ پیش از ورود.

### ۴.۳ Order/Payment
`created → held → awaiting_payment → paid → fulfilled`
`held → expired | cancelled`؛ `paid → refunded | partially_refunded`؛ `awaiting_payment → reconciliation_required` (پرداخت نامشخص، فقط با تأیید سرور).

### ۴.۴ Ticket/CheckIn
`issued → (scan) → checked_in` — اسکن تکراری block می‌شود (unique ticketId).

### ۴.۵ Disclosure
`hidden → revealed` (بر اساس revealRule؛ غیرقابل برگشت؛ در log ثبت می‌شود).

---

## ۵. نقشهٔ Migration (ادامهٔ 0007)

| Migration | محتوا | فاز |
|---|---|---|
| `0008_channel.sql` | `channel`, `channel_member`, `user.handle` + نرمال‌سازی slug | CD-01 |
| `0009_occurrence.sql` | `occurrence`, انتقال زمان/ظرفیت از plan، `plan.channel_id` | CD-02 |
| `0010_join_request.sql` | `plan_join_request` + ظرفیت روی occurrence | CD-02 |
| `0011_view_key.sql` | `view_key`, `view_grant` | CD-03 |
| `0012_disclosure.sql` | `disclosure_policy`, `disclosure_release` | CD-03 |
| `0013_ticket_checkin.sql` | `ticket.occurrence_id`, `check_in` (dedup) | CD-04 |
| `0014_order_occurrence.sql` | `order.occurrence_id` (سفارش نوبت‌محور) | CD-05 |
| `0015_search.sql` | `pg_trgm`, ستون‌های normal, `device_subscription` | CD-06 |

> Disciplina: idempotent SQL، journaled (`_journal.json`)، extensions اول، invariants آخر.
> Local PG موجود نیست؛ migrations فقط statically verify می‌شوند و در CI اجرا می‌شوند.

---

## ۶. مرز سرویس‌ها (دوازده‌گانهٔ CIMO، فشرده)

Identity & Profiles · Channels · Plans & Occurrences · Access & Invitations ·
Admissions · Orders & Payments · Tickets & Check-in · Disclosure & Scheduler ·
Notifications · Search & Discovery · Operations · Audit (Operations+Audit ادغام‌پذیر).

هر سرویس یک slice در `packages/core/src/` با usecase خالص + تست؛ زیرساخت ساده و modular monolith (بدون microservice).

---

_آخرین به‌روزرسانی: ۲۰۲۶-۱۲-۰۶ — فاز ۰ (CD-00)؛ CD-01/02/03 پیاده‌سازی شد (0008..0012)._
