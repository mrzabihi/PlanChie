# PlanChie-Engineering-Blueprint
## پلن‌چیه؟ — نقشهٔ فنی جامع و زندهٔ پلتفرم

> **وضعیت:** زنده — با هر فاز توسعه به‌روز می‌شود (سیاست در انتهای سند).
> **آخرین به‌روزرسانی:** ۲۰۲۶-۱۲-۰۷ · حلقهٔ TD بسته شد (TD-01..TD-14 ✅) · گذرنامهٔ J4 ✅ · پلن‌ساز J2 ✅ · آخرین commit: 22624fb
> این سند فراتر از RFP/PRD است: چیزی که *واقعاً ساخته شده* را با جزئیات فنی توصیف می‌کند؛
> نه چیزی که قرار است ساخته شود (آن در docs/architecture و ADRهاست).
> مراجع: `PRODUCT_MASTER_PLAN_CHIYE.md`، `PLANCHIYE_RFP_PRD_MASTER_V2.md`،
> `PLANCHIE_GINI_PRODUCT_WORKFLOW_GHERKIN_BLUEPRINT.md`، `PLANCHIE_JTBD_SPECIALIST_MASTER_V5.docx`،
> `PlanChie-Map-Simo.md`، `docs/decisions/ADR-*`، `docs/product/jtbd-v5-traceability.md`.

---

## ۱. محصول در یک نگاه

پلتفرم **کشف تجربه و برنامه‌ریزی جمعی** فارسی/راست‌به‌چپ (RTL-first).
موجودیت مرکزی **Plan** است — نه رویداد، نه رزرو. شمال‌ستاره: تعداد مشارکت‌های تکمیل‌شده در هفته.
قایق ارزش: جرقه ← کشف ← تصمیم ← پلن ← دعوت ← تجربه ← خاطره ← کشف بهتر.
حلقهٔ امسال (TD): «الان این دور و بر چه خبره؟» — کشف مکان و زمان در یک صفحه، همیشه از دادهٔ واقعی.

| محور | تصمیم |
|---|---|
| زبان محصول | فارسی، RTL، Mobile-First، ضعیف‌شبکه-اول، WCAG 2.2 AA |
| بازیگران | مهمان (بدون ثبت‌نام: کشف/مجله)، کاربر ثبت‌نامی، هاست/هم‌برگزار، curator، admin |
| مدل قیمت | تعداد زیادی تجربهٔ رایگان؛ بلیت‌دار شفاف؛ «پرداخت فقط پس از تأیید سمت سرور» |
| آزمون اخلاقی | هر دادهٔ زمانی/مکانی/قیمتی منبع+`checked_at` دارد؛ هیچ ساختگی در production |

---

## ۲. نوع معماری

**مونولیت ماژولار + لمینت دامنه‌محور (modular monolith with domain slices).**

یک سرویس web، چهار لایهٔ جداشدنی درون یک مخزن (هیچ microservice در v1 — تصمیم کارنامه):

```
apps/web/src/app/api/*          ← لایهٔ HTTP (route handlers به‌عنوان adapters نازک)
packages/core/src/{plan,auth,magazine}/*.usecase.ts  ← لایهٔ دامنه (usecase خالص، قابل تست بدون HTTP)
packages/db/src/schema + migrations                    ← لایهٔ داده (Drizzle ORM روی Postgres)
apps/web/src/app/*, components/*                        ← لایهٔ UI (React Server Components + islands)
```

- **الگوی ارتباطی:** request/response همگام (REST-ish JSON) + کوکی سشن؛ رویدادهای async فقط
  جایی که لازم است (R6+)، در ابتدا صف‌های درون‌پروسه‌ای. مقیاس‌دهی بعداً با استخراج sliceها
  به سرویس جدا (مسیر از پیش ترسیم‌شده، نه اجراشده).
- **اصل جدایی:** نیت از مکانیزم. دامنه به فایل/شبکه وابسته نیست؛ policyها در
  `packages/core`، عرضه در adapters. مهاجرت PostGIS (ADR-0015) فقط یک فایل core را عوض می‌کند.
