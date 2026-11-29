# ۰۳ — نقشهٔ سایت و معماری اطلاعات (Sitemap & IA)

> **R0 Blueprint · PlanChie?**
> نسخه ۱.۰ — ۲۰۲۶-۱۱-۲۹ · وضعیت: **در انتظار تأیید**
> مرجع: `PROJECT_KNOWLEDGE.md` §1، §17، §19، §23

---

## ۱. ناوبری اصلی

**پنج مقصد، یک اقدام اصلی:**

```
┌──────────────────────────────────────────────────────────┐
│  خانه   کشف تجربه‌ها   [ + ساخت پلن ]   پلن‌های من   پروفایل │
└──────────────────────────────────────────────────────────┘
```

| مقصد | نقش | دسترسی |
|---|---|---|
| خانه `/` | الهام + mood picker + پیشنهاد امروز | Guest ✅ |
| کشف `/discover` | جستجو، فیلتر، نقشه، Worlds | Guest ✅ |
| **ساخت پلن** (CTA اصلی) | ورود به wizard | Guest → ورود |
| پلن‌های من `/plans` | Planهای من (میزبان + شرکت‌کننده) | ورود |
| پروفایل `/profile` | حساب، سلیقه، خاطره، تنظیمات | ورود |

> **نقشه داخل «کشف» زندگی می‌کند** — تب جداگانهٔ «نزدیک من» وجود ندارد.
> مجله در ناوبری اصلی به‌صورت لینک ثانویه/در Home و Discover حاضر است، نه مقصد ششم.

---

## ۲. جدول مسیرها (Route Table)

| مسیر | صفحه | دسترسی | ایندکس؟ | Release |
|---|---|---|---|---|
| `/` | خانه | Guest | ✅ | R3 |
| `/discover` | کشف + جستجو + فیلتر | Guest | ✅ (بدون فیلتر) | R3 |
| `/discover?world=[slug]` | کشف در یک World | Guest | ✅ | R3 |
| `/mag` | فهرست مجله | Guest | ✅ | R3 |
| `/mag/[slug]` | مقاله | Guest | ✅ | R3 |
| `/world/[slug]` | صفحهٔ World | Guest | ✅ | R3 |
| `/place/[slug]` | جزئیات مکان | Guest | ✅ | R3 |
| `/experience/[slug]` | جزئیات تجربه/رویداد | Guest | ✅ | R3 |
| `/route/[slug]` | جزئیات مسیر | Guest | ✅ | R3 |
| `/plan/[id]` | جزئیات Plan (Public) | Guest | ✅ اگر public | R2 |
| `/plan/[id]` (Private) | جزئیات Plan خصوصی | فقط با **InviteSession** معتبر (از `/join/[token]`) | ❌ **هرگز** | R4 |
| `/plan/new` | Plan Builder wizard | ورود | ❌ | R2 |
| `/plan/[id]/edit` | ویرایش Plan | Host/Co-host | ❌ | R2 |
| `/plan/[id]/manage` | داشبورد میزبان | Host/Co-host | ❌ | R2 |
| `/plans` | پلن‌های من | ورود | ❌ | R2 |
| `/join/[token]` | ورود از لینک دعوت | Guest (token) | ❌ **هرگز** | R4 |
| `/checkout/[orderId]` | پرداخت | ورود | ❌ | R5 |
| `/ticket/[id]` | بلیت + QR | عضو | ❌ | R5 |
| `/scan` | اسکنر check-in | Staff مجاز | ❌ | R6 |
| `/profile` | پروفایل | ورود | ❌ | R1 |
| `/profile/taste` | سلیقه و رضایت | ورود | ❌ | R7 |
| `/profile/memory` | خاطره‌ها | ورود | ❌ | R7 |
| `/login` | ورود/ثبت‌نام | Guest | ❌ | R1 |
| `/creator/[slug]` | صفحهٔ برگزارکننده | Guest | ✅ | R8 |
| `/admin` | کنسول ادمین/Curator | Admin | ❌ | R2 |
| `/offline` | fallback آفلاین PWA | — | ❌ | R1 |

