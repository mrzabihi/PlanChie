# ۰۵ — گزارش T01 تا T14 (دستور `PlanChie_SIMO_Admin_CRUD_Home_Wheel_FA.txt`)

> تاریخ: ۲۰۲۶-۱۲-۳۰ · شاخه: `feat/discovery-p0` · HEAD: `0dd47bc`
> این شماره‌گذاری T01–T14 مربوط به دستور ادمین/گردونه است و با T01–T08 سند
> `docs/discovery/surprise-wheel.md` (شماره‌گذاری دستور گردونه) یکی نیست.
> هیچ موردی که واقعاً اجرا نشده «موفق» ثبت نشده است.

## خلاصه

| شناسه | موضوع | وضعیت | شاهد اصلی |
|---|---|---|---|
| T01 | پنج شناسهٔ یکتا، idempotency، حل اختلاف با شناسه | **جزئی** | `fixture-import.test.ts` (۱۲ تست) + dry-run زنده |
| T02 | ویرایش در ادمین، ماندگاری پس از refresh/restart/seed | **جزئی** | `plan-admin.usecase.test.ts` + `fixture-import.test.ts` |
| T03 | حذف، ناپدیدشدن از همه‌جا، عدم بازگشت با seed، بازیابی | **جزئی** | `fixture-import.test.ts` + `plan-admin.usecase.test.ts` |
| T04 | پنج حالت متمایز + دکمهٔ «ساخت اولین پلن» | **جزئی** | `plans/page.tsx` + `plans-client.tsx` + `states.tsx` |
| T05 | ساخت کاربر → مالک گروه → پلن → ارسال → تأیید → بازکردن | **مسدود (جزئی)** | `create-from-admin.usecase.test.ts` + `e2e-admin-create.mjs` |
| T06 | پلن پولی، گروه عضویت پولی، پلن خصوصی از پنل | **مسدود (جزئی)** | `plan-form-dialog.tsx` + `create-group-dialog.tsx` |
| T07 | انطباق دکمهٔ ساخت و مجوز سرور با نقش‌ها | **موفق** | `users-permissions.test.ts` + `e2e-admin-create.mjs` ۱۸/۱۸ |
| T08 | هم‌زمانی، دوبار ارسال، حذف وابسته، شکست DB | **موفق (هسته)** | `plan-admin.usecase.test.ts` + `create-from-admin.usecase.test.ts` |
| T09 | گردونه در /home و /discover، بدون حرکت خودکار، انتقال ۲ ثانیه | **موفق (هسته)** | `surprise-wheel/usecase.test.ts` + `surprise-wheel.tsx` |
| T10 | ۴۹۹۹ms بدون نتیجه، ۵۰۰۰ms توقف، ۸ ثانیه انتظار، reduced motion | **موفق** | `usecase.test.ts` + `spins/route.test.ts` |
| T11 | صفر/یک/هفت/دوازده/بیش از صد گزینه، تغییر طرح ۸↔۱۲، پیش‌نمایش | **موفق** | `usecase.test.ts` (۶ تست) |
| T12 | وزن‌های ۳،۱،۱ → ۶۰/۲۰/۲۰، ۵۰ درخواست هم‌زمان، سهم هدیه صفر | **موفق** | `usecase.test.ts` (۳ تست) |
| T13 | تصاویر ۳۲۰/۳۹۰/۷۶۸/۱۲۸۰/۱۴۴۰ + زوم ۲۰۰٪ + فریم‌های چرخش | **موفق** | `docs/discovery/t13-visual-review.md` + `screenshots/t13/` |
| T14 | تغییر تنظیم ادمین در دو محل، بایگانی پلن اولویت‌دار، انتساب گزارش | **موفق** | `usecase.test.ts` (۳ تست) |

## T01 — پنج شناسهٔ یکتا و idempotency

