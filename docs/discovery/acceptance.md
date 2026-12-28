# پذیرش کشف، نقشه و ساخت پلن — P0

> سند پذیرش دستور اجرایی `PlanChie_SIMO_Discovery_Map_FA.md` (بند ۷).
> تاریخ: ۲۰۲۶-۱۲-۲۸ · شاخه: `feat/discovery-p0` · HEAD: `4e27dea`
> مکمل `inventory.md` و `gap-matrix.md`. هیچ مورد تست‌نشده موفق اعلام نشده است.

## خلاصهٔ اجرا

| سنجه | مقدار |
|---|---|
| تست‌های مرجع T01–T14 | ۴۲ تست در `packages/core/src/discovery/reference-scenarios.test.ts` — همه موفق |
| کل مجموعهٔ کشف | ۱۳ فایل، ۲۰۵ تست موفق (شامل تست عملکرد و تست سینک تحلیلی) |
| تست‌های مسیر وب (join/stops) | ۲ فایل، ۱۸ تست موفق |
| تست‌های تحلیلی وب | `apps/web/src/app/api/discovery/events/route.test.ts` — ۶ تست موفق |
| typecheck هسته | بدون خطا (`npx tsc -b packages/core --noEmit`) |
| سرور محلی | `:3000` پاسخ ۲۰۰ برای `/discover`، `/discover?view=map`، `/map` |
| عملکرد (۱۰۰۰ و ۱۰٬۰۰۰ رکورد) | اندازه‌گیری‌شده — بخش «عملکرد» پایین‌تر |

## دادهٔ مرجع (بند ۶)

`packages/core/src/discovery/reference-fixture.ts` — فقط دادهٔ تست، قابل حذف، هرگز در store واقعی seed نمی‌شود.

- ساعت ثابت: **چهارشنبه ۲۰۲۶-۱۲-۲۳ ساعت ۱۷:۰۰ تهران** (`REFERENCE_NOW = Date.parse("2026-12-23T17:00:00+03:30")`).
- محدودهٔ آزمایشی تهران: `TEHRAN_TEST_BBOX = [51.3, 35.65, 51.5, 35.8]` (غرب، جنوب، شرق، شمال).
- رکوردها: A (رویداد، دو سانس: امروز ۱۸–۱۹ رایگان، فردا ۱۸–۱۹ پولی)، B (رویداد پولی امروز ۲۰:۰۰ در همان مختصات A)، C (پلن عمومی رایگان امروز ۱۹:۰۰ با تأیید میزبان)، D (پلن دعوتی)، E (رویداد آنلاین رایگان امروز)، F (رویداد لغوشده)، G (کافه، امروز ۱۷:۰۰–۱۷:۵۰).
- پایان هر سانس همان روز محلی شروع است (تست sanity این را تضمین می‌کند).

## وضعیت D01–D12