- **قراردادهای سخت:** state machineها (draft→published→full→in_progress→completed→cancelled)،
  idempotency کلیددار برای همهٔ عملیات پولی/عضویت، invariants به‌صورت CHECK دیتابیس (نه فقط کد).

---

## ۳. زبان‌ها و استک

| لایه | فناوری | نسخه | چرا |
|---|---|---|---|
| زبان | TypeScript (strict, ESM) | 5.x | تک‌زبانه کل استک |
| فرانت‌اند | Next.js App Router | 15 | SSR/RSC + PWA در یک چارچوب؛ تصمیم ADR-0001 |
| UI | React | 19 | `inert` نیتیو برای کاروسل/دیالوگ |
| دیتابیس | PostgreSQL | 16 | تراکنش + CHECK invariants + pgvector |
| ORM/مهاجرت | Drizzle ORM + drizzle-kit | آخر | SQL شفاف، migration ژورنالی |
| وکتور | pgvector | ملحق به 16 | توصیه‌گر ۳لایه (فاز آتی) |
| تست | Vitest | 3 | واحد/انتگراسیون؛ تست‌های دامنه بدون DB |
| رانتایم | Node | 20 | LTS |
| Package | pnpm workspaces | 9 | مونوریپو |
| موشن | GSAP (budget محدود) | 3 | فقط میکرواینترکشن؛ بدون وابستگی بحرانی |

ADRs موجود: `docs/decisions/` — 0001..0015 (استک، دامنه، انتشار، مالکیت داده، دعوت،
مجله، کاروسل، ژئو). هر تصمیم معماری جدید الزاماً یک ADR می‌گیرد.

---

## ۴. ساختار مخزن

```
d:\PlanChie
├─ apps/web/                     ← اپلیکیشن (Next)
│  ├─ src/app/
│  │  ├─ (marketing)/            ← لندینگ + مجله‌ی عمومی (/magazine)
│  │  ├─ (auth)/auth/            ← ورود OTP تلفن
│  │  ├─ (product)/              ← پوستهٔ اپ: home, discover, groups, plans, profile, admin, magazine
│  │  ├─ api/                    ← ۲۱ مسیر API (لیست در §۷)
│  │  ├─ off‌line? / PWA         ← manifest, sw.js, icons
│  │  └─ globals.css             ← توکن‌های طراحی (see §۹)
│  ├─ src/components/            ← layout, landing, motion, theme, magazine
│  ├─ src/lib/                   ← worlds، brand، utils
│  └─ public/brand/              ← دارایی‌های برند (hero, no3, no4/map…)
├─ packages/core/                ← دامنهٔ خالص
│  └─ src/{plan,auth,magazine,discovery,channel,occurrence,view-key,disclosure,check-in,order,search,device-subscription,operations,channel-admin}/  ← usecaseها + dev-store + تست‌ها
├─ packages/db/                  ← schema (Drizzle) + migrations/0000..0015
├─ docs/decisions/               ← ADRها
├─ docs/architecture/            ← پیش‌اسپک معماری (00-08)
├─ docs/product/                 ← traceability، پذیرش‌ها
└─ (ریشه) اسناد منبع + PlanChie-Engineering-Blueprint.md (همین فایل)
```

---

## ۵. دامنه (packages/core)

- **غیرقابل‌نقض‌ها در core انکود شده‌اند:** کسب صندلی (`seats_taken`) با قید ظرفیت،
  وضعیت‌پرداخت = نتیجهٔ تأیید سمت سرور، پلن خصوصی هرگز در هیچ read-model عمومی.
- **usecaseهای فعال:** `create-draft`، `update-draft`، `publish-plan`، `cancel-plan`،
  `get-plan`، `list-my-plans`، `host-dashboard`، `create-report` (پلن)؛
  `editorial`، `showcase-conversion` (مجله)؛ OTP `request`/`verify` (auth).
