# ۰۱ — نقشهٔ محصول (Product Map)

> **R0 Blueprint · PlanChie? (پلن چیه؟)**
> نسخه ۱.۰ — ۲۰۲۶-۱۱-۲۹ · وضعیت: **در انتظار تأیید مالک محصول**
> مرجع: `PROJECT_KNOWLEDGE.md` §1–§5، §22، §24

---

## ۱. هدف این سند

نقشهٔ محصول پاسخ می‌دهد: **چه قابلیت‌هایی می‌سازیم، برای چه کسی، به چه ترتیبی، و مرز MVP کجاست.**
این سند ورودی مستقیم سند ۰۶ (Story Map) و ۰۹ (Delivery Plan) است.

---

## ۲. محصول در یک جمله

> پلتفرمی که هر کسی با هر سلیقه و حال‌وهوا بتواند مرتبط‌ترین و نزدیک‌ترین **پلن** را پیدا کند، خودش بسازد، یا به پلن دیگران بپیوندد — و در نهایت تجربه‌ای واقعی و مشترک داشته باشد.

**موجودیت مرکزی: Plan.** نه Event، نه Booking، نه Listing.

---

## ۳. زنجیرهٔ ارزش و جایگاه هر قابلیت

```
Inspiration ──► Discovery ──► Decision ──► Planning ──► Invitation ──► Experience ──► Memory ──► Better Discovery
   مجله          کشف/جستجو     جزئیات پلن     پلن‌ساز       دعوت/رأی       حضور/چک‌این     بازخورد/سلیقه     پیشنهاد بهتر
```

| مرحله | قابلیت‌های محصول | Context دامنه |
|---|---|---|
| Inspiration | مجله، مقاله، Edit، Worlds | Editorial/Catalog |
| Discovery | جستجو، فیلتر، نقشه، Worlds، پیشنهاد | Discovery, Recommendation |
| Decision | صفحهٔ جزئیات پلن، مقایسه، توضیح پیشنهاد | Plan Management, Recommendation |
| Planning | Plan Builder، Plan Together، رأی/زمان | Plan Management, Membership |
| Invitation | لینک خصوصی، QR، دعوت مهمان | Membership/Invitations |
| Experience | عضویت، پرداخت، بلیت، چک‌این | Ticketing/Payments, Check-in |
| Memory | بازخورد، خاطره، سلیقه | Profile/Taste |
| Better Discovery | پیشنهاد شخصی‌سازی‌شده با رضایت | Recommendation |

> **قاعدهٔ ساختاری:** هیچ مرحله‌ای نباید مرحلهٔ بعد را *الزام* کند. کاربر می‌تواند فقط بگردد و برود (Guest). این تفکیک در معماری و مجوزها اجباری است.

---

## ۴. پنج لایهٔ محصول و مرز هر لایه

| لایه | چه چیزی هست | چه چیزی نیست | Release |
|---|---|---|---|
| **۱. مجله** | نشریهٔ سبک زندگی با مقالهٔ منبع‌دار که به پلن ختم می‌شود | وبلاگ سئویی، محتوای تولیدشده برای کلیک | R3 |
| **۲. کشف** | جستجو/فیلتر/نقشه روی Plan و CatalogItem | دایرکتوری بی‌روح مکان، اپ تخفیف | R3 |
| **۳. پلن‌ساز** | تبدیل خواسته/محدودیت به برنامهٔ شدنی چندتوقفی | تقویم ساده، لیست علاقه‌مندی | R2 (ساخت دستی) → R3 (پیشنهاد) |
| **۴. پلن گروهی** | هماهنگی، رأی، زمان، دعوت با لینک | شبکهٔ اجتماعی، feed، DM | R4 |
| **۵. حمایت/جامعه** | معرفی هنرمند/کسب‌وکار محلی با شواهد کیفیت | badge تزئینی، رتبهٔ خریدنی | R8 |

---