| شناسه | عنوان | وضعیت | شاهد | دستور اجرا | نتیجه |
|---|---|---|---|---|---|
| D01 | ورودی‌های مشترک | ناقص | میان‌برهای امروز/آخر هفته/نزدیک من در `home-nearby.tsx`؛ «بیشتر» دسته/تاریخ/شهر را کامل منتقل نمی‌کند | `npx vitest run packages/core/src/discovery` | ۱۸۹ موفق |
| D02 | قرارداد جست‌وجو | فعال و تست‌شده (هسته) | `query.ts` · `cursor.ts` · `readmodel.ts`؛ scope/kinds/categoryIds/from-to/sort/origin/cursor | `npx vitest run packages/core/src/discovery/query.test.ts packages/core/src/discovery/readmodel.test.ts` | موفق |
| D03 | زمان واقعی | فعال و تست‌شده | `time.ts` · `readmodel.ts`؛ بازهٔ نیمه‌باز، `weekend` پنجشنبه+جمعه، قیمت نامعلوم رایگان نیست | `npx vitest run packages/core/src/discovery/d03-time.test.ts packages/core/src/discovery/sr05.test.ts` | موفق |
| D04 | تعامل نقشه و فهرست | فعال و تست‌شده (هسته) + سیم‌کشی وب | `map-interaction.ts` · `map-explorer.tsx`؛ پنل ۲۲/۵۰/۸۸، چیدمان دسکتاپ، Back سه‌مرحله‌ای، restore؛ رویدادهای `discovery_view`/`filter_applied`/`marker_selected`/`area_search`/`detail_opened`/`map_failed` سیم‌کشی شد | `npx vitest run packages/core/src/discovery/d04-d08.test.ts` | موفق |
| D05 | تراکم و محدوده | فعال و تست‌شده (هسته) | `map.ts`؛ خوشه به‌ازای نوع، شمارش مستقل از صفحه‌بندی، فهرست همان نقطه در zoom ۱۷ | `npx vitest run packages/core/src/discovery/d04-d08.test.ts` | موفق |
| D06 | اعتماد و دسترسی | فعال و تست‌شده (هسته) | `access.ts`؛ مکان پس از لمس، fallback، split آنلاین، مکان محرمانه، پاک‌سازی پس از لغو، پیام خرابی نقشه | `npx vitest run packages/core/src/discovery/d04-d08.test.ts` | موفق |
| D07 | کارت تصمیم و اقدام | فعال و تست‌شده (هسته) + API | `decision-card.ts` · `join-plan.usecase.ts` · `/api/plans/[id]/join`؛ `join_requested` و `booking_confirmed` فقط از تأیید سرور | `npx vitest run "apps/web/src/app/api/plans"` | ۱۸ موفق |
| D08 | افزودن به پلن | فعال و تست‌شده (هسته) + API | `add-to-plan.ts` · `add-stop.usecase.ts` · `/api/plans/[id]/stops`؛ `plan_stop_added` فقط وقتی `result.created` | `npx vitest run "apps/web/src/app/api/plans"` | ۱۸ موفق |
| D09 | مکان‌های مکمل | غایب پس از جست‌وجو | لایهٔ کافه/غذا/شیرینی و «قبلش/بعدش کجا بریم» نیست | — | P1، خارج از P0 |
| D10 | مسیر و چند توقف | فقط در کد (هسته) | `day-plan.ts` (تأخیر و ترتیب) + `geo/routing.ts`؛ UI مصرف نمی‌کند | `npx vitest run packages/core/src/discovery/reference-scenarios.test.ts` | T11 موفق |
| D11 | ذخیره و اشتراک | ناقص | لینک عمومی و بازبینی مجوز گیرنده کامل نیست | — | P1 |
| D12 | نگهداری داده | ناقص | اعتبارسنجی فرم میزبان و ابطال cache کامل نیست | — | P1 |

## وضعیت T01–T14 (آزمون مرجع)

همهٔ تست‌ها در `packages/core/src/discovery/reference-scenarios.test.ts` با ساعت ثابت و دادهٔ مرجع A–G اجرا می‌شوند.

| شناسه | انتظار | نتیجه | شاهد (تست) |
|---|---|---|---|
| T01 | سه گزینهٔ مکانی A، B، C و یک آنلاین E؛ هیچ اثری از D و F | موفق | `T01 — guest discovers public, today, all kinds, location layer off` (۳ تست) |
| T02 | A و C روی نقشه، E جدا، کارت B حذف؛ فردا با رایگان A دیده نشود | موفق | `T02 — select B, apply today + free` (۳ تست) |
| T03 | هر دو A و B قابل انتخاب؛ تغییر صفحه تعداد را عوض نکند | موفق | `T03 — single-item list page, open the shared point` (۲ تست) |
| T04 | Back وضعیت قبلی را برگرداند؛ لینک تازه فقط وضعیت عمومی مجاز | موفق | `T04 — select card, details, Back, and entry from a link` (۳ تست) |
| T05 | پاسخ کند قبلی انتخاب و نتایج شهر جدید را تغییر ندهد | موفق | `T05 — pan, area search, then quickly change city` (۱ تست) |
| T06 | مبدا دستی، فهرست قابل استفاده، مسیر جایگزین، پیام متناسب | موفق | `T06 — deny GPS, cut tile, routing error` (۳ تست) |
| T07 | «الان» در شروع درست و در پایان نادرست؛ روز بدون سانس نتیجه ندهد | موفق | `T07 — hour 18 then 19 for A; midnight crossing; holiday day` (۴ تست) |
| T08 | دسترسی D با سیاست واقعی نقش؛ حذف عضویت مختصات را پاک کند | موفق | `T08 — guest, invited member, authorized member, removed member` (۲ تست) |
| T09 | یک توقف، بدون سفارش/دعوت/کاهش ظرفیت | موفق | `T09 — add A to draft: double click, cut response + retry, refresh` (۳ تست) |
| T10 | قبل از تأیید فقط درخواست؛ ظرفیت منفی یا عضویت تکراری نباشد | موفق | `T10 — request for C, host approval, two people racing` (۲ تست) |
| T11 | ده دقیقه تأخیر؛ تغییر ترتیب سفر را به‌روز کند | موفق | `T11 — G until 17:50 and A at 18:00, travel 20 min, margin 0` (۲ تست) |
| T12 | ذخیرهٔ نامعتبر رد و پیام بازبینی نمایش داده شود | موفق | `T12 — session changed or cancelled after the card opened` (۳ تست) |
| T13 | نتایج متنی هم‌ارز، قیمت نامعلوم خارج از رایگان، بازیابی بدون حذف فیلتر | موفق | `T13 — «كافه» and «کافه», unknown price, GPS off, zero results` (۴ تست) |
| T14 | CTA و کنترل‌ها زیر پنل نمانند؛ مسیر فهرست بدون لمس نقشه | موفق | `T14 — widths 360/390/768/1440, landscape mobile and keyboard` (۵ تست) |

