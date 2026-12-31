# ۰۶ — گزارش تحویل نهایی (دستور §۹)

> تاریخ: ۲۰۲۶-۱۲-۳۰ · شاخه: `feat/discovery-p0` · commit تحویل: `0dd47bc`
> PR: https://github.com/mrzabihi/PlanChie/pull/12 (OPEN)
> این سند پاسخ مستقیم به پرسش‌های بند ۱۳۱ دستور است.

## ۱. علت اثبات‌شدهٔ صفر بودن فهرست

پنل ادمین و وب دو پردازش جدا هستند. ادمین داده را از مسیر سرویس‌توکن
`/api/internal/admin/*` می‌خواند و وب تنها نویسندهٔ انبار است. انبار dev
(`plan/dev-store`) روی `globalThis` در حافظهٔ پردازش :۳۰۰۰ است و فقط با
restart پاک می‌شود. پس از restart، فهرست پلن‌ها در پنل صفر می‌شود تا وقتی
دوباره seed یا import اجرا شود. این علت با dry-run زنده تأیید شد: پس از
اجرای import، ۱۸ ردیف (۱۲ پلن + ۶ گروه) همه `matched` و `new: 0` بودند.

## ۲. تعداد واقعی تطبیق‌یافته و باقی‌مانده

| سنجه | مقدار |
|---|---|
| کل fixtureها | ۱۸ (۱۲ پلن + ۶ گروه) |
| تطبیق‌یافته (`matched`) | ۱۸ |
| تازه (`new`) | ۰ |
| تعارض (`conflict`) | ۰ |
| رد‌شده (`skipped`) | ۰ |
| نامعتبر (`invalid`) | ۰ |
| اجرای دوباره | همان ۱۸، `new: 0` (idempotent) |

منبع: `docs/admin/dryrun-live.json` و `docs/admin/dryrun-apply.json`.

## ۳. مسیر ساخت هر موجودیت

| موجودیت | دکمهٔ پنل | مسیر ادمین | مسیر داخلی وب | مجوز |
|---|---|---|---|---|
| کاربر | «+ کاربر جدید» | `POST /api/users/create` | `POST /api/internal/admin/users/create` | `admin.user.create` |
| گروه | «+ ساخت گروه» | `POST /api/groups/create` | `POST /api/internal/admin/groups/create` | `admin.group.manage` |
| دعوت‌نامه | «+ دعوت‌نامه» | `POST /api/invitations/create` | `POST /api/internal/admin/invitations/create` | `admin.invite.manage` |
| جلسه/تقویم | «+ جلسهٔ جدید» | `POST /api/calendar/create` | `POST /api/internal/admin/calendar/create` | `admin.calendar.manage` |
| پلن | «+ ساخت پلن» | `POST /api/plans/commands` | — | `admin.plan.moderate` |

هر مسیر پنج لایه دارد: primitive انبار dev → usecase هسته (مجوز + اعتبارسنجی +
idempotency با `requestKey`) → خروجی از `packages/core/src/admin-bridge/index.ts`
→ مسیر داخلی وب با `ADMIN_SERVICE_TOKEN` → مسیر ادمین با `guardOrigin` +
`getCurrentAdmin()` + `mustChangePassword` + `effectivePermissions` → دیالوگ UI.

## ۴. نتیجهٔ بررسی دو طرح گردونه

دو طرح ۸ و ۱۲ بخشی بررسی شدند. تست
`keeps the eligible set and weights identical when the design switches 8 ↔ 12`
تأیید کرد که تغییر طرح مجموعهٔ واجد شرایط و وزن‌های انتخاب را تغییر نمی‌دهد.
پیش‌نمایش ادمین موجودی را تغییر نمی‌دهد
(`admin preview does not change inventory`). جزئیات طراحی در
`docs/discovery/surprise-wheel.md` §۵ و §۵.۱ و بازبینی بصری در
`docs/discovery/t13-visual-review.md`.

## ۵. وضعیت تست‌ها

| دروازه | نتیجه |
|---|---|
| `tsc -b` | سبز |
| eslint | سبز |
| `scripts/audit-ui-text.mjs` | صفر یافته |
| `scripts/audit-security.mjs` | سبز |
| تست‌های واحد (کل) | ۱۸۴ فایل، ۱۹۴۵ موفق، ۳۸ رد‌شده |
| `fixture-import.test.ts` | ۱۲ تست موفق |
| `create-from-admin.usecase.test.ts` | ۲۲ تست موفق |
| `users-permissions.test.ts` | ۸ تست موفق |
| `surprise-wheel/usecase.test.ts` | همه موفق |
| `spins/route.test.ts` | ۷ تست موفق |
| `scripts/e2e-admin-create.mjs` | ۱۸/۱۸ |
| `scripts/e2e-admin.mjs` | ۷۷/۷۷ |
| production build (وب + ادمین) | سبز |

## ۶. موارد مسدود و کار باقی‌مانده

| مورد | مانع | کوشش انجام‌شده | کار باقی‌مانده |
|---|---|---|---|
| T01 تست «دو منبع مشترک» | تست اختصاصی وجود ندارد | dry-run زنده + ۱۲ تست idempotency | افزودن تست پنج شناسهٔ یکتا |
| T02/T03/T04 تست مرورگر | MCP مرورگر timeout داد | بررسی کد و متن‌ها | تست E2E مرورگر |
| T05 مالک گروه/کاور/سانس/تأیید دوم | فیلدها در فرم ساخت سیم‌کشی نشده | usecase + E2E API | افزودن فیلدها + تست زنجیره |
| T06 قیمت عضویت گروه/موتور تعرفه | فیلد در فرم گروه نیست | تست پلن خصوصی | افزودن فیلد + تست تطابق مبلغ |
| T08 شکست DB | DB واقعی در این محیط نیست | تست هم‌زمانی و idempotency | mock لایهٔ bridge |
| migration ستون‌های fixture | migration وجود ندارد | DDL پیشنهادی در `04-fixture-import.md` §۸.۱ | نوشتن migration + rollback |

## ۷. SHA و URL

- commit تحویل: `0dd47bca2fdad4e94e4c2ccf52d124871c693ba1`
- commit پین‌کردن SHA: `1840e51`
- PR: https://github.com/mrzabihi/PlanChie/pull/12
- شاخه: `feat/discovery-p0`

## ۸. مستندات تحویل

- `docs/admin/03-data-source-audit.md` — نقشهٔ منشأ داده (قبل)
- `docs/admin/04-fixture-import.md` — نقشهٔ منشأ داده (بعد) + dry-run + migration
- `docs/admin/05-t01-t14-report.md` — گزارش T01 تا T14
- `docs/admin/coverage.md` — ماتریس پوشش (به‌روزرسانی‌شده)
- `docs/admin/dryrun-live.json` و `docs/admin/dryrun-apply.json` — شواهد خام
- `docs/discovery/surprise-wheel.md` — قرارداد API و طراحی گردونه
- `docs/discovery/t13-visual-review.md` — شواهد بصری
