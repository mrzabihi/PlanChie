# ممیزی منشأ داده — چرا سایت پلن نشان می‌دهد و پنل «۰ پلن»

> تاریخ: ۲۰۲۶-۱۲-۲۹ · شاخه: `feat/discovery-p0`
> دستور مرجع: `PlanChie_SIMO_Admin_CRUD_Home_Wheel_FA.txt` §۳
> این سند فقط چیزی را «تست‌شده» می‌نامد که در مرورگر واقعی دیده شده است.

## ۱. زنجیرهٔ داده برای یک کارت پلن در `/discover`

| گام | محل | مقدار |
|---|---|---|
| کارت | `apps/web/src/app/(product)/discover/page.tsx` | `collectDiscoveryPlans(filters, now)` |
| منبع | `packages/core/src/discovery/source.ts:59` | `demoWeekPlans(now)` + `devListPublishedPublic()` |
| fixture | `packages/core/src/discovery/demo-week.ts:35` | آرایهٔ `SEEDS` با **۱۲** آیتم |
| شناسه | `demo-week.ts:141` | `id: \`demo-${i}-${seed.world}\`` — **پایدار** |
| ذخیره | — | **هیچ‌جا ذخیره نمی‌شود**؛ در هر درخواست از `now` ساخته می‌شود |
| پنل | `apps/admin/.../plans/page.tsx` → `/api/internal/admin/plans` | `devListAllPlans()` از `plan/dev-store.ts` |
| نتیجه | — | پنل فقط رکوردهای `plan/dev-store` را می‌بیند؛ ۱۲ fixture هرگز آنجا نیستند |

**علت اثبات‌شده:** `demoWeekPlans()` یک آرایهٔ hardcode است که در حافظهٔ
`source.ts` ساخته می‌شود و هرگز به `plan/dev-store` نوشته نمی‌شود. پس پنل
(که `devListAllPlans()` را می‌خواند) آن‌ها را نمی‌بیند.

## ۲. زنجیرهٔ داده برای یک کارت گروه در `/groups`

| گام | محل | مقدار |
|---|---|---|
| کارت | `apps/web/src/app/(product)/groups/page.tsx:18` | `const SAMPLE_GROUPS = [...]` — **۶** آیتم hardcode |
| شناسه | `g1` … `g6` | پایدار ولی فقط در همان فایل |
| ذخیره | — | **هیچ‌جا ذخیره نمی‌شود** |
| پنل | `/api/internal/admin/groups` | `devListChannels()` از `channel/dev-store.ts` |
| نتیجه | — | پنل ۰ گروه نشان می‌دهد چون `channel/dev-store` خالی است |

## ۳. چرا پنل «۰ پلن» نشان داد (تصویر دستور)

`plan/dev-store` **در حافظه** است (`globalThis`). با restart پروسهٔ :3000 خالی
می‌شود. در لحظهٔ تصویر دستور، استور خالی بود؛ پس پنل «۰ پلن» و «پلنی ثبت نشده»
نشان داد. پس از اجرای `scripts/e2e-plan-creation.mjs` (۳ پلن) پنل «۳ پلن» و
داشبورد «۳» نشان می‌دهد — یعنی **اختلاف از منبع داده است، نه از query پنل**.

## ۴. baseline شمارش (اندازه‌گیری‌شده ۲۰۲۶-۱۲-۲۹)

| منبع | کل | شناسهٔ یکتا | مشترک با پنل | فقط سایت | فقط پنل | دلیل اختلاف |
|---|---|---|---|---|---|---|
| `demo-week.ts` (پلن) | ۱۲ | ۱۲ (`demo-<i>-<world>`) | ۰ | ۱۲ | — | hardcode، هرگز در store نوشته نمی‌شود |
| `plan/dev-store` (پلن) | ۳ | ۳ (`devplan_…`) | ۳ | — | ۰ | فقط رکوردهای ساخته‌شده از API |
| `SAMPLE_GROUPS` (گروه) | ۶ | ۶ (`g1`…`g6`) | ۰ | ۶ | — | hardcode در صفحه |
| `channel/dev-store` (گروه) | ۰ | ۰ | ۰ | — | ۰ | استور خالی |
| `sample-plans.ts` | ۰ (استفاده‌نشده در discover) | — | — | — | — | فقط در تست‌ها |

**جمع پلن قابل مشاهده در `/discover`:** ۱۲ (fixture) + ۰ (منتشرشدهٔ عمومی از
store؛ در لحظهٔ اندازه‌گیری هیچ پلن `published`+`public` نبود) = **۱۲**.
**جمع پلن در پنل:** **۳** (همه `draft`/`published`/`pending_review`).
**مشترک:** ۰.

## ۵. نتیجهٔ پذیرش

اصل پذیرش: «هر محتوای قابل مشاهدهٔ سایت تحت مدیریت پلتفرم، در پنل همان محیط و
با نقش مجاز قابل ردیابی باشد.» امروز این اصل **نقض** است برای ۱۲ پلن fixture و
۶ گروه fixture.

**راه‌حل (تسک بعدی):** یک خط لولهٔ واردسازی واقعی که fixtureها را با کلید پایدار
(`env + source + externalId`) به `plan/dev-store` و `channel/dev-store` وارد کند،
با dry-run، idempotency، tombstone برای حذف، و سپس خواندن `/discover`، `/home`،
نقشه، تقویم و گردونه از همان store. جزئیات در `04-fixture-import.md`.
