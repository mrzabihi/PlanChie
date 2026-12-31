# موجودی نسخه — فاز صفر کشف، نقشه و ساخت پلن

> سند ممیزی اجباری پیش از تغییر محصول (بند ۳.۵ دستور اجرایی).
> تاریخ ممیزی: ۲۰۲۶-۱۲-۲۷ · شاخه: `develop` · HEAD: `57d4ef6`
> دامنه: کشف، نقشه، جست‌وجو، جزئیات، اقدام، افزودن به پلن، مکان مکمل، مسیر، ذخیره، اشتراک، نگهداری داده.
> روش: خواندن کد، مسیرها، مدل داده، تست‌ها و پاسخ زندهٔ سرور محلی. هیچ کدی تغییر نکرد.

## خلاصهٔ شمارش

| سنجه | مقدار |
|---|---|
| مسیرهای صفحه (`page.tsx`) | ۵۲ |
| مسیرهای API (`route.ts`) | ۱۱۸ |
| ماژول‌های `packages/core/src` | ۳۰ |
| تست‌های کشف (`packages/core/src/discovery/*.test.ts`) | ۷ فایل، ۷۹ تست موفق |
| سرور محلی | `:3000` (وب) و `:3001` (مدیریت) در حال اجرا — متوقف نشد |
| `docs/discovery/` | پیش از این سند وجود نداشت |

## واژگان وضعیت (محدود به شش مقدار)

| وضعیت | معنا |
|---|---|
| فعال و تست‌شده | کد + مسیر + تست یا شاهد اجرایی دارد |
| فقط در کد | پیاده‌سازی هست ولی مسیر/UI/تست آن را مصرف نمی‌کند |
| ناقص | بخشی از قرارداد یا مسیر پیاده شده، بخشی نه |
| خراب | پیاده‌سازی هست ولی رفتار نادرست یا مسدود دارد |
| غایب پس از جست‌وجو | پس از جست‌وجوی کد و مسیرها پیدا نشد |
| نامعلوم | شاهد کافی برای داوری نیست |

## جدول موجودی

ستون‌ها: شناسه · نقش · مسیر · عمل و نتیجهٔ واقعی · فایل و symbol · API · ذخیره‌سازی · تست یا شاهد · وضعیت · قیاس با دعوت · تصمیم · وابستگی · اولویت · معیار پذیرش