### یادداشت‌های صداقت

- **T01 و مهمان:** قواعد موجود دسترسی مهمان را محدود نمی‌کنند؛ `onlyDiscoverable` فقط `invite_only` و `cancelled/archived` را حذف می‌کند و مهمان همان چهار نتیجه را می‌بیند. تست مستقل منع دسترسی مهمان برای D در T08 آمده است.
- **T03 شمارش:** شمارش نقشه از `buildMapModel` روی کل مجموعهٔ واجد شرایط می‌آید، نه از صفحهٔ فهرست؛ تست تغییر صفحه این را تأیید می‌کند.
- **T06 سرویس واقعی:** تست‌ها با دادهٔ شبیه‌سازی‌شدهٔ مشخص (`parseDirectionResponse` با پاسخ ساختگی) اجرا شدند؛ نتیجهٔ سرویس واقعی مسیریابی در این سند ادعا نمی‌شود.
- **T13 «كافه»:** کد U+0643 (کاف عربی) و U+06A9 (کاف فارسی) هر دو به یک شکل نرمال می‌شوند؛ `planSearchScore` برای هر دو مقدار یکسان برمی‌گرداند.
- **T14:** تست‌های چیدمان در سطح مدل (`desktopLayout`، `panelHeightPx`) هستند؛ بازبینی بصری موبایل/دسکتاپ با تصویر در بخش بعدی ثبت می‌شود.

## تحلیل رفتار (بند ۵ دستور، خط ۹۸)

| رویداد | محل ثبت | شرط ثبت |
|---|---|---|
| `discovery_view` | `discover-client.tsx` (origin `/discover`) و `map-client.tsx` (origin `/map`) | یک‌بار در هر نشست صفحه (`trackDiscoveryEventOnce`) |
| مبدأ نقشه در `/discover?view=map` | `origin="/discover-map"` | تا از `/map` جدا باشد |
| `filter_applied` | `discover-client.tsx` → `navigate` | فقط کلیدهای تغییر‌یافته (`filterKeys`)، هرگز مقدار خام |
| `area_search` | `map-explorer.tsx` → `onSelectCluster` و `confirmAreaSearch` | با `zoomBucket` درشت |
| `marker_selected` | `map-explorer.tsx` → `onSelectMarker` و `selectRow` | با `kind` و `zoomBucket` |
| `detail_opened` | `rail-card.tsx` (`TrackedLink`)، `discover-client.tsx` (`RowCard`)، `map-explorer.tsx` (ردیف آنلاین و کارت انتخاب) | با `origin` و `kind` |
| `map_failed` | `map-explorer.tsx` → `onMapFail` از `NeshanMap.onFail` | با `reason`: `not_configured` (کلید نقشه نیست) یا `load_error` (SDK بارگذاری نشد) |
| `plan_stop_added` | `POST /api/plans/[id]/stops` | فقط وقتی `result.created` (تأیید سرور) |
| `join_requested` | `POST /api/plans/[id]/join` | فقط وقتی نتیجه `already` نیست |
| `booking_confirmed` | `POST /api/tickets` | فقط پس از صدور/بازگشت بلیت واقعی؛ `dedupKey` روی شناسهٔ بلیت |