- **dev-store:** در حالت بدون دیتابیس (`ENV=dev`) یک store درون‌حافظه با همان قرارداد؛
  هر داده در آن برچسب دمو دارد (**نمونه/توسعه**) و هیچ‌وقت به‌عنوان دادهٔ واقعی نمایش نمی‌شود.
- **قاعدهٔ ۵ (شهود داده):** هر جا datum زمانی/قیمتی/مکانی است → `source`, `checked_at`,
  `confidence`, `recheck_due` همراه آن است یا همان‌جا تولید محاسباتی شفاف می‌شود.

---

## ۶. دیتابیس (packages/db)

### جدول‌ها (۲۰ جدول)

| Domain | جدول‌ها |
|---|---|
| Identity | `user`, `session`, `otp_challenge`, `user_preference` |
| Plan | `plan`, `plan_location`, `plan_stop`, `price_tier`, `place`, `report` |
| Occurrence (CIMO) | `occurrence` (نوبت زمان‌دارِ پلن), `plan_join_request` (درخواست پذیرش) |
| Access (CIMO) | `view_key` (کد ۶رقمی هش‌شدهٔ دعوت), `view_grant` (ثبت مشاهده) |
| Disclosure (CIMO) | `disclosure_policy` (قواعد افشای زمان‌بندی‌شده), `disclosure_release` (لاگ افشا) |
| Ticket/Check-in (CIMO) | `ticket.occurrence_id` (بلیت نوبت‌محور), `check_in` (اسکن ورود با dedup یکتا) |
| Order (CIMO) | `order.occurrence_id` (سفارش/هولد صندلی نوبت‌محور) |
| Search (CIMO) | `plan.search_normal`, `channel.name_normal`, `user.name_normal` (pg_trgm GIN) |
| Notification (CIMO) | `device_subscription` (Web Push: endpoint/p256dh/auth) |
| Operations (CIMO) | `operations` readmodel («همین الان چه خبره؟») — pure, over occurrence/order/ticket/request |
| Channel admin (CIMO) | `channel-admin` readmodel (کانال‌های من) — per-channel پلن/نوبت/درخواست/درآمد/ورود + قیف مشارکت + خروجی CSV |
| Membership | `plan_membership`, `invitation`, `invite_session` |
| Commerce | `order`, `payment`, `ticket` |
| Magazine | `magazine_article`, `magazine_article_version`, `magazine_slug_history`, `magazine_publish_log`, `magazine_showcase_slot`, `magazine_league`, `magazine_conversion_event` |
| System | `audit_log` |

### ستون‌های کلیدی `plan` (هفت محور مستقل: همهٔ ترکیب‌ها مجاز)

`delivery_mode` (onsite/online/hybrid) · `visibility` (public/private) · `price_model`
(free/paid) · `join_policy` (open/approval/invite) · `host_model` (individual/team) ·
`status` (draft→…→cancelled) · `timing` (moment/schedule) · `scope` (self/group/community/tribe)
+ `starts_at/ends_at` (tz-aware) · `capacity/seats_taken` · `world` (۱ از ۷) · `tags`.

### Invariants (در خود دیتابیس — نه فقط کد)

- `seats_taken <= capacity` (any oversell فیزیکی ناممکن)
- `seats_taken >= 0`؛ `capacity > 0`
- پرداختیِ نامحدود بدون تأیید میزبان ممنوع
- `published_at` دقیقاً وقتی set که وضعیت published یا بعد از آن
- پلن خودی (self) نمی‌تواند بلیت عمومی بفروشد
- مختصات: جفت کامل یا هیچ (0007: `(lat IS NULL) = (lng IS NULL)`)
- مکان عمومی (place.is_public) هرگز `address_exact` ندارد

### Migrationها (ژورنالی — فقط ژورنال‌شده اجرا می‌شود)