| شناسه | نقش | مسیر | عمل و نتیجهٔ واقعی | فایل و symbol | API | ذخیره‌سازی | تست یا شاهد | وضعیت | قیاس با دعوت | تصمیم | وابستگی | اولویت | معیار پذیرش |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| INV-01 | ورودی خانه | `/home` | صفحهٔ خانه با ۱۰ بخش داده‌محور رندر می‌شود؛ ورودی جست‌وجو و «روی نقشه ببین» دارد | `apps/web/src/app/(product)/home/page.tsx` · `HomeSearchEntry` · `HomeNearby` | — (RSC) | `collectDiscoveryPlans` | `curl /home` → ۲۰۰ | فعال و تست‌شده | خانهٔ دعوت: ردیف‌های تازه/برای تو/گالری/کارگاه/آنلاین | حفظ؛ افزودن میانبر امروز/آخر هفته/نزدیک من | D01 | P0 | هر ردیف به جست‌وجوی فیلتردار وصل باشد؛ ردیف بی‌داده پنهان |
| INV-02 | میانبر «روی نقشه ببین» | `/home` → `/discover?view=map` | لینک به نمای نقشهٔ کشف می‌رود | `home-nearby.tsx` | — | — | grep `view=map` | فعال و تست‌شده | نقشهٔ دعوت | حفظ | D01 | P0 | لینک از خانه به نقشه با حفظ دسته/تاریخ/شهر |
| INV-03 | میانبرهای امروز/آخر هفته/نزدیک من | `/home` | «امروز» و «امشب» و «این هفته» به `/discover?when=…` می‌روند؛ «آخر هفته» و «نزدیک من» وجود ندارد | `home-nearby.tsx` · `BUCKETS` | — | — | grep `when=` | ناقص | میانبرهای دعوت | افزودن `when=weekend` و «نزدیک من» | D01, D03 | P0 | سه میانبر با مقصد معتبر و اثر روشن |
| INV-04 | صفحهٔ کشف | `/discover` | فیلترها از query خوانده، ریل‌ها و کارت‌ها رندر می‌شوند؛ `dynamic=force-dynamic` | `discover/page.tsx` · `parseDiscoveryFilters` | `/api/discovery` | `collectDiscoveryPlans` | `curl /discover` → ۲۰۰ | فعال و تست‌شده | `/explore` دعوت | حفظ و گسترش | D02 | P0 | قرارداد جست‌وجوی واحد |
| INV-05 | نمای نقشهٔ کشف | `/discover?view=map` | نقشه با نشانگرهای دارای مختصات؛ بدون انتخاب مشترک با فهرست | `discover-client.tsx` · `NeshanMap` | `/api/discovery` | — | grep `view === "map"` | ناقص | نقشهٔ دعوت با نشانگر پوستر و عدد | تکمیل: انتخاب مشترک، خوشه، پنل پایین | D04, D05 | P0 | انتخاب نشانگر ↔ کارت ↔ ردیف همگام |
| INV-06 | صفحهٔ نقشهٔ مستقل | `/map` | `collectDiscoveryPlans({}, now)` بدون هیچ فیلتری؛ فهرست `plan-row` | `map/page.tsx` · `map-client.tsx` | — | `collectDiscoveryPlans` | `curl /map` → ۲۰۰ | ناقص | `/map` دعوت | یکی‌سازی با `/discover?view=map` (یک مدل، یک state) | D04 | P0 | یک سطح نقشه با فیلتر مشترک |
| INV-07 | فیلتر زمان | `/discover` | `when` = now/tonight/week/soon؛ `date` و `hour` و `tz` | `filter-bar.tsx` · `WHEN_OPTIONS` | `/api/discovery` | — | `query.test.ts` | ناقص | فیلتر امروز/رایگان دعوت | افزودن `weekend` و بازه‌های نیمه‌باز | D03 | P0 | «الان» = start ≤ now < end؛ آخر هفته پنجشنبه+جمعه |
| INV-08 | فیلتر مقصد/شهر | `/discover` | `destination` سخت‌فیلتر؛ `city` نرم؛ `tz` مقصد | `filter-bar.tsx` · `DESTINATION_OPTIONS` | `/api/discovery` | — | `query.test.ts` | فعال و تست‌شده | انتخاب شهر دعوت | حفظ | D02 | P0 | تغییر شهر محدودهٔ قدیمی را پاک کند |
| INV-09 | فیلتر جهان/نوع/قیمت | `/discover` | `world`، `deliveryMode`، `price`، `freeOnly` سخت‌فیلتر | `filter-bar.tsx` · `WORLD_OPTIONS` | `/api/discovery` | — | `readmodel.test.ts` | فعال و تست‌شده | دسته/زیردسته/رایگان دعوت | حفظ؛ افزودن `kinds` | D02 | P0 | AND بین بخش‌ها، OR داخل یک دسته |
| INV-10 | جست‌وجوی متنی | `/discover?q=` | نرمال‌سازی فارسی + فازی + مترادف؛ امتیازدهی لایه‌ای | `packages/core/src/search/normalize-search.ts` · `match.ts` | `/api/discovery` | — | `sr02` تست | فعال و تست‌شده | جست‌وجوی دعوت | حفظ | D02 | P0 | «كافه» = «کافه»؛ ی/ي و ک/ك یکسان |
| INV-11 | قرارداد `DiscoveryQuery` | — | `DiscoveryFilters` فعلی: `when,date,hour,tz,destination,lat,lng,radiusKm,world,deliveryMode,price,freeOnly,q,interests,city,limit` | `packages/core/src/discovery/types.ts` | `/api/discovery` | — | `query.test.ts` | ناقص | قرارداد بند ۵ | افزودن `scope` (city/bounds/radius)، `kinds`، `categoryIds`، `from/to`، `sort`، `origin`، `cursor` | D02 | P0 | یک مدل واحد با AND/OR مشخص |
| INV-12 | مرتب‌سازی | `/discover` | زنده → جهان علاقه → شهر ذخیره → نزدیک‌ترین زمان → فاصله | `readmodel.ts` · `filterAndRank` | `/api/discovery` | — | `readmodel.test.ts` | ناقص | ترتیب دعوت | افزودن `sort` صریح و شناسهٔ پایدار به‌عنوان tie-break | D02 | P0 | ترتیب پیش‌فرض نزدیک‌ترین زمان معتبر سپس شناسه |
| INV-13 | صفحه‌بندی و cursor | — | `limit` سقف ۵۰؛ cursor وجود ندارد | `query.ts` · `parseDiscoveryFilters` | `/api/discovery` | — | grep `cursor` → هیچ | غایب پس از جست‌وجو | صفحه‌بندی دعوت | افزودن cursor وابسته به فیلتر | D02, D05 | P0 | تغییر فیلتر cursor را باطل کند |
| INV-14 | خوشه‌بندی نشانگر | — | هیچ خوشه‌بندی یا شمارش نشانگر وجود ندارد | — | — | — | grep `cluster` → هیچ | غایب پس از جست‌وجو | نشانگر عددی دعوت | افزودن خوشه با شمارش یکتای نوع | D05 | P0 | عدد خوشه مستقل از صفحه‌بندی |
| INV-15 | «جست‌وجو در این محدوده» | — | پس از جابه‌جایی دستی نقشه دکمه‌ای وجود ندارد | — | — | — | grep `area` → هیچ | غایب پس از جست‌وجو | جست‌وجوی محدودهٔ دعوت | افزودن دکمه + برچسب محدودهٔ قبلی | D05 | P0 | تا تأیید، نتیجهٔ قبلی با برچسب قبلی بماند |
| INV-16 | «موقعیت من» | — | هیچ `navigator.geolocation` در کد نیست | — | — | — | grep `geolocation` → هیچ | غایب پس از جست‌وجو | موقعیت من دعوت | افزودن فقط پس از لمس؛ رد/تایم‌اوت → شهر/محله/پین دستی | D06 | P0 | بدون لمس، درخواست مکان ندهد |
| INV-17 | پنل پایین سه‌حالته | — | پنل کشویی سه‌حالته (کارت/نیمه/فهرست) وجود ندارد | — | — | — | grep → هیچ | غایب پس از جست‌وجو | فهرست کشویی دعوت | افزودن در ۲۲/۵۰/۸۸٪ فضای مفید | D04 | P0 | دکمهٔ باز/بسته + کشیدن + اسکرول داخلی |
| INV-18 | چیدمان دسکتاپ نقشه | — | فهرست سمت راست + نقشهٔ باقی‌مانده در >۱۰۲۴px وجود ندارد | — | — | — | grep → هیچ | غایب پس از جست‌وجو | — | افزودن | D04 | P0 | فهرست راست، نقشهٔ باقی‌مانده |
| INV-19 | بازیابی وضعیت | — | `scroll-restore.ts` هست؛ بازیابی شهر/فیلتر/zoom/محدوده/انتخاب/اسکرول در نقشه نیست | `apps/web/src/lib/scroll-restore.ts` | — | — | grep | ناقص | — | تکمیل برای نقشه | D04 | P0 | Back: جزئیات → پنل → مبدأ |
| INV-20 | کارت تصمیم | `/discover` | `RowCard`: عنوان، جهان، نشان زنده، خلاصه، قیمت/نوع/مکان/زمان، «دیدن پلن» | `discover-client.tsx` · `RowCard` | — | — | grep | ناقص | کارت دعوت | افزودن نوع، نزدیک‌ترین سانس، محله، ظرفیت، فاصله، اقدام | D07 | P0 | زمان و قیمت از یک گزینه |
| INV-21 | اقدام رویداد/پلن/مکان | `/plans/[id]` | دکمهٔ «پیوستن به پلن» همیشه `disabled` با متن «پیوستن و پرداخت در نسخه‌ی بعدی فعال می‌شود.» | `plans/[id]/page.tsx` | — | — | grep `پیوستن به پلن` | خراب | اقدام اصلی دعوت | پیاده‌سازی پیوستن/درخواست عضویت/افزودن به پلن | D07, D08 | P0 | اقدام هماهنگ با نوع رکورد |
| INV-22 | عضویت و درخواست پیوستن | — | جدول `plan_membership` و `plan_join_request` هست؛ هیچ مسیر نوشتن از کشف نیست | `packages/db/src/schema/membership.ts` · `occurrence.ts` | — | `plan_membership`, `plan_join_request` | grep `join-request` → هیچ | فقط در کد | عضویت دعوت | افزودن use-case + API | D07 | P0 | درخواست ارسال‌شده/عضو/تکمیل/لغو/پایان جدا |
| INV-23 | دامنهٔ پذیرش سانس | — | `decideAdmission` و `tryReserveSeat` تست واحد دارند؛ به مسیر وب وصل نیستند | `packages/core/src/occurrence/occurrence.domain.ts` | — | `occurrence` | `occurrence.domain.test.ts` | فقط در کد | — | وصل به API عضویت | D07 | P0 | ظرفیت منفی یا عضویت تکراری نشود |
| INV-24 | جدول سانس (`occurrence`) | — | جدول و ایندکس یکتای `occurrence_plan_starts_live_uq` هست؛ خواندن از آن در CD بعدی | `packages/db/src/schema/occurrence.ts` | — | `occurrence` | schema | فقط در کد | سانس دعوت | استفاده در D07/D08 | D07 | P0 | سانس منطبق با گزینه |
| INV-25 | افزودن به پلن (توقف) | — | جدول `plan_stop` هست؛ در هیچ کد برنامه‌ای استفاده نمی‌شود | `packages/db/src/schema/plan.ts` · `planStop` | — | `plan_stop` | grep `planStop` → فقط schema | فقط در کد | افزودن سانس به پلن دعوت | افزودن use-case اتمیک و idempotent | D08 | P0 | دوبار کلیک/retry یک توقف بسازد |
| INV-26 | پیش‌نویس خصوصی پلن | `/plans/new` | ویزارد ۵ مرحله‌ای؛ `create-draft.usecase.ts` | `plans/new/new-plan-form.tsx` | `/api/plans` | `plan`, `price_tier` | E2E پیشین ۲۰/۲۰ | فعال و تست‌شده | — | استفاده به‌عنوان مقصد «پلن جدید» | D08 | P0 | پیش‌نویس خصوصی سازگار با مدل فعلی |
| INV-27 | قیمت و سانس در پلن | — | `priceTier` در create/get/update-draft وصل است | `create-draft.usecase.ts:204` · `get-plan.usecase.ts:126` | `/api/plans` | `price_tier` | grep | فعال و تست‌شده | قیمت و واحد دعوت | حفظ | D07, D12 | P0 | قیمت نامعلوم رایگان نیست |
| INV-28 | مکان پلن و محرمانگی | `/plans/[id]` | `addressExact` فقط پس از `isRevealedNow`؛ `addressBand` همیشه | `plans/[id]/page.tsx:144` · `disclosure.domain.ts` | — | `plan_location` | `disclosure.domain.test.ts` | فعال و تست‌شده | محل محرمانه دعوت | حفظ؛ افزودن توضیح زمان آشکار شدن | D06 | P0 | فقط محدودهٔ مجاز + زمان آشکار شدن |
| INV-29 | سیاست نمایش مکان | `/plans/new` | `addressRevealOffset` و `linkRevealOffset` در فرم میزبان | `new-plan-form.tsx:385` | `/api/plans` | `plan_location` | grep | فعال و تست‌شده | — | حفظ | D12 | P1 | اعتبارسنجی سیاست نمایش |
| INV-30 | حریم خصوصی پلن | — | پلن خصوصی از `devListPublishedPublic`، کشف و snapshot حذف می‌شود | `packages/core/src/discovery/privacy.test.ts` | — | — | `privacy.test.ts` | فعال و تست‌شده | — | حفظ؛ افزودن تست دعوتی | D06 | P0 | پلن دعوتی در هیچ شمارش/پیشنهاد/کش ظاهر نشود |
| INV-31 | ذخیرهٔ شخصی | `/plans/[id]` | `SavePlan` برای کاربر واردشده | `plans/[id]/save-plan.tsx` | `/api/profile/saved` | — | grep | فعال و تست‌شده | ذخیرهٔ دعوت | جدا نگه داشتن از عضویت و افزودن به پلن | D11 | P1 | لینک عمومی فقط وضعیت قابل اشتراک |
| INV-32 | اشتراک و لینک عمومی | `/share/[token]` | صفحهٔ اشتراک با توکن | `apps/web/src/app/share/[token]/page.tsx` | — | — | grep | ناقص | اشتراک دعوت | بازبینی مجوزسنجی گیرنده؛ حذف اطلاعات خصوصی از URL | D11 | P1 | توکن/آدرس خصوصی در URL و پیش‌نمایش نباشد |
| INV-33 | دعوت‌نامه | `/invite/[id]` | توکن هش‌شده، grant cookie، `hasPlanAccessGrant` | `apps/web/src/lib/invite.ts` | `/api/plans/[id]/…` | `invitation` | تست دعوت | فعال و تست‌شده | دعوت دعوت | حفظ | D06, D11 | P0 | پلن دعوتی غیرقابل کشف |
| INV-34 | مکان مکمل (کافه/غذا/شیرینی) | — | هیچ لایهٔ مکان مکمل یا «قبلش/بعدش کجا بریم» نیست | — | — | — | grep → هیچ | غایب پس از جست‌وجو | لایه‌های کافه/کباب/شیرینی دعوت | افزودن لایهٔ مستقل از نتایج اصلی | D09 | P1 | لایه مستقل خاموش/روشن؛ نبود داده صریح |
| INV-35 | مسیر و چند توقف | — | مسیریابی در UI مصرف نمی‌شود؛ `/api/geo/direction` و `/api/neshan/direction` هست | `apps/web/src/app/api/geo/direction/route.ts` | `/api/geo/direction` | — | grep مصرف‌کننده → هیچ | فقط در کد | مسیریابی دعوت | اتصال به D10؛ در نبود سرویس فاصلهٔ مستقیم با برچسب | D10 | P1 | تأخیر = پایان توقف + سفر + حاشیه − شروع بعدی |
| INV-36 | جست‌وجوی مکان | — | `/api/geo/search` و `/api/neshan/search` هست؛ UI مصرف نمی‌کند | `apps/web/src/app/api/geo/search/route.ts` | `/api/geo/search` | — | grep | فقط در کد | جست‌وجوی مکان دعوت | اتصال به انتخاب محله/مکان | D02, D09 | P1 | انتخاب محله دوربین را جابه‌جا کند |
| INV-37 | وضعیت سرویس نقشه | — | `/api/geo/status` بدون کلید برمی‌گردد | `apps/web/src/app/api/geo/status/route.ts` | `/api/geo/status` | — | `curl` | فعال و تست‌شده | — | حفظ | D06 | P0 | در خرابی نقشه، فهرست و اقدام فعال بماند |
| INV-38 | نقشهٔ نشان | `/discover?view=map` | `NeshanMap` با SDK پویا؛ در نبود کلید `NeshanMapFallback` | `apps/web/src/components/map/neshan-map.tsx` | — | — | grep | ناقص | نقشهٔ دعوت | افزودن پیام «نقشه بارگذاری نشد» + تلاش مجدد | D06 | P0 | خطای نقشه فهرست را از کار نیندازد |
| INV-39 | انتخابگر مکان | `/plans/new` | `LocationPicker` با `onPick(lat,lng)` | `apps/web/src/components/map/location-picker.tsx` | — | — | grep | فعال و تست‌شده | — | حفظ | D12 | P1 | پین دستی در نبود GPS |
| INV-40 | تقویم | `/calendar` | تقویم جلالی روی پلن‌های منتشرشده | `apps/web/src/app/(product)/calendar/page.tsx` | — | `collectDiscoveryPlans` | grep | فعال و تست‌شده | تقویم دعوت | حفظ | D03 | P0 | نمایش جلالی با Asia/Tehran |
| INV-41 | گزارش کیفیت دادهٔ مدیریت | `/admin/discovery` | صفحهٔ مدیریت کشف | `apps/web/src/app/(product)/admin/discovery/page.tsx` | `/api/internal/admin/*` | — | grep | ناقص | — | افزودن رکورد ناقص به گزارش موجود | D12 | P1 | رکورد ناقص در گزارش کیفیت داده دیده شود |
| INV-42 | تحلیلی رفتاری | — | هیچ رویداد `discovery_view`/`filter_applied`/… نیست | — | — | — | grep → هیچ | غایب پس از جست‌وجو | — | افزودن با سیستم فعلی؛ بدون دادهٔ حساس | D01–D08 | P0 | موفقیت از تأیید سرور؛ retry دوباره شمرده نشود |
| INV-43 | دادهٔ زندهٔ Postgres | — | `dataWired: false`؛ جهان زنده `[]`؛ فقط دادهٔ نمونهٔ توسعه | `packages/core/src/discovery/source.ts` | `/api/discovery` | — | `curl /api/discovery` | ناقص | — | ثبت صادقانه؛ ادعای بسته‌شدن نکن | D01–D12 | P0 | دادهٔ نمونه با برچسب «نمونه/توسعه» |
| INV-44 | دادهٔ نمونهٔ هفته | `/discover` | ۱۲ رکورد نسبی با مختصات واقعی تهران؛ `demo: true` | `packages/core/src/discovery/demo-week.ts` | — | — | `demo-week` تست | فعال و تست‌شده | — | حفظ؛ استفاده به‌عنوان دادهٔ ساختگی ثابت | D01–D12 | P0 | دادهٔ ساختگی ثابت برای قبل/بعد |
| INV-45 | محدودیت نرخ | `/api/discovery` | ۱۲۰ درخواست در ۶۰ ثانیه به‌ازای IP؛ `no-store` | `apps/web/src/app/api/discovery/route.ts` | `/api/discovery` | — | grep | فعال و تست‌شده | — | حفظ | D02 | P0 | پاسخ منقضی اعمال نشود |
| INV-46 | ورود و بازگشت | `/auth` | OTP شش‌رقمی؛ `next` اعتبارسنجی‌شده | `apps/web/src/lib/auth.ts` | `/api/auth/*` | — | تست auth | فعال و تست‌شده | ورود دعوت | بازگشت به انتخاب قبلی؛ بدون نهایی‌سازی خودکار | D07 | P0 | پس از ورود عملیات مالی خودکار نهایی نشود |
| INV-47 | پروفایل و علایق | `/profile` | علاقه‌ها و شهر ذخیره‌شده؛ `getPersonalizationForUser` | `apps/web/src/lib/profile` | `/api/profile/*` | — | grep | فعال و تست‌شده | تنظیم علایق دعوت | حفظ | D02 | P0 | علاقه فقط نرم، هرگز سخت‌فیلتر |
| INV-48 | اعلان | `/notifications` | درون‌برنامه‌ای + مسیر تحویل | `packages/core/src/notification` | `/api/notifications` | `device_subscription` | تست | ناقص | — | خارج از دامنهٔ این دستور | — | — | — |
| INV-49 | بلیت و اسکن | `/tickets`, `/scan` | بلیت ورود با QR و HMAC؛ اسکنر میزبان | `packages/core/src/check-in` | `/api/tickets`, `/api/check-in` | `ticket` | ۲۳ تست | فعال و تست‌شده | — | حفظ؛ D08 بلیت نمی‌خرد | D08 | P0 | افزودن به پلن ظرفیت نمی‌گیرد |
| INV-50 | سفارش و پرداخت | — | `order` و `ledger` در core؛ مسیر خرید کامل نیست | `packages/core/src/order` | — | `order` | grep | ناقص | رزرو دعوت | خارج از دامنهٔ P0؛ فقط «رزرو» به‌عنوان اقدام | D07 | P0 | رزرو تأییدشده از سرور |
| INV-51 | لغو و آرشیو پلن | `/plans/manage` | مسیرهای cancel/archive | `apps/web/src/app/api/plans/[id]/cancel` | `/api/plans/[id]/cancel` | `plan` | grep | فعال و تست‌شده | لغو دعوت | حفظ؛ علامت لغو در پیش‌نویس | D11 | P1 | لغو سانس در پیش‌نویس علامت بخورد |
| INV-52 | گروه و کانال | `/groups`, `/groups/new` | ساخت گروه با نشان و `joinPolicy` | `groups/new/new-group-form.tsx` | `/api/groups` | `channel` | E2E گروه ۹/۹ | فعال و تست‌شده | — | حفظ | — | — | — |
| INV-53 | مجوز میزبان | `/plans/[id]` | `isHost`/`canManage`؛ `PlanHostActions`، `DiscountManager`، `SplitManager` | `plans/[id]/page.tsx` | `/api/plans/[id]/*` | — | grep | فعال و تست‌شده | میزبان دعوت | حفظ | D12 | P1 | فقط میزبان ویرایش کند |
| INV-54 | گزارش تخلف | `/plans/[id]` | `ReportPlan` برای کاربر واردشده | `plans/[id]/page.tsx` | `/api/reports` | `report` | grep | فعال و تست‌شده | — | حفظ | — | — | — |
| INV-55 | مسیرهای مدیریت | `/admin/*` | ۲۱ پیشوند محافظت‌شده در middleware | `apps/web/src/middleware.ts` | `/api/internal/admin/*` | — | تست قرارداد ۳تایی | فعال و تست‌شده | — | بازطراحی نشود (بند ۳.۶) | — | — | — |