### مکانیزم دسترسی به Plan خصوصی (الزامی)

```
1. مهمان لینک /join/{token} را باز می‌کند
2. server token را validate می‌کند (hash، scope، expiry، uses)
3. اگر معتبر: یک InviteSession (HttpOnly cookie، plan-scoped، expiring) mint می‌شود
4. redirect به /plan/{id} — دسترسی از طریق InviteSession بررسی می‌شود، نه UUID
5. token خام بعد از mint در URL نمی‌ماند
6. revoke/expire → InviteSession باطل → دسترسی قطع
```

> **بدون این مکانیزم،** `/plan/{id}` یا با UUID به Private نشت می‌کند یا `VIEW_ONLY` بی‌استفاده می‌ماند.

### قواعد ایندکس و SEO
- **Private Plan، `/join/[token]`، `/checkout`، `/ticket`، `/scan`، `/admin` هرگز ایندکس نمی‌شوند** (`noindex, nofollow` + `robots.txt` + عدم حضور در sitemap).
- Sitemap فقط شامل: Home، Discover (بدون فیلتر)، Worlds، Magazine، Place/Experience/Route، Planهای **Public و Published**.
- Canonical URL برای فیلترها → صفحهٔ پایه.
- `hreflang` فعلاً فقط `fa-IR`؛ ساختار آمادهٔ افزودن زبان.

---

## ۳. فهرست صفحات و حالت‌های الزامی

> **قاعدهٔ سخت:** هر صفحه **همهٔ** حالت‌های مرتبط را طراحی و پیاده می‌کند. صفحه‌ای که فقط happy path دارد، تمام‌نشده است.

| صفحه | loading | empty | no-results | offline | denied | stale | error | success |
|---|---|---|---|---|---|---|---|---|
| خانه | ✅ | ✅ | — | ✅ | — | ✅ | ✅ | — |
| کشف | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | — |
| جزئیات Plan | ✅ | — | — | ✅ | ✅ (private) | ✅ | ✅ | — |
| مجله/مقاله | ✅ | ✅ | — | ✅ | — | ✅ | ✅ | — |
| Plan Builder | ✅ | — | — | ✅ | ✅ | — | ✅ | ✅ |
| داشبورد میزبان | ✅ | ✅ | — | ✅ | ✅ | — | ✅ | — |
| پلن‌های من | ✅ | ✅ | — | ✅ | — | — | ✅ | — |
| Join (token) | ✅ | — | — | ✅ | ✅ (revoked/expired/exhausted) | — | ✅ | ✅ |
| Checkout | ✅ | — | — | ✅ | ✅ | — | ✅ (payment failed) | ✅ |
| Ticket | ✅ | — | — | ✅ (cached) | ✅ | — | ✅ | — |
| Scanner | ✅ | ✅ | — | ✅ (offline mode) | ✅ | — | ✅ | ✅ |
| پروفایل/سلیقه | ✅ | ✅ | — | ✅ | — | — | ✅ | ✅ |

### حالت‌های خاص Plan (وضعیت نمایشی)
Draft · Pending Review · Published · Full · Waitlist · Cancelled · Completed · Private · Invite-only · Payment Pending · Confirmed — هر کدام ظاهر و CTA مخصوص خود را دارند (سند برند §Plan Status).

> **Pending Review** فقط اگر تصمیم D11 (بررسی تحریریهٔ Plan) مثبت باشد فعال است؛ در غیر این صورت
> این حالت حذف می‌شود. **Paid** تا R5 فقط Draft/preview است و CTA خرید ندارد.

---

## ۴. ساختار صفحهٔ خانه (ترتیب بلوک‌ها)