`0000_extensions` (pgvector) → `0001_init` → `0002_invariants` → `0003_r2_publish` →
`0004_plan_dimensions` → `0005_magazine` → `0006_plan_source` → `0007_geo_discovery` →
`0008_channel` (CIMO: `channel` + `channel_member` + `user.handle`) →
`0009_occurrence` (CIMO: `occurrence` + `plan.channel_id`) →
`0010_join_request` (CIMO: `plan_join_request`) →
`0011_view_key` (CIMO: `view_key` + `view_grant`) →
`0012_disclosure` (CIMO: `disclosure_policy` + `disclosure_release` + `occurrence.disclosure_policy_id`) →
`0013_ticket_checkin` (CIMO: `ticket.occurrence_id` + `check_in` dedup) →
`0014_order_occurrence` (CIMO: `order.occurrence_id`) →
`0015_search` (CIMO: pg_trgm + `search_normal`‌ها + `device_subscription`).
(ایندکس‌های bbox + `plan_world_starts_idx`). انضباط: هر migration idempotent؛
دستورهای `CREATE EXTENSIONS` اول؛ invariants آخر؛ روی ماشین بدون PG فقط تأیید استاتیک،
اجرا در CI (یافتهٔ محیطی).

### ژئو (تصمیم ADR-0015)

مختصات `numeric(9,6)`؛ فیلتر bbox + Haversine در core؛ PostGIS فقط در مقیاس ~۵۰هزار ردیف
یا کوئری‌های شکل/مسیر — مسیر ارتقا یک فایل.

---

## ۷. API (apps/web/src/app/api)

| روش | مسیر | دسترسی |
|---|---|---|
| POST | `/api/auth/otp/request` · `…/verify` | عمومی (rate-limited) |
| POST | `/api/auth/logout` | سشن |
| GET | `/api/health` · `/api/ready` | عمومی |
| GET/POST | `/api/plans` | خواندن: عمومی (فقط published+public)؛ ساخت: کاربر |
| GET/DELETE | `/api/plans/[id]` · `/api/plans/[id]/cancel` · `…/publish` | میزبان/میزبانان |
| GET | `/api/reports` | ادمین |
| GET | `/api/admin/channels/export` | ادمین (CSV گزارش کانال‌ها) |
| GET | `/api/magazine/articles` · `…/[id]` · `…/showcase` · `…/mine` | عمومی/نویسنده |
| POST | `/api/magazine/articles` · `…/[id]/submit` | نویسنده/ویراستار |
| POST | `/api/magazine/articles/[id]/review` · `…/publish` · `…/report` | ویراستار/ادمین |
| GET | `/api/magazine/review-queue` · `/api/magazine/staff` | ویراستار/ادمین |

**قراردادهای مشترک:** تمام پاسخ‌ها JSON؛ خطا `{error: {code, message}}`؛ عملیات پول/عضویت
idempotent با کلید؛ پلن خصوصی 404 برای غیرمجاز (وجود آن لو نمی‌رود).

---

## ۸. فرانت‌اند (apps/web)

### درخت مسیرها

`/` (لندینگ: کاروسل ۵ بنری W3C + مسیر + جهان‌ها + نمونه‌ها + میزبان + FAQ) ·
`/auth` (OTP) · `/home` · `/discover` · `/groups` · `/plans/new` (ویزارد ۵قدم) ·
`/profile` · `/magazine` (ویترین + مطلب) · `/magazine/write` · `/admin/magazine` ·
`/admin/operations` (مرکز عملیات) · `/admin/channels` (کانال‌های من) ·
`/api/*` · آفلاین/PWA (`manifest.ts`, `sw.js`).

### CSS (سه سطح + توکن)

- `globals.css`: توکن‌ها (`--color-*` پالت برندبوک Cream/Gold/Earth/Ink + Night؛
  `--glass-*`؛ `--container-max: 1180px`؛ تم `data-theme="day|night"` روی `<html>` + localStorage
  با اسکریپت ضدفلش). کلاس‌های پایهٔ تکراری (`.btn`, `.chip`, `.field`) فقط اینجا.