**الزام:** سه fixture قدیمی + دو پلن واقعی جدا + یک مورد مشترک میان دو منبع
→ پنج شناسهٔ یکتا. dry-run و اجرای دوباره رکورد تکراری نسازند. اختلاف بر اساس
شناسه نه عنوان.

**آنچه واقعاً اجرا شد:**

- dry-run زنده روی `:3000` → ۱۸ ردیف (۱۲ پلن + ۶ گروه)، همه `matched`،
  `new: 0` (`docs/admin/dryrun-live.json`).
- `apply` و سپس dry-run دوباره → همان ۱۸ ردیف، `new: 0`، تعداد ثابت
  (`docs/admin/dryrun-apply.json`).
- تست `uses a stable env:source:externalId key, never the title` — کلید از
  عنوان ساخته نمی‌شود.
- تست `creates plans + groups and is idempotent on re-run`.

**آنچه اجرا نشد (مانع):** سناریوی دقیق «سه fixture قدیمی + دو پلن واقعی جدا +
یک مورد مشترک میان دو منبع → پنج شناسهٔ یکتا» به‌صورت یک تست جداگانه وجود
ندارد. `fixture-import.test.ts` فقط دو منبع (پلن و گروه) را با `externalId`
متفاوت می‌سازد و مورد «مشترک میان دو منبع» را صریح تست نمی‌کند.

**کار باقی‌مانده:** افزودن یک تست در `fixture-import.test.ts` که دو منبع با
یک `externalId` مشترک را وارد کند و بررسی کند تعداد شناسه‌های یکتا پنج است.

## T02 — ویرایش در ادمین و ماندگاری

**الزام:** ویرایش یک نمونه در ادمین؛ پس از refresh، restart و seed باقی بماند؛
نمایش همان شناسه در خانه، کشف، نقشه و جزئیات درست باشد.

**آنچه واقعاً اجرا شد:**

- تست `marks the plan admin-edited so a re-import will not overwrite it` —
  ویرایش مدیر `adminEditedAt` را ثبت می‌کند.
- تست `treats an admin-edited record as a conflict and never overwrites it` —
  seed دوباره رکورد ویرایش‌شده را `conflict` می‌بیند و بازنویسی نمی‌کند.
- تست `discovery reads the imported store rows, not a hardcoded array` —
  کشف از همان ردیف‌های واردشده می‌خواند.
- `plan-admin.usecase.test.ts`: `updates when the expected version matches and
  bumps the version` و `returns a 409 conflict on a stale version`.

**مانع:** «restart» سرور :۳۰۰۰ انبار dev درون‌حافظه را پاک می‌کند (این علت
اثبات‌شدهٔ اختلاف «پنل صفر پلن» بود). ماندگاری پس از restart فقط از طریق فایل
persist (`.planchie-plan-dev.json`) و در حالت dev ممکن است؛ تست خودکار
restart وجود ندارد. نمایش «همان شناسه» در نقشه و جزئیات به‌صورت تست
مرورگر تأیید نشده (MCP مرورگر این نشست در دسترس نبود).

**کار باقی‌مانده:** تست E2E مرورگر برای ویرایش → refresh → restart → seed و
بررسی شناسه در چهار سطح.

## T03 — حذف، ناپدیدشدن، عدم بازگشت، بازیابی

**الزام:** حذف نمونه؛ در جست‌وجو، لینک مستقیم، نقشه و eligibility گردونه دیده
نشود؛ seed دوباره آن را برنگرداند؛ از سطل زباله بازیابی شود و فقط پس از
شرایط انتشار دوباره ظاهر شود.

**آنچه واقعاً اجرا شد:**

- تست `skips a soft-deleted record forever (tombstone survives re-seed)`.
- تست `an admin tombstone removes the plan from discovery immediately`.
- `plan-admin.usecase.test.ts`: `soft-deletes to the trash and restores as a
  draft (never auto-published)` — بازیابی هرگز خودکار منتشر نمی‌کند.