## ۵. ابعاد مستقل Plan — الزام مدل و تست

هر ترکیب از این ابعاد باید **معتبر و تست‌شده** باشد. این جدول مرجع مدل داده، مجوزها و تست‌هاست.

| بُعد | مقادیر | MVP فعال؟ |
|---|---|---|
| Delivery Mode | Onsite / Online / Hybrid | Onsite ✅ · Online = R9 · Hybrid = مدل‌شده، غیرفعال |
| Visibility | Public / Private | ✅ هر دو |
| Price Model | Free / Paid | ✅ هر دو |
| Join Policy | Open / Approval Required / Invite Only | ✅ هر سه |
| Host Model | Individual / Organizer / Organization | Individual ✅ · Organizer = R8 |
| Lifecycle | Draft → (PendingReview) → Published → Full → InProgress → Completed → Cancelled → Archived | ✅ (PendingReview مشروط به D11) |
| Format | One-time / Recurring | One-time ✅ · Recurring = تصمیم باز |

**ترکیب‌های ممنوعه‌ای وجود ندارد.** Private ≠ Paid، Public ≠ Free، Paid ≠ Approval Required.

**ماتریس تست اجباری (R2):** `visibility(2) × price(2) × join(3) = ۱۲ ترکیب` — همه باید ساخته،
ذخیره، و رفتار join/CTA آن‌ها تست شود (سند ۰۶ CREATE-008). `private + open` معتبر است:
Plan در search نیست اما هر کسی با لینک می‌تواند join کند.

### Hard Constraints (هرگز توسط AI یا ranking نقض نمی‌شوند)
این فهرست مرجع تست «hard-constraint violation = 0» در R3 است:

| # | محدودیت |
|---|---|
| HC1 | زمان Plan با availability کاربر تضاد نداشته باشد (اگر کاربر «در دسترس نیست» اعلام کرده) |
| HC2 | بودجهٔ اعلام‌شدهٔ کاربر نقض نشود |
| HC3 | محدودهٔ مکانی/فاصلهٔ قابل‌تحمل کاربر نقض نشود |
| HC4 | Plan لغوشده/تکمیل‌شده/آرشیوشده پیشنهاد نشود |
| HC5 | Plan خصوصی هرگز به غیرمجاز پیشنهاد نشود |
| HC6 | محدودیت سنی/دسترس‌پذیری اعلام‌شده نقض نشود |
| HC7 | Plan با ظرفیت تکمیل‌شده به‌عنوان «قابل join» پیشنهاد نشود |

> هر پیشنهاد باید **توضیح‌پذیر** باشد: کدام نیاز را برآورده کرد و کدام hard constraint را چک کرد.

---

## ۶. شخصا‌ها → Jobs → سطوح محصول

| شخصا | Job اصلی | سطح ورود | اولین ارزش |
|---|---|---|---|
| کاوشگر کنجکاو | «یه چیز تازه کشف کن» | Home/Discover بدون حساب | دیدن یک پلن جذاب |
| برنامه‌ریز لحظه‌ای | «امشب چی کار کنم؟» | Home → mood picker | پیشنهاد قابل اجرا برای امشب |
| جمع‌ساز | «با دوستام هماهنگ کنم» | Create Plan | لینک دعوت که همه بدون نصب باز کنند |
| سلیقه‌جو | «متناسب با سلیقه‌م» | Discover + Taste (opt-in) | پیشنهاد توضیح‌پذیر |
| شرکت‌کننده کم‌حرف | «فقط بیام» | لینک دعوت | Join در دو کلیک |
| مخاطب آنلاین | «از راه دور حضور داشته باشم» | Online Plan (R9) | نشست زمان‌دار امن |
| میزبان مستقل | «پلنم رو منتشر کنم» | Create → Publish | پلن منتشرشده + مدیریت |
| برگزارکننده حرفه‌ای | «چند پلن و تیم» | Organizer (R8) | داشبورد سازمانی |
| Curator/تحریریه | «کیفیت و محتوا» | Admin | انتشار مقاله/پلن تأییدشده |