1. **Hero** — تصویر + «امروز دلت چی می‌خواد؟» + mood picker
2. **Mood/Intent picker** — آرام / پرانرژی / اجتماعی / خلاق / رمانتیک / ماجراجویانه
3. **پیشنهاد امروز** — ۳–۶ Plan با توضیح «چرا این؟»
4. **Worlds** — ۷ قلمرو
5. **مجله — منتخب** — ۲–۳ مقاله
6. **نزدیک تو** — Planهای نزدیک (با اجازهٔ موقعیت یا انتخاب دستی)
7. **رایگان و کم‌هزینه** — تضمین non-negotiable #2
8. **حمایت از محلی** — هنرمند/کسب‌وکار با شواهد
9. **CTA ساخت پلن**

> بدون حساب: بلوک‌های ۱–۷ کامل کار می‌کنند. بلوک ۸–۹ ممکن است CTA ورود داشته باشند.

---

## ۵. ساختار صفحهٔ کشف

```
[ نوار جستجوی فارسی ]
[ فیلترها: زمان | محدوده | بودجه | دسته/World | mode | رایگان/پولی ]
[ تب: لیست | نقشه ]
[ نتایج: Plan Card (Editorial / Decision) ]
[ مرتب‌سازی: مرتبط‌ترین | نزدیک‌ترین | زودترین | ارزان‌ترین ]
```

- جستجو باید **نرمال‌سازی فارسی** داشته باشد: ی/ي، ک/ك، نیم‌فاصله، اعراب، غلط املایی رایج.
- فیلترها در URL منعکس شوند (قابل اشتراک، قابل بازگشت).
- نقشه داخل همین صفحه، نه تب مستقل.

---

## ۶. ساختار صفحهٔ جزئیات Plan

```
[ Cover + عنوان + وضعیت ]
[ ابعاد: mode | visibility | price | join policy ]
[ زمان و مدت | مکان/دسترسی آنلاین | ظرفیت ]
[ میزبان + اعتماد ]
[ توضیح + PlanStopها (Amber Path) ]
[ قوانین، ایمنی، لغو، دسترس‌پذیری ]
[ CTA اصلی: منم هستم / درخواست / خرید / دعوت ]
[ مرتبط: Planهای مشابه، مقالهٔ مرتبط ]
```

- **Private:** فقط فیلدهای مجاز قبل از Join؛ آدرس دقیق مخفی.
- **Full/Cancelled/Completed:** CTA غیرفعال با پیام روشن.
- **Payment Pending:** وضعیت شفاف، بدون CTA گمراه‌کننده.

---

## ۷. سطوح PWA

| سطح | محتوا | کش |
|---|---|---|
| App Shell | ناوبری، فونت، توکن‌ها | precache |
| Home/Discover | دادهٔ تازه | network-first + fallback |
| Plan Detail | دادهٔ تازه | network-first |
| Ticket/QR | بلیت + QR | **stale-while-revalidate + `checked_at`** (اعتبار QR با credential امضاشده تأیید می‌شود) |
| Scanner | guest list + credential | prefetch قبل رویداد |
| Offline page | پیام «اتصال ضعیفه…» | precache |

> **قاعده:** دادهٔ حساس به زمان هرگز از کش به‌عنوان «تازه» نمایش داده نشود؛ برچسب زمان کش الزامی است.

---

## ۸. معیار موفقیت این سند

- [ ] هر صفحهٔ MVP یک مسیر، دسترسی، و Release دارد.
- [ ] صفحات Private/حساس صریحاً `noindex` هستند.
- [ ] هر صفحه همهٔ حالت‌های الزامی را فهرست کرده است.
- [ ] ناوبری با non-negotiable «گشتن بدون ثبت‌نام» سازگار است.
- [ ] سطوح PWA و کش با الزام «دادهٔ تازه» سازگارند.

---

## ۹. سؤالات باز

| # | سؤال | اثر |
|---|---|---|
| Q1 | Worlds در ناوبری اصلی یا داخل Discover؟ | IA |
| Q2 | مجله مقصد مستقل است یا بخشی از Home؟ | IA، SEO |
| Q3 | مسیر `/experience` و `/place` جدا بمانند یا ادغام شوند؟ | SEO، مدل |
| Q4 | زبان دوم (EN) در MVP؟ | hreflang، محتوا |