- `surprise-wheel/usecase.test.ts`: `never returns a finished plan` و
  `hides a group deleted between start and reveal and allows at most one
  replacement` — eligibility گردونه رکورد حذف‌شده را برنمی‌گرداند.

**مانع:** بررسی «لینک مستقیم» و «نقشه» به‌صورت تست مرورگر اجرا نشد.

**کار باقی‌مانده:** تست E2E برای لینک مستقیم و نقشه پس از حذف.

## T04 — پنج حالت متمایز و دکمهٔ «ساخت اولین پلن»

**الزام:** با دیتابیس خالی، فیلتر بدون نتیجه، خطای ۴۰۳ و ۵۰۰ و قطع شبکه پنج
حالت متمایز؛ دکمهٔ «ساخت اولین پلن» واقعاً فرم را باز کند.

**آنچه واقعاً اجرا شد (کد):**

- حالت خالی: `plans/page.tsx` → `EmptyState` با عنوان «هنوز پلنی ثبت نشده» و
  `action={<PlansHeaderActions variant="empty" />}` که دکمهٔ «ساخت اولین پلن»
  را رندر می‌کند و `PlanFormDialog mode="create"` را باز می‌کند.
- فیلتر بدون نتیجه: `plans-client.tsx` → «پلنی با این شرایط پیدا نشد» +
  «پاک کردن فیلترها».
- خطای دریافت: `plans/page.tsx` → `Notice tone="warn"` با `result.message_fa`.
- خطای ۴۰۳: `requirePermission` در `lib/admin/guard.ts` (مسیر بدون مجوز).
- قطع شبکه: `plan-form-dialog.tsx` → «ارتباط با سرور برقرار نشد».

**مانع:** این پنج حالت به‌صورت تست خودکار یا تست مرورگر اجرا نشدند؛ فقط
وجود کد و متن‌ها بررسی شد. MCP مرورگر در این نشست timeout داد.

**کار باقی‌مانده:** تست E2E برای هر پنج حالت و کلیک واقعی روی «ساخت اولین پلن».

## T05 — زنجیرهٔ کامل ساخت تا بازکردن در محصول

**الزام:** مدیر کاربر آزمایشی بسازد، همان فرد مالک گروه شود، برای گروه پلن با
کاور و سانس بسازد، ارسال کند، مدیر مجاز دیگری تأیید کند و کاربر پلن را باز
کند. هر مرحله از API و دیتابیس تست تأیید شود.

**آنچه واقعاً اجرا شد:**

- `scripts/e2e-admin-create.mjs` ۱۸/۱۸: ساخت کاربر، گروه، جلسه، دعوت‌نامه از
  مسیر سرویس‌توکن + ۴۰۳/۴۲۲/۴۰۹/۴۰۴ + replay.
- `create-from-admin.usecase.test.ts` ۲۲ تست: ساخت کاربر با شناسهٔ نرمال‌شده،
  ساخت گروه با handle نرمال‌شده، ساخت دعوت‌نامه برای پلن موجود، زمان‌بندی جلسه.
- `plan-admin.usecase.test.ts`: `creates a draft with version 1 and provenance
  defaults` — ساخت پلن از پنل به‌صورت `draft`.

**مانع (صریح):**

1. **مالک گروه:** `adminCreateGroup` مالک را همیشه `ctx.adminId` (مدیر
   سازنده) قرار می‌دهد؛ انتخاب «همان کاربر آزمایشی» به‌عنوان مالک در فرم ساخت
   گروه وجود ندارد (`create-group-dialog.tsx` فیلد مالک ندارد). تغییر مالک
   بعدی از طریق `devUpdateChannel` ممکن است اما در UI سیم‌کشی نشده.
2. **کاور و سانس در فرم ساخت پلن:** `plan-form-dialog.tsx` فیلد کاور/گالری
   ندارد؛ فقط عنوان، توضیح، دنیا، نمایش، قیمت، ظرفیت، مبلغ، شروع.