## یادداشت‌های ممیزی

- **دو سطح نقشهٔ جدا:** `/discover?view=map` (فیلتردار) و `/map` (بی‌فیلتر) هیچ state مشترکی ندارند. این نقض مستقیم D04/D05 است و باید یکی شوند.
- **`plan_stop` بی‌مصرف:** جدول توقف وجود دارد ولی هیچ use-case یا API آن را نمی‌نویسد؛ D08 باید روی همین جدول ساخته شود.
- **`occurrence` و `plan_join_request` بی‌مصرف در وب:** دامنهٔ `decideAdmission`/`tryReserveSeat` تست دارد ولی به هیچ مسیر وب وصل نیست.
- **دکمهٔ پیوستن مسدود:** `plans/[id]/page.tsx` دکمهٔ «پیوستن به پلن» را همیشه `disabled` نشان می‌دهد.
- **`when=weekend` در کپی هست ولی در فیلتر بار نیست:** کلید `when_weekend` در `discover-copy.ts` تعریف شده و `WHEN_OPTIONS` آن را ندارد.
- **دادهٔ زنده وصل نیست:** `dataWired: false` و جهان زنده خالی است؛ این شکاف باید صادقانه ثبت شود و ادعای بسته‌شدن آن نشود.
- **بدون تحلیلی رفتاری:** هیچ‌یک از رویدادهای بند ۵ وجود ندارد.
- **بدون خوشه، بدون «جست‌وجو در این محدوده»، بدون «موقعیت من»، بدون پنل پایین سه‌حالته.**
