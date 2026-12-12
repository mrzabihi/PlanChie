# #30 — گردش بررسی محتوا + سوپرادمین (Scope)

> وضعیت: پیش‌نویس scope — منتظر تأیید مالک روی ۳ تصمیم (پایین).
> مرجع: `PlanChie-Delivery-V2.md` §4 «محتوا + سوپرادمین». غیرقابل‌نقض‌ها: #5 (بدون دادهٔ جعلی)، #7 (حریم خصوصی).

## ۱. وضعیت فعلی (audit)

- **اسکیما** (`packages/db/src/schema/plan.ts` + `_shared.ts`): `PLAN_STATUSES` همین حالا دارد:
  `draft, pending_review, published, rejected, full, in_progress, completed, cancelled, archived`.
  پس «پیش‌نویس اولیه»، «در انتظار بررسی»، «منتشرشده»، «بایگانی» از قبل هست؛ **فقط «نیازمند اصلاح» و «تأییدشده» کم است**.
- **گیت تحریریه** (`publish-plan.usecase.ts`): پلن عمومی هنگام publish → `pending_review`؛ خصوصی → مستقیم `published`. درست است و دست نمی‌خورد.
- **read-path مصرف‌کننده** درست است: ایندکس `plan_public_published_idx` و `devListPublishedPublic` فقط `status='published'` را می‌دهند. یعنی «پلن بررسی‌نشده هرگز در production دیده نشود» از قبل برقرار است.
- **ادمین موجود**: پنل‌های categories/banners/featured (`admin/content`)، discovery، channels، passport، invitations، reports، magazine، operations. **صف بررسی پلن وجود ندارد** — این شکاف اصلی #30 است.
- **curator scope**: `user.role ∈ {user, curator, admin}` یک رشتهٔ ساده است؛ فیلد «دسته/خدمات» برای محدودکردن حوزهٔ بررسی curator وجود ندارد (همان شکاف SE01).

## ۲. تغییر اسکیما (migration — فقط افزودنی)

`PLAN_STATUSES` دو مقدار جدید بگیرد:

| وضعیت | FA | نقش در گردش |
|---|---|---|
| `draft` | پیش‌نویس اولیه | موجود |
| `pending_review` | در انتظار بررسی | موجود |
| `needs_revision` | نیازمند اصلاح | **جدید** |
| `approved` | تأییدشده | **جدید** |
| `published` | منتشرشده | موجود |
| `rejected` | ردشده | موجود (بن‌بست، جدا از «نیازمند اصلاح») |
| `archived` | بایگانی | موجود |

به‌علاوه برای بستن SE01: `user.review_worlds text[]` (nullable) — curator با NULL همه‌چیز را می‌بیند، وگرنه فقط پلن‌هایی که `world ∈ review_worlds`.

**⚠ یافتهٔ قید:** افزودن انتقال «بایگانی» (published → archived) با قید موجود `plan_published_at_chk` ناسازگار است — آن قید می‌گوید `publishedAt IS NOT NULL` فقط برای `published/full/in_progress/completed`. بایگانیِ یک پلنِ منتشرشده `publishedAt` را نگه می‌دارد ولی در مجموعه نیست → نقض قید. این قید باید بازنویسی شود (به مجموعهٔ «پس از انتشار» `archived` اضافه شود؛ و تکلیف `cancelled`ِ پیش‌از-انتشار روشن شود).

## ۳. ماشین حالت + مجوزها

```
draft ──host publish (عمومی)──▶ pending_review
pending_review ──curator approve──▶ approved
pending_review ──curator نیازمند اصلاح + یادداشت──▶ needs_revision
pending_review ──curator reject──▶ rejected
needs_revision ──host ارسال مجدد──▶ pending_review
approved ──host یا admin publish──▶ published  (publishedAt = now)
published ──host یا admin archive──▶ archived
```