3. **ارسال برای بررسی و تأیید دوم:** مسیر `publish-plan.usecase.ts` وجود دارد
   (`public → pending_review`) اما دکمهٔ «ارسال برای بررسی» در فرم ساخت پلن
   پنل سیم‌کشی نشده و تست زنجیرهٔ «مدیر دوم تأیید کند» وجود ندارد.
4. **بازکردن توسط کاربر در محصول:** تست مرورگر اجرا نشد.

**کار باقی‌مانده:** افزودن فیلد مالک به فرم گروه، کاور/سانس به فرم پلن، دکمهٔ
ارسال برای بررسی، و تست E2E زنجیرهٔ کامل.

## T06 — پلن پولی، گروه عضویت پولی، پلن خصوصی

**الزام:** ساخت مستقیم از پنل؛ تعرفه و مجموع مبلغ با فرم عمومی یکی باشد؛ مورد
خصوصی در نتایج عمومی دیده نشود.

**آنچه واقعاً اجرا شد:**

- `plan-form-dialog.tsx` فیلدهای `priceModel` (رایگان/پولی)، `amount`،
  `visibility` (عمومی/خصوصی) دارد و به `POST /api/plans/commands` با
  `action: "create"` می‌فرستد.
- `surprise-wheel/usecase.test.ts`: `never returns a private plan even with the
  highest priority` — پلن خصوصی هرگز در گردونه انتخاب نمی‌شود.
- `plan-admin.usecase.test.ts`: `creates a draft with version 1` — پلن ساخته‌شده
  `draft` است و خودکار منتشر نمی‌شود.

**مانع:** «گروه با عضویت تأییدی پولی» — `create-group-dialog.tsx` فقط
`visibility` و `joinPolicy` دارد و فیلد قیمت عضویت/کمیسیون/مالیات ندارد.
«تعرفه و مجموع مبلغ با فرم عمومی یکی باشد» تست نشده (موتور تعرفه در فرم
ساخت پلن پنل سیم‌کشی نشده).

**کار باقی‌مانده:** افزودن قیمت عضویت به فرم گروه، سیم‌کشی موتور تعرفه به فرم
پلن، و تست تطابق مبلغ با فرم عمومی.

## T07 — انطباق دکمهٔ ساخت و مجوز سرور با نقش‌ها

**الزام:** دکمهٔ ساخت و مجوز سرور در تمام بخش‌ها با نقش‌های خواننده، ویرایشگر
و مدیر مجاز منطبق باشند. برای هر موجودیت قابل ساخت یک مورد end-to-end و برای
هر استثنا علت و عملیات جایگزین در ماتریس ثبت شود.

**وضعیت: موفق.**

- `users-permissions.test.ts` (۸ تست): `viewer` فقط می‌خواند؛ `support_agent`
  می‌تواند rename و create کند اما suspend نه؛ `content_editor` و
  `finance_officer` فقط می‌خوانند؛ `super_admin` همه‌کاره؛ `create` maker-checker
  نیست؛ `suspend` هست؛ overrideها درست عمل می‌کنند.
- `scripts/e2e-admin-create.mjs` ۱۸/۱۸: برای هر چهار موجودیت (کاربر، گروه،
  جلسه، دعوت‌نامه) ۴۰۳ با مجوز ناقص، ۴۲۲ با کلید کوتاه، ۲۰۰ با مجوز کامل،
  replay با `replayed: true`، و ۴۰۹/۴۰۴ برای تکراری/ناموجود.
- هر چهار مسیر ادمین بدون نشست ۴۰۱ و هر چهار مسیر داخلی وب بدون توکن ۴۰۱
  برمی‌گردانند (probe زنده).
- ماتریس پوشش در `docs/admin/coverage.md` §۱ و §۲ به‌روزرسانی شد.