---

## ۷. درخت متریک (North Star و زیرمتریک‌ها)

**North Star: Verified Completed Participations / Week**
(تعداد مشارکت‌های واقعی و معتبر تکمیل‌شده در پلن‌ها در هر هفته)

```
North Star
├── Supply (عرضه)
│   ├── پلن‌های منتشرشدهٔ فعال
│   ├── پلن‌های تأییدشده با دادهٔ تازه
│   └── برگزارکنندهٔ فعال (≥۱ پلن در ۳۰ روز)
├── Demand (تقاضا)
│   ├── بازدیدکنندهٔ یکتا (Guest + Member)
│   ├── نرخ Discover → Detail
│   └── نرخ Detail → Join/Create
├── Conversion (تبدیل)
│   ├── Join → Membership Confirmed
│   ├── Checkout → Payment Verified
│   └── Invitation → Join
├── Participation (مشارکت)  ← اینجا North Star ساخته می‌شود
│   ├── Check-in موفق
│   ├── Attendance تأییدشده
│   └── No-show rate
└── Retention (بازگشت)
    ├── بازگشت در ۷/۳۰ روز
    ├── بازخورد ثبت‌شده
    └── پلن دوم ساخته/پیوسته
```

**Guardrails (نباید بدتر شوند):** شکایت ایمنی، دادهٔ غلط گزارش‌شده، حادثهٔ افشای Private، خطای پرداخت/بلیت، hard-constraint violation در recommendation (هدف: صفر)، LCP/CLS.

> **ضدتقلب:** «پلن ساخته‌شده» یا «Join» هرگز معادل «تکمیل» نیست. روش تأیید تکمیل = Open Decision (سند ۰۸).

---

## ۸. نقشهٔ قابلیت‌ها (Capability Map)

```
A. هویت و دسترسی
   A1 Guest browsing · A2 ثبت‌نام/ورود · A3 پروفایل · A4 نقش per-Plan · A5 حذف حساب

B. کاتالوگ و محتوا
   B1 CatalogItem (Place/Event/Route/Idea/Guide) · B2 Provenance · B3 Media + حقوق
   B4 Worlds · B5 مجله/مقاله · B6 Edit/مجموعه

C. Plan
   C1 ساخت (wizard) · C2 ویرایش · C3 انتشار/Draft · C4 ابعاد مستقل · C5 PlanStop
   C6 لغو/تکمیل · C7 وضعیت‌های نمایشی

D. کشف و پیشنهاد
   D1 جستجوی فارسی · D2 فیلتر · D3 نقشه · D4 Worlds browse
   D5 Recommendation pipeline · D6 توضیح پیشنهاد · D7 بازخورد پیشنهاد

E. عضویت و دعوت
   E1 Join Open · E2 Join Request/Approval · E3 Invitation link/QR · E4 رأی/زمان
   E5 ظرفیت و waitlist · E6 لغو عضویت

F. پرداخت و بلیت
   F1 Order/Hold · F2 Payment adapter · F3 Webhook/verify · F4 Ticket/QR
   F5 Refund/Cancel · F6 Reconciliation

G. عملیات رویداد
   G1 Check-in (آنلاین/آفلاین) · G2 Attendance · G3 اطلاع‌رسانی · G4 گزارش Host

H. سلیقه و خاطره
   H1 بازخورد · H2 Memory · H3 Taste Profile (opt-in) · H4 کنترل/حذف

I. اجتماعی (opt-in)
   I1 Social affinity · I2 Connection دوطرفه · I3 Block/Report

J. برگزارکننده
   J1 Organizer profile · J2 Organization/تیم · J3 Verification tiers

K. اعتماد و ایمنی
   K1 Report · K2 Moderation workflow · K3 Audit · K4 تعلیق

L. پشتیبانی و ادمین
   L1 Support tickets · L2 Admin/Curator console · L3 Analytics

M. آنلاین/زنده (آینده)
   M1 Online Plan · M2 Live session · M3 Moderation زنده
```