- `(marketing)/landing.css` + `magazine.css`: سطوح بازاریابی.
- `(product)/app.css` + `admin.css` + `write.css`: سطوح اپ.
- فونت‌ها: **Bonyan Light** (تیترها) + **Dana**/**Vazirmatn** (بدنه). آیکون‌ها SVG inline.
- قانون: قبل از تعریف کلاس جدید، `globals.css` را grep کن (یافتهٔ QA #14).

### اصول UI

- شیشهٔ مایع (glass) کم‌استفاده و فقط لایهٔ تزئینی با fallback `@supports`.
- `--color-focus` تعریف‌نشده → همیشه `var(--color-focus, var(--color-action))`.
- موشن: `prefers-reduced-motion` اول؛ Reveal مبتنی بر IntersectionObserver؛ GSAP بودجه‌ای.
- RTL: اسکرول افقی `direction: rtl` → `scrollLeft ∈ [-W, 0]`؛ ArrowLeft = «بعدی».
- کاروسل تعامل: `scroll-snap-type: x proximity` + tween اختصاصی rAF + settle-snap (ADR-0014).

### PWA

`manifest.ts` (نمایش پین لاگو)، `sw.js` (cache استراتژی)، iconهای 192/512،
splash mascot. `images.unoptimized: true` در next.config (یافتهٔ کیفیت آلفای WebP).

---

## ۹. امنیت و حریم (خلاصهٔ اجراشده)

- احراز: OTP پیامکی (کد ۶رقمی، ۱۰ تست XSS روی sanitizer، نرخ محدود)؛ سشن httpOnly.
- سطح‌دهی: guest/member/host/curator/admin به‌صورت matrix — گیت در route handlers + usecase.
- دعوت رمزدار: صفر بایت دادهٔ پلن پیش از تأیید رمز سمت سرور (طراحی § J2؛ ساخت TD).
- حریم پیش‌فرض: بدون فید عمومی/دنبال‌کردن/موقعیت زنده؛ مختصات دقیق فقط برای عمومیِ مجاز.
- OWASP ASVS به‌عنوان checklist مستمر (TD-12).

---

## ۱۰. تست و گیت‌ها

- Gates (باید سبز قبل از اعلام انجام): `pnpm typecheck` (tsc -b + tsc -p apps/web) و `pnpm lint` (eslint).
- Vitest از **ریشه** (`npx vitest run` از `d:/PlanChie` — globهای root-relative).
- تست‌های دامنه بدون DB (store تزریقی)؛ invariants در CI اجرا می‌شوند.
- تست مرورگر: Desktop/Mobile(widths 320..1440)/PWA/کیبورد/دو-تم/reduced-motion؛
  بدون اعلام «بدون باگ» — عدد و مدرک، نه تعارف.

---

## ۱۱. نقشهٔ راه

- **R0** Blueprint تأیید شد؛ **R1** فونداسیون بسته شد؛ **R2** پلن onsite بسته شد
  (پابلیش/کنسل/داشبورد)؛ **مجله (برش عمودی)** بسته شد؛ **لندینگ بازسازی** بسته شد.
- **CIMO (Channel→Plan→Occurrence→Ticket→Check-in، `PlanChie-CIMO-Channels-Tickets.md`):**
  CD-00..CD-08 ✅ — کانال/نوبت/درخواست/بلیت+QR/پرداخت+ظرفیت/جست‌وجو/پنل عملیات زنده +
  کانال‌های من + گزارش امنیت/عملکرد/طراحی (`docs/cimo/phase-8-final-report.md`).
  عقب‌ماندهٔ صادق: SSE زنده + نقش‌های ریزدانه (نیازمند PG واقعی + بازطراحی auth).
- **TD (کشف مکان و زمان، PlanChie-Map-Simo.md) — بسته شد:**
  TD-01 معماری+DB ژئو ✅(0007+ADR-0015+این سند) → TD-02 API/discovery ✅ → TD-02b دادهٔ دمو ✅ →
  TD-03 صفحهٔ خانه «همین دور و بر چه خبره؟» ✅ → TD-04 نقشه+کارتی ✅(فیلتر when/world/delivery/price
  + سوییچ کارتی/نقشه با fallback صادقانه بدون کلید نشان) → TD-05
  آب‌وهوا ۱۲ مقصد ✅(کاتالوگ+weatherCodeFa در core؛ UI «هوای مقصدها» روی خانه با وضعیت صادقانهٔ
  «بدون دادهٔ زنده» چون اتصال Open-Meteo نیازمند تأیید مالک است؛ «پلن‌های اینجا»→/discover?lat/lng/radiusKm) →
  TD-06 تقویم جلالی ✅(ماژول jalaali خالص+تست ۱۱، صفحهٔ /calendar + ورودی خانه) →
  TD-07 زنده ✅(live از ساعت سرور مشتق می‌شود نه hardcode — source.ts → isLive؛ برچسب
  «زنده»+«طبق برنامه در حال برگزاری · تا [پایان]» روی کارت؛ تست source.test.ts) →
  TD-08 غافلگیرم کن ✅(surprise.ts قاعده‌بیان/بذر روزانه + collectSurprise +
  دکمهٔ «غافلگیرم کن» در discover با reason_fa و بستن؛ hard filterها هرگز نقض نمی‌شوند؛ تست ۷) →
  TD-09 موشن → TD-10 PWA ✅(manifest/sw/splash موجود بود؛ اضافه شد NetworkStatus —
  بنر صادقانهٔ «آفلاین هستی — برای دیدن وضعیت تازه دوباره وصل شو» + refresh خودکار هنگام وصل مجدد) →
  TD-11 ادمین ✅(`/admin/discovery` — عملیات محتوای کشف؛ snapshot صادقانهٔ `collectDiscoveryContentSnapshot`
  + نکتهٔ «ویرایش هنوز متصل نیست»؛ gate ادمین؛ لینک متقابل با مرکز عملیات) →
  TD-12 امنیت/حریم ✅(تست privacy.test.ts: پلن خصوصی هرگز در read-path/شمار/اسنپ‌شات نشت نمی‌کند؛
  audit: بدون navigator.geolocation، localStorage فقط تم+علاقه‌ها؛ route هواشناسی موجود اما عمداً
  متصل نیست تا تأیید مالک برای تماس با Open-Meteo) →
  TD-14 تست/QA/گزارش پذیرش ✅(`docs/td-qa/visual-qa-report.md`؛ ۲۱۹ تست/۲۴ فایل + typecheck + lint
  سبز؛ ۱۳ اسکرین‌شات موبایل(390)/دسکتاپ(1440)؛ رفع باگ typecheck در `devCreatePlan` — فیلدهای
  `timing`/`scope` در بدنه پیش‌فرض داشتند اما در نوع ورودی الزامی بودند؛ حالا اختیاری با پیش‌فرض). **حلقهٔ TD بسته شد.**
- **پیش‌رو:** پروفایل (علایق→غافلگیرم کن ✅) → گذرنامه ✅ → پلن‌ساز ✅ (۵ گام هم‌نام spec: چه تجربه‌ای/
  چه زمانی/کجا/با چه کسانی/با چه هزینه‌ای؛ ذخیرهٔ پیش‌نویس در هر گام = ایجاد در گام ۱ + PATCH در گام‌های بعد؛
  بازبینی فشرده در گام ۵) → دعوت QR/رمز → ادمین کل → مجله فاز بعد (خاطره/لیگ/ویدئو) → R3 (پرداخت، ظرفیت،
  نقشهٔ کامل).

## ۱۲. سیاست به‌روزرسانی این سند

این فایل **زنده** است: هر فاز TD (و هر تغییر معماری/DB/API/فرانت) موظف است بخش مربوطهٔ
همین فایل را در همان فاز به‌روز کند + یک خط در «آخرین به‌روزرسانی» (تاریخ + فاز).
ADRs جدا می‌مانند (جزئیات تصمیم)؛ این سند نقشهٔ کامل وضعیت فعلی است. اسناد منبع برد-برد ندارند:
اگر سند منبع با این سند (وضعیت واقعی) تعارض کند، وضعیت واقعی + ADR حاکم است.