**استثناهای ثبت‌شده در ماتریس:** `/finance` فقط‌خواندنی (دفترکل append-only)،
`/passports` و `/reputation` فقط‌خواندنی، `/calendar` فقط فهرست بدون شبکهٔ
جلالی، `/invitations` بدون cancel/renew.

## T08 — هم‌زمانی، دوبار ارسال، حذف وابسته، شکست DB

**الزام:** کنترل تغییر هم‌زمان دو مدیر، دوبار ارسال، عملیات حذف وابسته، شکست
دیتابیس و عدم نمایش موفقیت کاذب.

**آنچه واقعاً اجرا شد:**

- `plan-admin.usecase.test.ts`: `returns a 409 conflict on a stale version and
  does not overwrite` (دو مدیر هم‌زمان)؛ `is idempotent on the request key — a
  retry never creates a second record` (دوبار ارسال)؛ `refuses a bare delete
  when the plan has members or tickets` (حذف وابسته)؛ `purges only with the
  separate purge permission and an exact title match`.
- `create-from-admin.usecase.test.ts`: idempotency برای هر چهار موجودیت؛
  `rejects a duplicate identifier with a conflict`؛ `rejects a duplicate handle
  with a conflict`.
- `plan-form-dialog.tsx`: `VERSION_CONFLICT` → پیام «این پلن هم‌زمان توسط مدیر
  دیگری تغییر کرده است»؛ خطای شبکه → «ارتباط با سرور برقرار نشد» (بدون موفقیت
  کاذب).
- `e2e-admin-create.mjs`: replay همان `id` را با `replayed: true` برمی‌گرداند.

**مانع:** «شکست دیتابیس» به‌صورت تست اختصاصی شبیه‌سازی نشد (انبار dev درون‌حافظه
است و DB واقعی در این محیط نیست).

**کار باقی‌مانده:** تست شکست DB با mock کردن لایهٔ bridge.

## T09 — گردونه در /home و /discover

**الزام:** گردونه بدون حرکت خودکار در /home و /discover؛ در / اگر مسیر خانه
است نیز؛ اگر redirect است دو گردونه mount نشوند؛ شروع در خانه، انتقال پس از
۲ ثانیه به کشف و refresh فقط یک تلاش و همان نتیجه.

**آنچه واقعاً اجرا شد:**

- `home/page.tsx:146` → `<SurpriseWheel placement="home" />`؛
  `discover-client.tsx:323` → `<SurpriseWheel placement="discover" />`.
- `/` صفحهٔ landing است (نه redirect) و گردونه در آن mount نمی‌شود — پس شرط
  «اگر redirect است دو گردونه mount نشوند» برقرار است.
- `surprise-wheel.tsx`: `PENDING_KEY = "planchie-wheel-pending"` در
  `sessionStorage`؛ یک تلاش مشترک بین دو محل؛ `readPending()` پس از تغییر
  مسیر یا refresh همان `idempotencyKey` را بازیابی می‌کند؛ تلاش قدیمی‌تر از
  ۲ دقیقه stale است.
- `usecase.test.ts`: `does not create a second result for a repeated
  idempotency key`؛ `does not duplicate a result on refresh / return-to-tab`؛
  `recovers the last result for the owner`.
- `spins/route.test.ts`: `returns the same spin for a repeated
  Idempotency-Key`.

**مانع:** «انتقال پس از ۲ ثانیه به کشف» به‌صورت تست مرورگر اجرا نشد؛ منطق
resume در کد هست اما تست خودکار مسیر خانه→کشف وجود ندارد.

**کار باقی‌مانده:** تست E2E مرورگر برای شروع در خانه، انتقال به کشف، و refresh.

## T10 — زمان‌بندی ۴۹۹۹/۵۰۰۰/۸۰۰۰ و reduced motion

**وضعیت: موفق.**