---

## ۹. گراف وابستگی قابلیت‌ها

```
A1 ─┬─► D1 ─► D2 ─► D5 ─► D6
    ├─► B1 ─► B2 ─► C1 ─► C3 ─► D4
    └─► A2 ─► A3 ─► E1 ─► E3 ─► E5
                     │
                     └─► F1 ─► F2 ─► F3 ─► F4 ─► G1 ─► G2
                                                      │
                                          H1 ─► H2 ─► H3 ─► D5 (بهبود)
E3 ─► E4 (رأی/زمان، مستقل از پرداخت)
C3 ─► G3 ─► G1
K1 ─► K2 ─► K3 (مستقل، اما پیش‌نیاز انتشار عمومی)
```

**مسیر بحرانی:** `A1 → B1/B2 → C1 → C3 → D1/D2 → E1 → E3 → F1..F4 → G1 → G2`
هر چیزی خارج از این مسیر می‌تواند موازی یا بعدتر بیاید.

---

## ۱۰. مرز MVP (چه چیزی داخل، چه چیزی خارج)

### داخل MVP (تا R6)
- Guest browsing کامل (Home, Discover, Magazine, Plan Detail)
- ساخت و انتشار Plan آنلاین‌حضوری، رایگان و پولی، Public و Private
- سه سیاست Join (Open/Approval/Invite-only)
- دعوت با لینک و QR، رأی/زمان مهمان بدون ثبت‌نام
- پرداخت با تأیید سمت سرور، بلیت، refund، reconciliation
- Check-in (آنلاین؛ آفلاین در R6 با door test)
- بازخورد و خاطرهٔ خصوصی
- گزارش و moderation پایه
- PWA نصب‌پذیر با fallback آفلاین

### خارج از MVP (صریح)
| مورد | چرا | چه زمانی |
|---|---|---|
| feed عمومی، followers، DM عمومی | non-negotiable #7 | شاید هرگز |
| live location، حضور عمومی | حریم خصوصی | هرگز در MVP |
| split payment | پیچیدگی مالی | بعد از اعتبارسنجی |
| ticket resale | تقلب/حقوقی | خارج از scope |
| Hybrid عملیاتی | تعریف نشده | بعد از Online |
| Online/Live | هزینه/پیچیدگی | R9/R10 |
| deep-learning recommender | دادهٔ کافی نیست | بعد از baseline |
| استنباط ویژگی حساس | اخلاق/قانون | هرگز |
| loyalty پیچیده | ارزش اثبات‌نشده | بعد |
| seat map، microservices | زودهنگام | خارج |

---

## ۱۱. معیار موفقیت این سند (Definition of Done برای R0-01)

- [ ] هر قابلیت در نقشه به یک Context دامنه و یک Release نگاشت شده باشد.
- [ ] مسیر بحرانی و وابستگی‌ها روشن باشند.
- [ ] مرز MVP و خارج‌از‌MVP صریح و بدون ابهام باشد.
- [ ] درخت متریک با North Star سازگار و ضدتقلب باشد.
- [ ] هیچ قابلیتی non-negotiable را نقض نکند.

---

## ۱۲. سؤالات باز مرتبط با این سند

| # | سؤال | اثر | مالک تصمیم |
|---|---|---|---|
| Q1 | Format=Recurring در MVP هست یا نه؟ | مدل Plan، UI ساخت | مالک محصول |
| Q2 | Waitlist در MVP فعال است؟ | ظرفیت، UX | مالک محصول |
| Q3 | روش تأیید تکمیل (Verified Attendance) چیست؟ | North Star قابل اندازه‌گیری می‌شود یا نه | مالک + QA |
| Q4 | Worlds در MVP چند تا و با چه نامی؟ | IA، محتوا | مالک + CMO |