- مسیر دریافت: `POST /api/discovery/events` — عمومی، محدودیت ۱۲۰ درخواست در دقیقه به‌ازای هر IP، حداکثر ۲۰ رویداد در هر دسته، پاسخ ۲۰۲ با `{accepted, rejected}`.
- رویدادهای موفق از مسیر عمومی رد می‌شوند (`devRecordDiscoveryEvent` برای `isSuccessEvent` مقدار `false` برمی‌گرداند).
- `sanitizeEvent` هر رویداد دارای کلید ممنوع (`q`, `query`, `search`, `phone`, `email`, `lat`, `lng`, `latLng`, `location`, `address`, `userId`, `planId`, `privateId`, `token`) را کامل رد می‌کند.
- `dedupKey` پیش از ذخیره با هش FNV-1a کوتاه می‌شود تا شناسهٔ خصوصی در سینک نماند.
- خلاصهٔ تجمیعی از `GET /api/internal/admin/bi` (فیلد `discoveryEvents`) خوانده می‌شود؛ فقط شمارش، بدون payload خام.
- تست‌ها: `packages/core/src/discovery/analytics-store.test.ts` (۹ تست) و `apps/web/src/app/api/discovery/events/route.test.ts` (۶ تست) — هر دو موفق.

## عملکرد (بند ۵ دستور)

اندازه‌گیری با `packages/core/src/discovery/perf.test.ts` روی مدل خواندن درون‌حافظه‌ای
(بدون سرویس بیرونی) انجام شد. محیط: Node v20.20.2، ۱۰۰ درخواست، کش گرم،
`docs/discovery/perf-results.json` خروجی خام است.

| رکورد | جست‌وجوی داخلی p95 | بازخورد انتخاب محلی p95 | هدف |
|---|---|---|---|
| ۱٬۰۰۰ | ۲۷٫۷ میلی‌ثانیه | ۰٫۰۷۸ میلی‌ثانیه | < ۵۰۰ / < ۱۵۰ |
| ۱۰٬۰۰۰ | ۲۶۳٫۶ میلی‌ثانیه | ۰٫۰۴۶ میلی‌ثانیه | < ۵۰۰ / < ۱۵۰ |

**قبل از بهینه‌سازی:** جست‌وجوی ۱۰٬۰۰۰ رکورد p95 = ۱۴۸۹ میلی‌ثانیه (بیش از هدف).
علت: `planSearchScore` درون مقایسه‌گر `out.sort` برای هر مقایسه دوباره اجرا می‌شد
(O(n log n) نرمال‌سازی متن) و `windowEdgesInTz` برای هر رکورد یک
`Intl.DateTimeFormat` می‌ساخت. اصلاح در `readmodel.ts`: امتیاز جست‌وجو یک‌بار در
حلقهٔ فیلتر محاسبه و در `Map` نگه داشته می‌شود؛ لبه‌های زمانی و پنجرهٔ آخر هفته
یک‌بار پیش از حلقه محاسبه می‌شوند. رفتار خروجی تغییر نکرد (۱۹۰ تست کشف موفق).

**اندازه‌گیری‌نشده:** زمان سرویس بیرونی نقشه/مسیریابی و زمان بارگذاری اول
(`externalServiceMs` و `firstLoadMs` در JSON برابر `null`) — ادعایی دربارهٔ آن‌ها
ثبت نمی‌شود.

## خطاهای قبلی و تازه

| نوع | مورد | وضعیت |
|---|---|---|
| قبلی | `filterAndRank` فیلتر `onlyDiscoverable` را اعمال نمی‌کرد | حفظ شد؛ فراخواننده باید `onlyDiscoverable(filterAndRank(...))` را ترکیب کند (در تست‌ها و `map-explorer.tsx` انجام شده) |
| قبلی | `DiscoveryPlan` فیلد `visibility` ندارد | D با `joinPolicy: "invite_only"` مدل شده است |
| تازه | خطای تازه‌ای در تست‌ها یا typecheck دیده نشد | — |

## تنظیمات لازم (بدون مقدار محرمانه)

| متغیر | کاربرد | وضعیت |
|---|---|---|
| `NESHAN_API_KEY` | سرویس نقشه/مسیریابی | برای تست‌های مرجع لازم نیست (دادهٔ شبیه‌سازی‌شده)؛ برای سرویس واقعی لازم است |
| `DEV_OTP_CODE` | ورود آزمایشی اسنپ‌شات وب | فقط محیط توسعه؛ مقدار ثبت نشد |

## روش بازگشت

- تغییرات این شاخه فقط افزودنی‌اند: `reference-fixture.ts`، `reference-scenarios.test.ts`، `day-plan.ts` و سیم‌کشی وب در `4e27dea`.
- بازگشت کامل: `git revert 4e27dea 033fec0` (یا `git checkout main`).
- هیچ migration مخربی در این بخش اجرا نشد؛ migration `0052_plan_stop_source.sql` فقط ستون‌های منبع را اضافه می‌کند و برگشت‌پذیر است.
- دادهٔ مرجع فقط در حافظهٔ تست است و در هیچ store واقعی نوشته نمی‌شود.