- `usecase.test.ts` → `returns only timing before reveal and the result after
  5000ms`: در `NOW + 4999` وضعیت `pending` و `result: null`؛ در `NOW + 5000`
  وضعیت `revealed` و نتیجه `plan`.
- `spins/route.test.ts` → `returns 201 with only timing fields — never the
  result before reveal`؛ `is pending before revealAt and revealed after it`.
- `usecase.test.ts` → `does not duplicate a result on refresh / return-to-tab`
  (پاسخ ۸ ثانیه‌ای همان نتیجه را برمی‌گرداند، نه نتیجهٔ تازه).
- `surprise-wheel.tsx:514` → `matchMedia("(prefers-reduced-motion: reduce)")`؛
  خط ۶۸۴ → در reduced motion چرخش تند حذف و نتیجه در زمان مقرر ظاهر می‌شود.

## T11 — حالت‌های صفر/یک/هفت/دوازده/بیش از صد و تغییر طرح

**وضعیت: موفق.**

- `handles zero options as empty and never spins`
- `handles one option and declares the repeat`
- `handles seven, twelve and more than a hundred options`
- `keeps the eligible set and weights identical when the design switches 8 ↔ 12`
- `reaches every eligible item with a controlled random input`
- `admin preview does not change inventory`

## T12 — وزن‌های ۳،۱،۱ و ۵۰ درخواست هم‌زمان

**وضعیت: موفق.**

- `gives 70/25/5 with 60% conditional plan share → 42% final` — وزن‌های آیتم
  `[3, 1, 1]` → احتمال شرطی ۶۰/۲۰/۲۰ و نهایی ۴۲/۱۴/۱۴ درصد؛ ۱۰۰٬۰۰۰ شبیه‌سازی
  با LCG قطعی.
- `allocates exactly one code under 50 concurrent users on a forced gift path`
  و `never drives stock negative under 50 concurrent gift-capable requests`.
- `gives the gift share zero when the viewer has no entitlement`.

## T13 — تصاویر واقعی و بازبینی بصری

**وضعیت: موفق.**

- `docs/discovery/t13-visual-review.md`: اندازه‌گیری در ۳۲۰، ۳۹۰، ۷۶۸، ۱۲۸۰،
  ۱۴۴۰ و زوم ۲۰۰٪؛ جدول کنتراست (۱۷٫۱۲ / ۶٫۱۳ / ۶٫۴۳)؛ فریم‌های
  `spin-390-start.png`، `spin-390-motion.png`، `spin-390-stop.png`.
- سه ایراد مشاهده‌شده و اصلاح‌شده: z-index overlay (۸۰ → ۱۲۰۰)، عرض SVG
  گردونه، backfill `cardViews` برای HMR.
- تصاویر در `docs/discovery/screenshots/t13/` (۱۳ فایل PNG + `t13-report.json`).

## T14 — تنظیم ادمین در دو محل، بایگانی پلن اولویت‌دار، انتساب گزارش

**وضعیت: موفق.**

- `shows one admin setting change in both placements`
- `never selects an archived plan even with the highest priority`
- `attributes views and attempts of one account to the right placement`
- `records the placement on the spin and breaks the report down by placement`

## جمع‌بندی صادقانه

- **موفق:** T07، T10، T11، T12، T13، T14 (۶ مورد).
- **جزئی:** T01، T02، T03، T04، T08 (۵ مورد) — هر کدام بخشی از الزام تست
  خودکار یا مرورگر ندارد.
- **مسدود (جزئی):** T05، T06 (۲ مورد) — فیلدهای مالک گروه، کاور/سانس پلن،
  قیمت عضویت گروه و موتور تعرفه در فرم ساخت پنل سیم‌کشی نشده‌اند.
- **مانع مشترک:** MCP مرورگر (`plugin:ecc:chrome-devtools`) در این نشست
  timeout داد؛ همهٔ بررسی‌های زنده از طریق `fetch`/سرویس‌توکن و تست‌های واحد
  انجام شد.