- مجوزها: `curator`/`admin` فقط عملیات `approve`/`needs_revision`/`reject` را می‌کنند. `publish` (از approved) و `archive` را hostِ خود پلن یا admin. AI هرگز این وضعیت‌ها را تغییر نمی‌دهد (غیرقابل‌نقض #10).
- هر انتقال، `updatedAt` و برای `publish`، `publishedAt` را اتمیک set می‌کند (الگوی RC9 مثل `publish-plan`).

## ۴. read-path مصرف‌کننده (تقریباً بدون تغییر)

- Discovery/home: همین الان فقط `published`. ✅ بدون تغییر.
- **بسط گارد SE01** در `plans/[id]/page.tsx`: «منتشرنشده» = `{draft, pending_review, needs_revision, approved, rejected, archived}` → برای غیر-host فقط پیام خصوصی/ناموجود. (امروز فقط `draft|pending_review` را می‌گیرد؛ باید کامل شود.)
- برچسب «نمونه/نمایشی/Mock» از UI مصرف‌کننده **فقط پس از وجود محتوای واقعیِ تأییدشده** حذف شود — حذفِ زودهنگام، دادهٔ جعلیِ دمو را «واقعی» جلوه می‌دهد (نقض #5). برچسب‌های صادقانهٔ ادمین («نمونه/توسعه») می‌مانند.

## ۵. سطح ادمین (جدید)

- use-case جدید `reviewPlan(id, action, note, ctx)` در core (با dev-store و مسیر DB) + route `/api/admin/review/[id]`.
- صفحهٔ جدید `admin/review`: صف `pending_review` (فیلترشده با `review_worlds`ِ curator)، با عنوان/جهان/تگ/توضیح/مکان + دکمه‌های «تأیید»، «نیازمند اصلاح» (با یادداشت)، «رد». یادداشتِ curator برای host نمایش داده می‌شود.
- `requireUser` باید `role` و `reviewWorlds` را در `CurrentUser` بیاورد.

## ۶. استراتژی seed (بلوکهٔ صادقانه)

غیرقابل‌نقض #5: **هیچ دادهٔ جعلی**. «۱۰۰۰ پلن متنوع» باید تجربه‌های واقعی تهران با `source + checked_at + confidence + recheck_due` باشند. من نمی‌توانم ۱۰۰۰ مکان واقعی را از هوا اختراع کنم. پیشنهاد دوقسمتی:

- **A (کد — الان):** اسکیما + گردش + صف ادمین + seed-loader (خواندن از JSON/CSV واقعی) + یک seed کوچکِ صادقانه از چندده مکان واقعیِ شناخته‌شدهٔ تهران (با source/checked_at/confidence). این بخش قابل‌تست و آماده است.
- **B (محتوا — نیازمند منبع):** بدنهٔ ۱۰۰۰تایی — نیازمند منبع دادهٔ واقعی (فهرست مالک، دیتاست مجاز مکان‌ها، یا پاسِ curation). این عملیات محتوایی است، نه کد.

## ۷. فایل‌های درگیر

- `packages/db/src/schema/_shared.ts` (enum) + `identity.ts` (`review_worlds`) + migration
- `packages/core/src/plan/review-plan.usecase.ts` (جدید) + `dev-store.ts` + `index.ts`
- `apps/web/src/app/api/admin/review/[id]/route.ts` (جدید)
- `apps/web/src/app/(product)/admin/review/{page,review-admin}.tsx` (جدید)
- `apps/web/src/lib/auth/current-user.ts` (role + reviewWorlds)
- `apps/web/src/app/(product)/plans/[id]/page.tsx` (بسط گارد SE01 + STATUS_LABEL)
- تست‌ها: ماشین حالت، مجوز، نشت read-path، scope‌کردن curator

## ۸. تصمیم‌هایی که باید تأیید کنی (پیشنهاد من ذکر شده)

- **D1 — چه کسی از `approved` به `published` می‌برد؟** پیشنهاد: hostِ خود پلن یا admin (تأیید ≠ انتشار؛ «تأییدشده» یعنی محتوا پاس شده ولی هنوز live نیست). جایگزین: تأیید curator مستقیماً منتشر کند.
- **D2 — منبع ۱۰۰۰ پلن؟** پیشنهاد: الان بخش A (کد + seed کوچک واقعی) را انجام دهم؛ ۱۰۰۰تایی وقتی منبع واقعی را بدهی/تأیید کنی به‌صورت ingestion جدا بیاید. جایگزین: منبع مشخصی معرفی کنی.
- **D3 — مدل دستهٔ curator؟** پیشنهاد: `user.review_worlds text[]` (ساده، با NULL=همه). جایگزین: جدول `curator_assignment` جدا.
- **D4 (جزئی) — `cancelled` پیش‌از-انتشار؟** پیشنهاد: لغوِ پیش‌نویس = `deletedAt` (حذف نرم)؛ `cancelled` فقط برای پلنِ منتشرشده. این قید `plan_published_at_chk` را ساده و درست می‌کند.

---

**اگر D1–D4 را «طبق پیشنهاد» تأیید کنی، بخش A را شروع می‌کنم** (اسکیما → use-case → route → صف ادمین → بسط گارد → تست + تایپ‌چک)، بدون commit/push.

---

## ۹. وضعیت اجرا (Part A — بسته‌شده ۲۰۲۶-۱۲-۰۸)

بخش A کامل پیاده‌سازی و سبز است (طبق تأیید «طبق پیشنهادت برو جلو»):

- **Core:** `reviewPlan` (approve / request_revision / reject) + `archivePlan` + `listPlanReviewQueue` + `ReviewQueueItem.description: string | null`.
- **Web:** `admin/review` صف ادمین (`review-admin.tsx` + `review.css`)، route `POST /api/admin/review/[id]`، route `POST /api/plans/[id]/archive`، بسط گارد SE01 در `plans/[id]/page.tsx` (STATUS_LABEL برای `needs_revision/approved/rejected/archived`، بنر reviewNote/rejected، `PlanHostActions` برای host/admin)، و `plan-actions.tsx` (انتشار نهایی از `approved`، بایگانی از `published`).
- **تست:** `review-workflow.test.ts` — ۱۵ تست (ماشین حالت، مجوز، scope کردن curator، approved→published، archive، صف + نشت read-path).
- **وضعیت:** core typecheck ✓، web typecheck ✓، vitest full-suite 483 passing ✓.

**Part B (۱۰۰۰ پلن واقعی + حذف برچسب Mock از UI مصرف‌کننده) باز می‌ماند** — نیازمند منبع دادهٔ واقعی + مدل provenance (`source/checked_at/confidence/recheck_due` روی اسکیمای plan که هنوز وجود ندارد). عملیات محتوایی است، نه کد.

**تصمیم مالک (۲۰۲۶-۱۲-۰۸):** منبع دادهٔ واقعی فعلاً موجود نیست؛ Part B به فازهای بعد موکول شد — «وقتی ادمین‌پنل آماده شد جلو می‌رویم». کد provenance/demo-flag از قبل در `discovery/types.ts` و `content/types.ts` هست (دادهٔ demo خودکار برچسب «نمونه» می‌گیرد)، پس حذف برچسب با ورود دادهٔ واقعی خودکار انجام می‌شود. این تنها بازماندهٔ این تسک بود و حالا defer شده است.
