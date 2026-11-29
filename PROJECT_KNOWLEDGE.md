# PlanChie? — دانش پروژه (Knowledge Base)

> **این فایل مرجع سریع است.** هر جلسهٔ جدید باید اول این فایل را بخواند تا نیازی به بازخوانی چهار سند اصلی نباشد.
> اسناد اصلی در ریشهٔ پروژه هستند و در تعارض، **آن‌ها** مرجع نهایی‌اند.
>
> آخرین به‌روزرسانی: ۲۰۲۶-۱۱-۲۹

---

## ۰. فهرست اسناد منبع و سلسله‌مراتب تعارض

| # | فایل | نسخه | نقش |
|---|---|---|---|
| ۱ | `PRODUCT_MASTER_PLAN_CHIYE.md` | 1.0 (۲۱ نوامبر) | استراتژی محصول، لایه‌ها، non-negotiables، مدل دامنه، KPI |
| ۲ | `PLANCHIYE_RFP_PRD_MASTER_V2.md` | 2.0 (۲۸ نوامبر) | PRD کامل + RFP، ماژول‌ها، recommendation، AI، design system، roadmap ۱۰ فازی |
| ۳ | `PLANCHIE_GLOBAL_BRAND_VISUAL_IDENTITY_V1.md` | 1.0 (۲۸ نوامبر) | برند، شخصیت، رنگ/تایپ/موشن، The Living Playground، Chiyo، Amber Path |
| ۴ | `PLANCHIE_GINI_PRODUCT_WORKFLOW_GHERKIN_BLUEPRINT.md` | 1.0 (۲۸ نوامبر) | **عملیاتی‌ترین**: actors، permission matrix، state machines، ۲۱ Epic با Gherkin، release plan R0–R10 |

**ترتیب اولویت در تعارض (از سند برند §۲۷):**
1. تصمیم صریح و متأخر مالک محصول
2. سند برند/هویت بصری
3. `PLANCHIYE_RFP_PRD_MASTER_V2.md`
4. `PLANCHIE_GINI_PRODUCT_WORKFLOW_GHERKIN_BLUEPRINT.md`
5. وضعیت واقعی repository و assetهای تأییدشده
6. پیشنهادهای Gini (فقط پس از ثبت و تأیید)
7. فرضیات

> اگر سند برند با **امنیت، پرداخت، حریم خصوصی، دسترس‌پذیری یا صحت داده** تعارض داشت، آن‌ها اولویت دارند.

---

## ۱. محصول در یک نگاه

**پلن چیه؟ / PlanChie?** — پلتفرم سرگرمی و کشف تجربه برای ایران (پایلوت تهران)، فارسی و RTL-first.

- **تعریف:** پلتفرمی که هر فرد با هر سلیقه و حال‌وهوا بتواند مرتبط‌ترین و نزدیک‌ترین **پلن** را پیدا کند، خودش بسازد یا به پلن دیگران بپیوندد.
- **وعده:** «از یه کاری کنیم → یه پلن واقعی»
- **تعریف انگلیسی:** *A curated real-world experience discovery and collective planning platform.*
- **مأموریت:** تبدیل علاقه و کنجکاوی به تجربه‌های واقعی و مشترک.
- **چشم‌انداز:** شبکه‌ای جهانی از تجربه‌ها و اجتماع‌های انسانی، شروع از ایران.

### چرخهٔ ارزش
```
Inspiration → Discovery → Decision → Planning → Invitation → Experience → Memory → Better Discovery
```
چرخهٔ راهبردی: `Idea → Plan → Experience → Memory → Taste → Better Idea`

### پنج لایهٔ محصول
1. **مجله (Magazine):** الهام، روایت، راهنمای عملی
2. **کشف تجربه‌ها (Discovery):** مکان، رویداد، مسیر، فعالیت، ایده
3. **پلن‌ساز (Plan Builder):** تبدیل خواسته/محدودیت به برنامهٔ شدنی
4. **پلن گروهی (Plan Together):** هماهنگی، رأی، زمان‌بندی
5. **حمایت و جامعهٔ خلاق (Support):** طبیعت، هنرمندان مستقل، کسب‌وکارهای محلی

### محصول چه نیست
- سایت صرفاً بلیت‌فروشی یا تقویم رویداد
- دایرکتوری بی‌روح مکان یا اپ تخفیف
- شبکهٔ اجتماعی عمومی (feed/followers/DM/live location)
- اپ دوست‌یابی/dating
- چت‌باتی که برای هر کار مکالمه تحمیل کند
- قالب SaaS با رنگ و لوگوی متفاوت

---

## ۲. Plan — موجودیت مرکزی

**Plan موجودیت مرکزی است، نه Event و نه Booking.** رویداد، مکان، مسیر، فعالیت رایگان، راهنما و ایده می‌توانند اجزای یک Plan باشند. رزرو/خرید مرحله‌ای اختیاری و فرعی است.

### ابعاد مستقل Plan (همه ترکیب‌ها باید معتبر باشند)

| بُعد | مقادیر |
|---|---|
| **Delivery Mode** | Onsite / Online / Hybrid |
| **Visibility** | Public / Private |
| **Price Model** | Free / Paid |
| **Join Policy** | Open Join / Approval Required / Invite Only |
| **Host Model** | Individual / Organizer / Organization |
| **Lifecycle** | Draft / Published / Full / In Progress / Completed / Cancelled / Archived |
| **Format** | One-time / Recurring (نیازمند تصمیم مستقل) |

> **قواعد کلیدی:** Private الزاماً Paid نیست؛ Public الزاماً Free نیست؛ Paid الزاماً Approval Required نیست. Hybrid در مدل توسعه‌پذیر باشد اما تا تعریف عملیات/UX فعال نشود.

### Plan fields (مفهومی)
`id, host_id, title, summary, description, categories, tags, mode, visibility, price_model, join_policy, status, starts_at, ends_at, timezone, capacity, min/max_participants, currency, price_amount, location_id, online_access_ref, age_policy, accessibility, cancellation_policy, rules, published_at, created_at, updated_at`

### PlanStop
هر Plan از یک یا چند **PlanStop** ساخته می‌شود. هر Stop به یک **CatalogItem** (Place/Event/Route/Idea/Guide) متصل است یا توضیح سفارشی دارد.

### مسیر اصلی محصول
```
Discover → Plan Detail → Create or Join → Payment/Approval → Confirmed Membership
→ Prepare → Attend → Check-in → Feedback → Better Recommendations
```

---

## ۳. اصول غیرقابل مذاکره (Non-negotiables)

1. **Plan محور است؛ نه تراکنش.** اگر همهٔ رویدادهای بلیت‌دار حذف شوند، محصول باید همچنان ارزشمند باشد.
2. **تجربهٔ رایگان و کم‌هزینه** به‌اندازهٔ تجربهٔ پولی مهم است.
3. **کیفیت و اعتماد** بر تعداد گزینه مقدم‌اند.
4. **گشتن بدون ثبت‌نام** ممکن است. مهمان با لینک محدود رأی/زمان می‌دهد؛ خرید و مالکیت حساب نیازمند ورود است.
5. **دادهٔ واقعی با provenance:** منبع، تاریخ دریافت، تاریخ تأیید، تأییدکننده، سطح اطمینان، زمان بازبینی. جعل مکان/قیمت/عکس/رویداد/review ممنوع.
6. **پیشنهادها توضیح‌پذیرند.** hard constraint هرگز با AI یا امتیاز نرم نقض نمی‌شود.
7. **حریم خصوصی پیش‌فرض:** بدون feed عمومی، followers، DM عمومی، live location، نمودار حضور عمومی. Private Plan هرگز به search/sitemap/public preview نشت نکند.
8. **پرداخت فقط با تأیید سمت سرور.** بازگشت از درگاه به‌تنهایی = پرداخت موفق نیست.
9. **Overselling تحت concurrency ممنوع.** ظرفیت هرگز بیش از حد پر نشود.
10. **AI هرگز fact نمی‌سازد** و state پرداخت/دسترسی/عضویت/ظرفیت/moderation را تغییر نمی‌دهد.
11. **ارتباط اجتماعی opt-in و دوطرفه (mutual consent).** حضور در Private Plan به‌صورت پیش‌فرض عمومی نمی‌شود.
12. **حمایت مبتنی بر معیار و شواهد** است، نه badge تزئینی. ادعای «سبز» بدون شواهد ممنوع.
13. **تبلیغ/اسپانسر شفاف** و جدا از رتبهٔ ارگانیک تحریریه. رتبهٔ تحریریه خریدنی نیست.
14. **موبایل، RTL، دسترس‌پذیری، شبکهٔ ضعیف** از ابتدا اولویت طراحی‌اند.
15. **وابستگی حیاتی به API خارجی** ایجاد نشود. محصول بدون AI/provider خارجی باید کار کند.
16. **مجله، کشف و پلن‌ساز** ورودی‌های یک چرخه‌اند، نه سه محصول جدا.
17. **انتشار خودکار محتوای برگزارکننده ممنوع؛** انتشار بعد از بررسی.
18. **قابلیت نمایشی به‌عنوان قابلیت واقعی جا زده نشود.**

---

## ۴. مخاطبان و Jobs To Be Done

### سگمنت‌های تقاضا
| سگمنت | انگیزه | پیام |
|---|---|---|
| کاوشگر کنجکاو (Curious Explorer) | کشف چیز تازه، فرار از تکرار | «یه چیز تازه کشف کن.» |
| برنامه‌ریز لحظه‌ای (Spontaneous Planner) | برنامه برای امروز/امشب/آخر هفته | «الان دلت چی می‌خواد؟» |
| جمع‌ساز (Social Connector) | تجربه با دوستان/هم‌علاقه | «یه پلن بساز، بقیه رو خبر کن.» |
| سلیقه‌جو (Taste Seeker) | پیشنهاد متناسب با سبک زندگی | «کم‌کم سلیقه‌تو می‌شناسیم؛ با اجازه خودت.» |
| شرکت‌کننده کم‌حرف (Quiet Participant) | حضور بی‌دردسر | «فقط بیا و تجربه‌ش کن.» |
| مخاطب آنلاین (Digital Experience Seeker) | تجربهٔ زنده/آنلاین (آینده) | «از هرجا، در تجربه حضور داشته باش.» |

### سگمنت‌های عرضه
میزبان مستقل، برگزارکننده حرفه‌ای، خالق تجربه/جامعه، کسب‌وکار/هنرمند محلی، Curator/تحریریه.

### Jobs
1. وقتی نمی‌دانم چه کار کنم، چند پیشنهاد مناسب و قابل اجرا می‌خواهم.
2. وقتی مقاله/تجربه‌ای الهام‌بخش می‌بینم، می‌خواهم همان را به Plan تبدیل کنم.
3. وقتی با دوستان برنامه می‌چینم، می‌خواهم با یک لینک و بدون نصب اپ مشارکت کنند.
4. می‌خواهم بدانم چرا یک گزینه پیشنهاد شده و اطلاعاتش چقدر معتبر است.
5. بعد از تجربه می‌خواهم خاطره و بازخورد خصوصی ثبت کنم تا پیشنهاد بعدی بهتر شود.
6. به‌عنوان برگزارکننده می‌خواهم تجربه‌ام را ارسال و وضعیت بررسی را پیگیری کنم.

### اصول فراگیری
- جنسیت/قومیت/مذهب/گرایش/ویژگی حساس از ظاهر یا الگوریتم حدس زده نشود.
- تصاویر تنوع واقعی و غیرکلیشه‌ای داشته باشند.
- طراحی برای افراد کم‌تجربه دیجیتال، اینترنت ضعیف و طیف توانایی‌ها.
- محصول فقط برای برون‌گراها طراحی نشود.
- تجربهٔ رایگان کیفیت بصری پایین‌تری از پولی نداشته باشد.

---

## ۵. دنیاهای تجربه (Worlds)

هر World باید اکوسیستم محتوا داشته باشد: مقاله، راهنما، مکان، رویداد، مسیر، ایده، Plan آماده، Creator مرتبط.

1. **حرکت و ماجراجویی:** دوچرخه، کوه، کمپ، آفرود مسئولانه، سنگ‌نوردی، اسب‌سواری، کایاک، دویدن، ورزش گروهی
2. **هنر و خلاقیت:** سفال، نقاشی، عکاسی، چاپ دستی، صنایع‌دستی، گالری، ورکشاپ، طراحی
3. **موسیقی و شب:** جَز، اجرای زنده، DJ night، موسیقی مستقل/خیابانی، شب فرهنگی، سینمای روباز
4. **طبیعت و سفر کوتاه:** رصد ستاره، کمپ مسئولانه، پیک‌نیک، سفر یک‌روزه، پرنده‌نگری، عکاسی طبیعت
5. **غذا و دورهمی:** کافه‌گردی، فودتراک، بازار غذا، خوراک محلی، آشپزی گروهی، شب‌نشینی
6. **شهر و فرهنگ:** معماری، محله‌گردی، تاریخ شهر، تور محلی، هنر خیابانی، بازارچه، فضاهای مستقل
7. **آرامش و حال خوب:** مدیتیشن، یوگا، حرکت آرام، کتاب‌خوانی، باغ، پیاده‌روی آرام، ذهن‌آگاهی

> یک تجربه می‌تواند چند برچسب داشته باشد، اما دستهٔ اصلی باید روشن باشد.

---

## ۶. مدل دامنه و داده

### Bounded Contexts (مرزهای منطقی modular monolith)
Identity، Profile/Taste، Plan Management، Discovery، Recommendation، Membership/Invitations، Ticketing/Payments، Check-in، Social Connections، Notifications، Organizer، Trust/Safety، Editorial/Catalog، Analytics، Online Session/Live، Admin/Support.

### موجودیت‌های اصلی
```
User, UserPreference, TasteProfile
Plan, PlanLocation, PlanSchedule, PlanStop, PlanParticipant, PlanMembership
JoinRequest, Invitation, AvailabilityResponse, Vote
Order, Payment, Ticket, CheckIn
PlanMedia, PlanReport, SocialConnection, UserFeedback, Memory
RecommendationRequest, RecommendationImpression, RecommendationAction
Organizer, Organization, OrganizationMember
EditorialArticle, EditorialCollection, Creator
MediaAsset, MediaRight, QualityAssessment, DataSource, VerificationRecord
ModerationReport, Notification, AuditLog, AIOutputAudit
آینده: OnlineSession, SessionRole, LiveInteraction
```

### فیلدهای کلیدی
- **Invitation:** `id, plan_id, created_by, token_hash, scope, max_uses, uses_count, expires_at, revoked_at`
- **Membership:** `id, plan_id, user_id, role, status, joined_at, cancelled_at, source, attendance_status`
- **Payment:** `id, order_id, user_id, plan_id, amount, currency, provider, provider_reference, status, idempotency_key, verified_at, refunded_amount`

### Invariants (قواعد تغییرناپذیر)
- ظرفیت منفی یا عضویت بیشتر از ظرفیت ممکن نباشد.
- یک user در یک Plan بیش از یک membership فعال نداشته باشد.
- Paid membership بدون تأیید معتبر server-side نهایی نشود (استثنای comped فقط با reason و audit).
- Free membership به Payment نیاز ندارد.
- Invitation revoked/expired قابل استفاده نیست.
- Private Plan در search/sitemap/public preview افشا نشود.
- آدرس دقیق Private تا زمان مجاز نمایش داده نشود.
- Cancelled/Completed Plan Join جدید نپذیرد.
- Check-in فقط برای ticket/membership معتبر و همان Plan.
- SocialConnection فقط با consent دوطرفه Active شود.
- Impression با join یا attendance اشتباه نشود.
- Host نمی‌تواند payment را خودش Verified کند.
- تمام تغییرهای حساس audit شوند.

### Data Provenance (الزامی برای دادهٔ حساس به زمان)
هر داده: `source, provider, checked_at, recheck_due, verification_method, confidence/status, editor, history`.
اطلاعات Host تا زمان بررسی «ثبت‌شده توسط برگزارکننده» است، نه «تأییدشده توسط پلتفرم». ساعت/قیمت قدیمی نباید تازه جلوه کند.

---

## ۷. State Machines

```
Plan:        Draft → Published → Full → InProgress → Completed → Archived
             (Published → Cancelled → Archived؛ Full با افزایش ظرفیت → Published)

Membership:  Requested → Approved → Confirmed → CheckedIn → Attended
             (Requested→Rejected؛ ...→Cancelled؛ Confirmed→Refunded؛ Confirmed→NoShow)

JoinRequest: Pending → Approved / Rejected / Withdrawn / Expired

Invitation:  Active → Expired / Revoked / Exhausted

Order:       Created → Held → AwaitingPayment → Paid → Fulfilled
             یا Failed / Expired / Cancelled
             Recovery: PaymentReceivedButNotFulfilled → ReconciliationRequired → Fulfilled/Refunded/ManualReview

Payment:     Pending → Verified → PartiallyRefunded → Refunded
             یا Failed / Expired / Cancelled / Disputed

Ticket:      Issued → CheckedIn
             یا Cancelled / Refunded / Revoked

OnlineSession: Scheduled → Starting → Live → Paused → Reconnecting → Ended
             یا Cancelled / SafetyStopped
```

> **Membership state و Attendance state جدا باشند.** «در جریان» و «انجام‌شده» Plan ترجیحاً از زمان/رخداد مشتق شوند.

---

## ۸. Actors و Permission Model

### نقش‌ها
- **Guest:** مشاهدهٔ Public Plan و محتوای عمومی؛ برای Join/Create/Payment/Connection احراز هویت لازم.
- **Member/Participant:** پروفایل، علایق، کشف، Save، Join/Leave، بلیت، check-in، feedback.
- **Host/Plan Creator:** ساخت/ویرایش Plan، visibility/price/capacity، مدیریت درخواست‌ها، دعوت، اطلاع‌رسانی، check-in، تکمیل/لغو.
- **Co-host/Staff:** عملیات محدود بر اساس grant؛ پیش‌فرض بدون دسترسی مالی/تغییر مالکیت.
- **Moderator:** مدیریت رفتار/گزارش در محدودهٔ مجوز.
- **Organizer/Organization:** صفحهٔ سازمانی، اعضای تیم، نقش‌ها، Planهای سازمانی.
- **Curator/Editorial:** بررسی داده/محتوا؛ بدون دسترسی به Memory خصوصی یا پرداخت.
- **Support Agent:** دسترسی حداقلی برای حل تیکت.
- **Platform Admin / Trust & Safety:** abuse، dispute، تعلیق؛ عملیات حساس با audit.
- **External Actors:** Payment، SMS/Email/Push، Map، Live Media — از طریق adapter.

> نقش **per-Plan** است: یک نفر می‌تواند در Plan A شرکت‌کننده و در Plan B میزبان باشد. نقش global جای نقش scoped را نگیرد.

### ماتریس مجوز (خلاصه)
| عملیات | Guest | Participant | Host | Co-host | Moderator | Admin |
|---|---|---|---|---|---|---|
| مشاهده Public | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| مشاهده Private | با دعوت | اگر مجاز | ✅ | با grant | با grant | فقط audit |
| ساخت Plan | ❌ | ✅ | ✅ | طبق grant | ❌ | ✅ |
| ویرایش Plan | ❌ | ❌ | ✅ | طبق grant | ❌ | کنترل‌شده |
| مشاهده پرداخت دیگران | ❌ | ❌ | حداقل لازم | ❌ | ❌ | محدود/audit |
| Check-in | ❌ | بلیت خود | ✅ | با grant | با grant | پشتیبانی/audit |

> **تمام APIها و server actions باید object-level authorization داشته باشند. مخفی‌کردن دکمه در UI امنیت نیست.**

---

## ۹. Workflows کلیدی

### WF-01 — Participant Journey
Home/Discover (Guest/Member) → intent/Recommendation → فیلتر زمان/مکان/بودجه/دسته/mode → Plan Detail → بررسی Host/زمان/مکان/قیمت/ظرفیت/policy → Join/Request/Checkout → تأیید Membership + ticket → reminder → حضور و check-in → feedback/Memory → بهبود پیشنهاد با consent.

### WF-02 — Host Journey
ورود → Create Plan → Onsite/Online → اطلاعات/تاریخ/مکان/ظرفیت → Free/Paid → Public/Private → Open/Approval/Invite-only → قوانین/safety/cancellation → Preview/validation → Publish یا Draft → Share link/QR → مدیریت joins/payments/اعضا → Check-in → Complete/Cancel + گزارش.

### WF-03 — Private Invite
```
Host creates Private Plan → Generate scoped invitation → Create share URL + QR
→ Guest opens/scans → Server validates token → Access policy → Preview allowed fields
→ Auth if required → Join/Payment → Membership confirmed
```
> لینک و QR دو نمایش از **یک** Invitation هستند؛ سیستم مستقل نساز. QR دعوت ≠ QR بلیت.

### WF-04 — Paid Join
```
Select ticket → Server validates price/capacity → Create expiring Order hold
→ Initiate provider payment → Provider webhook/callback
→ Verify signature/reference/amount/currency → Atomic finalize
→ Confirm membership → Issue ticket → Notify
```
> در timeout یا callback دیررس، reconciliation لازم است. پرداخت موفق بدون عضویت → recovery queue. عضویت بدون پرداخت معتبر ممنوع. retry با idempotency. hold آزادسازی کنترل‌شده.

### WF-05 — Online Live (آینده)
`Online Plan → Membership → Session scheduled → Host starts broadcast → Ingest/transcode/delivery → Viewer playback → Reactions/chat → Moderator actions → Host ends → Retention/replay policy`

---

## ۱۰. Recommendation Engine (قلب محصول)

### ورودی‌ها
زمان/تاریخ و مدت، محدوده/نقطهٔ شروع (با اجازه)، تعداد نفر و همراهی، بودجه و سقف سخت، علاقه/World، mood/انرژی (آرام/پرتحرک/اجتماعی/خلاق/رمانتیک/ماجراجویانه)، رفت‌وآمد/سن/دسترسی/دشواری، رایگان/کم‌هزینه/پولی، و با رضایت: ذخیره‌ها/Planهای قبلی/تجربه‌های تکمیل‌شده/بازخورد.

### Pipeline
1. **Intent Understanding:** parse فارسی، استخراج slotها، تفکیک hard constraint از preference، confidence per slot، سؤال فقط برای ابهام حیاتی.
2. **Candidate Retrieval:** Planهای فعال، دسته/World، location، time، explicit interest، behavioral signals (با consent)، editorial picks، social affinity مجاز.
3. **Hard Filtering:** حذف لغو/منقضی، join بسته، ظرفیت صفر، بودجه بالاتر از سقف سخت، mode ناسازگار، فاصله بیش از حد صریح، age/accessibility ناسازگار، Private بدون مجوز، safety suspended، دادهٔ ضروری stale، کاربر block شده، عضویت فعال تکراری.
4. **Ranking:** intent/category، taste، time fit، travel friction، budget/value، capacity confidence، trust/quality، social affinity مجاز، freshness، novelty/diversity، organizer reliability، popularity با کنترل bias.
5. **Re-ranking:** تنوع دسته/برگزارکننده، جلوگیری از تکرار، freshness، exposure fairness، sponsored جدا، جلوگیری از popularity feedback loop.
6. **Feasibility:** زمان سفر، buffer، ساعات، مجموع هزینه، duration، capacity، عدم قطعیت.
7. **Explanation:** دلیل واقعی و قابل استناد؛ verified fact از estimate جدا؛ هیچ دلیل ساختگی.
8. **Feedback:** impression، open، save، join، purchase، cancel، attend، complete، rating، hide، report — با schema/version/consent.

> **وزن‌های دقیق را بدون داده نساز.** ابتدا baseline rule-based و قابل بازتولید، سپس با ارزیابی آفلاین و تست کاربر تنظیم کن.

### سنجش
Precision/Recall@K، NDCG@K، diversity، novelty، coverage، **hard-constraint violation (هدف صفر)**. Golden set فارسی، offline replay، shadow mode، A/B با guardrails، cold-start/low-supply، diversity audit، versioning، rollback.

---

## ۱۱. AI Experience Layer

AI لایهٔ نامرئی کیفیت و فهم است، نه چت‌باتی که مکالمه تحمیل کند. **AI جایگزین قوانین قطعی، دیتابیس، hard constraints، ایمنی یا تأیید انسانی نیست.**

### مسئولیت‌ها
1. **Intent Interpreter:** تبدیل فارسی طبیعی به context ساختاریافته (زمان، نفر، mood، بودجه، محدوده، constraints، confidence، فیلدهای ناقص).
2. **Recommendation Explanation:** تولید توضیح فقط از reason codes و evidence.
3. **Plan Creation Copilot:** ساخت draft از زبان طبیعی/مقاله؛ Host باید همهٔ facts را تأیید کند.
4. **Taste Assistant:** استخراج preference با consent، confidence، امکان اصلاح.
5. **Organizer Copilot:** کمک به توضیح/قوانین/checklist/پیام؛ facts فقط از ورودی/منبع معتبر.
6. **Moderation Assist:** triage و classification؛ تصمیم شدید با human review.
7. **Editorial Assist:** tagging، خلاصه، استخراج؛ انتشار نهایی انسانی.

### ممنوعیت‌ها
- ساخت مکان/قیمت/ساعت/ظرفیت/مسیر/review جعلی.
- ادعای تأیید داده بدون VerificationRecord.
- دور زدن hard constraint و safety.
- انتشار خودکار محتوای Creator.
- تغییر رتبهٔ ارگانیک به سود اسپانسر.
- ذخیرهٔ ترجیح حساس بدون رضایت.
- ثبت تجربهٔ تکمیل‌شده از روی حدس.
- تغییر مستقیم payment/membership/capacity/permission/moderation state.

### معماری
AI orchestrator کوچک؛ prompt و schema versioned؛ structured output؛ validation پیش از استفاده؛ context محدود و مجاز؛ tool calls محدود و allowlisted؛ log شامل model/provider/prompt version/evidence IDs/output/cost/validation status؛ **fallback قطعی در timeout/خطا**؛ عدم وابستگی AI در checkout و authorization؛ کنترل prompt injection در UGC؛ PII حداقلی؛ عدم استنباط ویژگی حساس.

### معیار ارزش
AI باید نسبت به baseline غیرهوشمند زمان تصمیم را کم کند، سؤال‌های لازم را کاهش دهد، Plan قابل اجرا را بیشتر کند یا کیفیت توضیح/عملیات تحریریه را بهتر کند. **اگر lift قابل اندازه‌گیری ندارد، در مسیر اصلی استفاده نشود.**

---

## ۱۲. Plan Builder

### ورودی‌ها (تدریجی و اختیاری)
زمان (امشب/امروز/آخر هفته/تاریخ)، مدت، محدوده/نقطهٔ شروع، تعداد نفر و نوع همراهی، حال‌وهوا/علاقه، بودجه، شیوهٔ رفت‌وآمد، محدودیت سن/دسترسی/سطح فعالیت.

> با حداقل اطلاعات پیشنهاد اولیه بده، سپس اصلاح را ممکن کن.

### Wizard ساخت Plan
1. **Mode:** Onsite/Online (Hybrid فقط در صورت فعال بودن)
2. **Basics:** title، summary، description، category، tags، cover
3. **Schedule:** date، start/end، timezone، capacity، join deadline، cancellation deadline
4. **Location/Online access:** onsite location/meeting point/address visibility؛ online provider/session link امن
5. **Price:** Free/Paid، currency، amount، fee/tax، ticket tiers، comped allocation
6. **Privacy:** Public/Private، Open/Approval/Invite-only، invitation policy
7. **Rules & Safety:** age، equipment، difficulty، risks، weather/cancellation، accessibility، code of conduct
8. **Preview/Validation/Publish یا Draft**

### فیلترهای سخت (هرگز نقض نشوند)
بسته‌بودن مکان، تداخل زمانی، رویداد لغوشده/منقضی، عبور از سقف بودجهٔ سخت، ناسازگاری سن/دسترسی، زمان سفر غیرواقعی، نبود ظرفیت در رزرو ضروری، سطح دشواری ناسازگار.

### امتیازهای نرم
تناسب علاقه، تنوع تجربه، کیفیت تأییدشده، تازگی داده، ارزش نسبت به هزینه، فاصله، کیفیت تحریریه، مسئولیت محیطی، محبوبیت با وزن محدود و ضدتقلب.

> ترتیب توقف‌ها با ساعت/فاصله/مدت/زمان انتقال سازگار باشد. Plan بیش از حد فشرده نساز. **مسیر طبیعت فقط با GPX/دادهٔ معتبر؛ مسیر ساختگی ممنوع.** زمان سفر نامطمئن برچسب تخمینی داشته باشد.

---

## ۱۳. Plan Together، Invitation و Privacy

### قابلیت‌ها
ساخت Plan، دعوت با لینک خصوصی، مشاهدهٔ خلاصه، رأی («پایم/شاید/نمیام»)، اعلام زمان آزاد، مشاهدهٔ نتیجه، تأیید/لغو دعوت.

> مهمان برای رأی و زمان نباید مجبور به ثبت‌نام شود؛ خرید و مالکیت حساب نیازمند ورود است.

### امنیت Invitation
- token تصادفی و غیرقابل حدس (entropy بالا)
- **ذخیره hash، نه token خام**
- revoke/rotate
- scope محدود به همان Plan
- max uses
- rate limit و anti-spam
- no token in logs/analytics/referrer
- no indexing، no open redirect

### Scopes
`VIEW_ONLY`, `JOIN`, `JOIN_AND_PAY`, `HOST_ASSIGNED`. **Ticket check-in credential کاملاً جداست.**

### خارج از هسته
feed عمومی، followers، DM عمومی، نمودار حضور عمومی، live location. خاطرهٔ هر عضو خصوصی است و مالک Plan حق ویرایش/حذف خاطرهٔ خصوصی عضو دیگر را ندارد. Split payment در نسخهٔ اول خارج از scope.

---

## ۱۴. Booking / Payment / Ticket

رزرو فرعی است. اگر خارج از پلتفرم انجام می‌شود، روشن بگو.

### الزامات پرداخت داخلی
server-side confirmation، reconciliation، idempotency، status مستقل، لغو/استرداد، audit، جلوگیری از overselling، شفافیت کارمزد، price snapshot، provider reference uniqueness، signature validation، replay protection، atomic hold، refund ledger.

> **بازگشت از درگاه به‌تنهایی = پرداخت موفق نیست.** No card data unless compliant provider vault + legal review. Commission/payout model = Open Decision.

### Offline Ticket Design (PWA)
- PWA بلیت و QR را cache کند.
- Scanner پیش از رویداد guest list را دریافت کند.
- **اعتبارسنجی آفلاین با public-key signature؛ secret سرور در scanner قرار نگیرد.**
- Ed25519، device authorization، snapshot، ثبت اسکن، duplicate flag پیشنهاد شده.
- duplicateهای چند scanner آفلاین بعد از sync reconcile شوند.
- **پیش از launch، door test واقعی الزامی.**

---

## ۱۵. Check-in و Attendance

```
authorized staff opens scanner → scan ticket QR → validate ticket/plan/status
→ valid / already used / wrong plan / refunded / invalid
→ record attendance → update host view
```

- Check-in فقط برای ticket/membership معتبر و همان Plan.
- Duplicate scan → «already used»، بدون رکورد دوم.
- Ticket Plan دیگر → رد، بدون افشای دادهٔ شخصی نامرتبط.
- Offline check-in = Open Decision (signed credential، device auth، local duplicate detection، offline batch، sync conflict).

---

## ۱۶. Trust، Safety و Moderation

### دسته‌های گزارش
fake/misleading، unsafe، harassment، discrimination، spam/scam، payment/ticket fraud، privacy exposure، copyright، impersonation، prohibited activity، other.

### Workflow
`Report → Acknowledge → Triage → Evidence Review → Action → Notify → Appeal/Close`

- هویت گزارش‌دهنده به‌صورت پیش‌فرض به Host افشا نشود.
- تعلیق Plan → بلاک join جدید، اطلاع به کاربران متأثر، audit.
- Review جعلی و دستکاری امتیاز کنترل شود.
- گزارش/block در نقاط مرتبط در دسترس باشد.

---

## ۱۷. مجله (Magazine) و Content-to-Plan

مجله یک Lifestyle Publication واقعی است، نه وبلاگ سئویی. هر مقاله باید به تجربه یا Plan منتهی شود.

### ترکیب تحریریه (فرضیه)
۳۰٪ کشف تجربه، ۲۵٪ Plan و راهنمای اجرایی، ۲۰٪ فرهنگ/هنر/آدم‌های مستقل، ۱۵٪ طبیعت و مسئولیت اجتماعی، ۱۰٪ روایت سبک زندگی.

### ساختار مقاله
1. عنوان و لید تصویری
2. تجربه چیست و برای چه کسی مناسب است؟
3. چرا ارزش امتحان دارد؟
4. مکان، زمان و فصل مناسب
5. مدت، هزینهٔ تقریبی و دشواری
6. وسایل لازم و مراحل اجرا
7. ایمنی، دسترسی و محدودیت‌ها
8. مسئولیت محیطی/اجتماعی
9. مکان‌ها/برگزارکنندگان مرتبط با اطلاعات تأییدشده
10. **CTA: «همینو پلن کن»**

### Workflow
`Idea → Research → Fact Check → Media Rights → Draft → Editorial Review → Publish → Related Plans → Create Plan → Performance Review`

### سیاست تصویر
- عکس مکان واقعی فقط از همان مکان یا تهیه/تأییدشده توسط تیم.
- عکس حال‌وهوا جای عکس واقعی مکان مشخص ننشیند.
- تصویر AI مدرک تصویری مکان/رویداد واقعی جا زده نشود.
- منبع، عکاس، مجوز، attribution، محل استفادهٔ هر asset ثبت شود.
- 4:5 نسبت نمایشی ترجیحی کارت‌ها.

---

## ۱۸. Support (حمایت)

حمایت ستون هویتی و تحریریه‌ای است، نه badge تزئینی.

- **طبیعت و جامعهٔ محلی:** زباله، حیات‌وحش، پوشش گیاهی، آتش، اندازهٔ گروه، آسیب مسیر، احترام به جامعهٔ محلی، ایمنی، آمادگی اضطراری.
- **هنرمندان مستقل:** موسیقی‌دان، تئاتر، هنرمند تجسمی، صنایع‌دستی، مدرس ورکشاپ.
- **کسب‌وکار مستقل:** کافه، فودتراک، تولیدکنندهٔ محلی، گالری، راهنمای محلی، تجربه‌محور.

### وضعیت شواهد
بررسی تحریریه / اظهار برگزارکننده / ارزیابی‌نشده / نیازمند بازبینی. ادعای سبز/مسئولانه بدون شواهد ممنوع.

### Rubric کیفیت
کیفیت تجربه، صداقت وعده، ایمنی، اصالت، مسئولیت محیطی، اثر اجتماعی، دسترس‌پذیری، تناسب قیمت. پرداخت پول یا محبوبیت به‌تنهایی کیفیت نیست. Sponsored جدا از رتبهٔ ارگانیک.

---

## ۱۹. هویت بصری و برند

### شخصیت
**کنجکاو، گرم، بازیگوش، خوش‌سلیقه، قابل اعتماد، معاصر، فراگیر.**
آرکتایپ: Explorer (غالب) + Everyperson (مکمل) + Jester (چاشنی محدود).

### دو حالت رفتاری
- **Discovery Mode:** پرانرژی‌تر، تصویری‌تر، کنجکاوتر.
- **Action Mode:** آرام‌تر، شفاف‌تر، دقیق‌تر (Checkout، پرداخت، لغو، حریم خصوصی).

### جهت هنری: The Living Playground
ترکیب سه لایه:
1. **Editorial Taste:** عکس قوی، ترکیب مجله‌ای، تایپوگرافی خوش‌سلیقه، فضای خالی کافی.
2. **Playful Interaction:** مسیر کهربایی، micro-interaction، Chiyo محدود، shapeهای نرم.
3. **Trustworthy Utility:** قیمت/زمان/ظرفیت/مکان/قوانین خوانا، Verified/Host-provided/Estimate متمایز، فرم ساده.

نسبت بصری: ۵۰٪ Editorial/Photography، ۳۰٪ Utility، ۱۵٪ Motion، ۵٪ Character.

### پالت رنگ — **برندبوک واقعی (مرجع اصلی)**

> ⚠️ **assetهای واقعی برند در `d:\PlanChie\Visual Identity\` هستند** (`IMG_4821.JPG`، `IMG_4822.JPG`).
> این پالت از برندبوک استخراج شده و **بر پالت «پیشنهادی» سند برند اولویت دارد**.
> پالت پیشنهادی سند (Amber/Pomegranate/Sage) هنوز برای **رنگ‌های وضعیت** معتبر است.

**پالت روشن (Day) — از برندبوک:**
| Token | HEX | نقش |
|---|---|---|
| Cream 50 | `#F6F0E6` | زمینهٔ اصلی Day |
| Cream 100 | `#F6F2E9` | سطح ثانویه |
| Sand 200 | `#E8DCC0` | سطح/کارت |
| Sand 300 | `#E7D8B5` | Border گرم |
| **Gold 500** | `#C6A154` | **Action / time / path (کهربایی برند)** |
| Gold 600 | `#CBB183` | Gold روی زمینهٔ روشن |
| Earth 700 | `#6B5F4E` | متن ثانویه / عناصر خاکی |
| Earth 800 | `#6B4F2E` | متن ثانویهٔ گرم |
| Ink 950 | `#1A1A1A` | متن اصلی / لوگو |
| Ink 900 | `#2E2A25` | متن/سطح تیره |

**پالت تیره (Night) — از برندبوک:**
| Token | HEX | نقش |
|---|---|---|
| Night 950 | `#121212` | پس‌زمینهٔ Night |
| Night 900 | `#1E1E1E` | سطح Night |
| Night 800 | `#2E2A25` | سطح بالاتر/کارت |
| Gold 400 | `#EAD8A6` | Gold روی زمینهٔ تیره |
| White | `#FFFFFF` | متن روی تیره |

**رنگ‌های وضعیت (از سند برند — معتبر):**
| Token | HEX | نقش |
|---|---|---|
| Pomegranate 600 | `#B94A43` | خطا / خطر / urgency واقعی |
| Sage 600 | `#657C63` | Verified / safe |
| Sky 500 | `#7C9EB2` | accent ثانویهٔ محدود |

**قواعد رنگ:** Gold همه‌چیز نیست؛ Pomegranate فقط خطا/کمبود واقعی؛ Sage فقط وضعیت قابل اثبات؛ Sponsored با label متنی؛ وضعیت‌ها علاوه بر رنگ متن/آیکون داشته باشند؛ **HEX مستقیم در کامپوننت ممنوع — semantic tokens**. نسبت: ۶۰–۷۰٪ سطح خنثی، ۱۵–۲۰٪ عکاسی، ۵–۱۰٪ بلوک تیره، ۵–۸٪ Gold.

### Day/Night
System پیش‌فرض؛ انتخاب Day/Night/System. تغییر خودکار غروب/طلوع بدون انتخاب کاربر ممنوع. Hero شبانه/ticket/scanner/share preview می‌توانند همیشه Night باشند (با تست خوانایی). Checkout آرام و بدون تغییر تم ناگهانی.

### تایپوگرافی
- **Dana** و **Vazirmatn** — فونت‌های برندبوک (SemiBold / Medium / Regular). Dana برای تیتر/Display، Vazirmatn برای متن UI.
- اعداد فارسی؛ **tabular figures** برای قیمت/زمان.
- **letter-spacing مصنوعی روی فارسی ممنوع.**
- line-height متن ~1.55–1.75؛ تیتر ~1.2–1.4.
- Scale موبایل: 34/26/20/16/14/12 (متن مهم زیر 14px ممنوع).
- فونت Display نهایی = Dana (برندبوک)؛ لاتین = Open Decision.

### لوگو — **برندبوک واقعی موجود است**
برندبوک (`Visual Identity/IMG_4821.JPG` و `IMG_4822.JPG`) شامل:
- **لاک‌آپ اصلی:** نشان location-pin با کلاه بافتنی و حرف «P» + لوگوتایپ «پلن چیه» + تگ‌لاین «برنامه چیه؟ بریم زندگی!»
- **نسخه‌های افقی/عمودی**، **نسخهٔ تک‌رنگ (line-art)**، **آیکون اپ** (سه حالت: روشن/تیره/دایره‌ای).
- **Do & Don't** برای لوگو در برندبوک مشخص شده.

> **قاعدهٔ محافظت:** نشان location-pin محافظت‌شده است. بدون تأیید صریح مالک بازطراحی/جایگزینی/ترکیب نشود. لبخند جاده‌ای ردشده و نباید احیا شود. **فایل برداری (SVG/AI) هنوز در repo نیست** — فقط JPG مرجع موجود است؛ استخراج SVG = کار باقی‌مانده.

### Chiyo — **شخصیت واقعی برند**
Chiyo همان **نشان زندهٔ location-pin با کلاه بافتنی** است (نه یک کاراکتر جدا). برندبوک **۵ حالت** نشان می‌دهد:
1. **گوش می‌دهد** (با هدفون)
2. **دنبال تجربه‌های جدید** (با کوله‌پشتی)
3. **با دوستان** (جفت)
4. **با خانواده** (سه‌تایی)
5. **با دوربین** (عکاسی)

> سند برند ۶ Pose دیگر (Curious/Thinking/Guide/Celebration/Oops/Welcome) را هم پیشنهاد داده — این‌ها **مکمل** حالت‌های برندبوک‌اند، نه جایگزین.
> **قاعدهٔ استفاده:** محدود و مینیمال. **فقط** در onboarding، empty state منتخب، کمک Plan Builder، success معنادار، خطای بی‌خطر. **نه** روی همهٔ کارت‌ها، نه در Checkout، نه کنار هر فیلد. Rive فقط فاز بعد.

### ارزش‌های برند (از برندبوک)
تجربه‌های واقعی و به‌یادماندنی · حال خوب تضمینی · برنامه‌های خاص برای هر سلیقه · رزرو سریع و آسان · همراهی با دوستان · ساخت خاطره‌های ماندگار · کشف جای‌های جدید · ساختن حال خوب · زندگی در لحظه · ماجراجویی و کشف.

### تگ‌لاین برند
**«برنامه چیه؟ بریم زندگی!»** (از برندبوک) — این نسخهٔ تأییدشده‌تر از تگ‌لاین پیشنهادی سند است.

### Motion — امضای «The Amber Path»
خط مسیر کهربایی که تصاویر، توقف‌های Plan، مراحل و لحظهٔ قطعی‌شدن را به هم وصل می‌کند. **حرکت فقط با دلیل UX.**

| نوع | مدت |
|---|---|
| Hover/Press | 100–140ms |
| Micro interaction | 120–180ms |
| Component transition | 180–240ms |
| Shared element/page | 240–360ms |
| Plan assembly | 350–550ms |
| Celebration | حداکثر ~600ms |

**ممنوع:** background animation دائمی، parallax سنگین، scroll-jacking، auto-scroll، انیمیشن در checkout/فرم مالی، QR متحرک، انیمیشن بدون reduced-motion fallback.

### Design System Architecture
1. **Foundations:** color, type, spacing, grid, radius, elevation, motion, icon
2. **Primitives:** button, input, select, checkbox, radio, avatar, badge, tooltip
3. **Patterns:** Plan card, Host card, event metadata, price block, invitation panel
4. **Flows:** Discover, Create, Join, Checkout, Check-in, Host operations
5. **Templates:** Home, Discover, Plan Detail, Create, Profile, Host Center, Live Room
6. **Brand assets:** logo, Chiyo, Amber Path, photography, share cards

- **Spacing:** 4px base — `4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96`
- **Radius:** XS 6، SM 10، MD 14، LG 20، XL 28، Pill
- **Elevation:** سایهٔ کم‌کنتراست؛ ترجیح border/surface contrast بر shadow سنگین
- **Component states:** default, hover, focus-visible, pressed, selected, disabled, loading, success, error, empty, offline

### Plan Visual Anatomy
Cover، title، Mode (Onsite/Online)، Date & time، Duration، Location/Online access، Price (Free/Paid)، Capacity، Host identity، Join policy، Privacy status، Category/mood tags، Trust/verification، CTA.

### Plan Card Modes
Editorial (تصویر بزرگ + hook)، Decision (زمان/فاصله/قیمت/ظرفیت برجسته)، Compact List، My Plan (status + اقدام بعدی)، Host Management، Live (آینده).

---

## ۲۰. زبان و کپی‌رایتینگ

لحن: فارسی محاوره‌ایِ تمیز، طبیعی، باهوش، کوتاه، صمیمی؛ نه اداری، نه خودمانیِ افراطی، نه شعاری.

| موقعیت | فارسی | انگلیسی |
|---|---|---|
| Home | امروز دلت چی می‌خواد؟ | What are you in the mood for? |
| Discover | یه چیز تازه کشف کن | Find something new |
| Create | یه پلن تازه بچین | Make a plan |
| Join | منم هستم | I'm in |
| Invite | این پلن رو با بقیه شریک شو | Bring others along |
| Save | نگهش دار برای بعد | Save for later |
| Success | پلنت قطعی شد! | Your plan is set! |
| Empty | هنوز اینجا خبری نیست؛ اولین پلن رو بساز | Nothing here yet. Start the first plan. |
| Recommendation | چرا این پلن بهت پیشنهاد شده؟ | Why this plan? |
| Social | آدم‌های هم‌سلیقه‌ات رو پیدا کن | Find your kind of people |

### قواعد کپی UI
- CTA با فعل روشن شروع شود؛ یک CTA اصلی غالب در هر صفحه.
- خطاها سرزنش نکنند؛ علت و راه‌حل بدهند.
- در پرداخت/لغو/ایمنی شوخی ممنوع.
- ادعای اثبات‌نشده ممنوع؛ ظرفیت محدود فقط وقتی واقعی است.
- Verified/Popular/Trending/Sponsored تعریف عملیاتی داشته باشند.
- فارسی و انگلیسی ترجمهٔ لفظی یکدیگر نباشند.

### Microcopy نمونه
- Empty Saved: «هنوز چیزی نگه نداشتی؛ شاید وقت کشف کردنه.»
- No results: «با این فیلترها چیزی پیدا نکردیم. محدوده یا زمان رو کمی بازتر کن.»
- Offline: «اتصال ضعیفه؛ اطلاعات ذخیره‌شده هنوز در دسترسه.»
- Payment pending: «پرداخت هنوز تأیید نشده. قبل از تلاش دوباره وضعیت رو بررسی می‌کنیم.»
- Capacity full: «ظرفیت تکمیل شده؛ اگر فهرست انتظار فعاله، می‌تونی درخواست بدی.»

---

## ۲۱. معماری فنی

### اصل
**Modular monolith.** microservices زودهنگام ممنوع مگر دلیل واقعی. **Stack و hosting = Open Decision** (پس از audit و ارزیابی هزینه/مهارت/hosting).

### اصول
- منطق دامنه خارج از UI
- schema validation در مرز API
- use-case/application layer
- repository/service برای data access
- **server-side + object-level authorization**
- migrations نسخه‌بندی‌شده
- provider **adapters** (Payments, Notifications, Maps, Media, Live)
- idempotent join/payment/check-in
- signed webhooks + replay protection + reconciliation
- logging بدون دادهٔ حساس
- seed دادهٔ نمونه جدا از دادهٔ واقعی
- backup و آزمون restore
- timezone و currency صریح
- invitation token خام ذخیره نشود
- stable event schemas، correlation IDs

### ساختار پیشنهادی (قابل ساده‌سازی)
```
apps/web/
  app/
  components/
  styles/
packages/
  domain/        (plans, catalog, discovery, invitations, bookings, editorial, quality)
  application/   (use-cases, policies)
  infrastructure/(database, repositories, payments, maps, media)
  contracts/
  design-system/
tests/           (unit, integration, e2e)
docs/            (PRODUCT_MASTER, decisions/, architecture/, operations/)
```
> اگر monorepo پیچیدگی بی‌مورد است، یک repository ساده با مرزبندی پوشه‌ای روشن بهتر است.

### نقشه (Map)
- **Neshan** برای search/POI و بازکردن مسیر — قابل ارزیابی.
- **MapLibre + self-hosted OSM/PMTiles** برای استقلال — قابل ارزیابی.
- Google Maps و Mapbox برای بازار فعلی مطلوب نیستند.
- مسیر طبیعت فقط GPX/دادهٔ معتبر.
- route image/SVG/elevation در زمان انتشار pre-render؛ full map on-demand.

### Performance Targets (اندازه‌گیری روی دستگاه/شبکهٔ واقعی)
LCP < 2.5s، CLS < 0.1، Home JS ~150KB gzipped. Responsive images، lazy loading، fixed aspect ratios، cache با توجه به تازگی داده.

### امنیت (OWASP API Top 10)
object-level authorization، authentication، property/function authorization، resource consumption، sensitive business flows، SSRF، misconfiguration، inventory، unsafe API consumption. secure session، rate limit (login/invite/vote/report)، XSS protection، server validation، secrets در environment، عدم log کردن OTP/token/payment، upload با signed URL + محدودیت نوع/حجم.

---

## ۲۲. KPI و Analytics

### North Star
**تعداد مشارکت‌های واقعی و معتبر تکمیل‌شده در پلن‌ها در هر هفته** (Verified Completed Participations / Week)، تفکیک‌شده بر اساس Onsite/Online، Free/Paid، Public/Private، نوع Host.

> صرف ساخت یا تأیید Plan، تکمیل واقعی محسوب نمی‌شود. روش تأیید تکمیل باید تعریف و ضدتقلب باشد.

### قیف
`visit → discover → detail → save → start Plan → recommendation → choose → confirm → invite → complete → memory/feedback → return`

### Metrics
- **Activation:** اولین پیشنهاد مرتبط، اولین Save/Join/Create، زمان تا اولین ارزش.
- **Discovery:** impression→detail، detail→join، zero-result، پیشنهاد نامرتبط، freshness.
- **Conversion:** join→checkout، payment verified، membership confirmed، refund.
- **Participation:** check-in، attendance، no-show، cancellation، رضایت.
- **Recommendation:** Precision/Recall@K، NDCG@K، diversity، novelty، coverage، hard-constraint violation (هدف صفر).
- **Trust:** private access incidents، fraud، duplicate QR، safety reports، privacy incidents.
- **Business:** organizer activation/retention، GMV، net revenue.

### Guardrails
شکایت ایمنی، اطلاعات غلط، افشای Plan/Memory، پیشنهاد ناممکن، خطای پرداخت/بلیت، محتوای بدون مجوز، تبلیغ پنهان، performance ضعیف.

### Analytics Event Taxonomy (حداقل)
`plan_list_viewed, recommendation_requested, recommendation_impression, recommendation_opened, recommendation_hidden, search_submitted, filter_applied, plan_detail_viewed, plan_saved, plan_creation_started, plan_draft_saved, plan_published, invitation_created, invitation_opened, invitation_revoked, join_started, join_requested, join_approved, membership_confirmed, checkout_started, payment_verified, payment_failed, refund_requested, refund_completed, ticket_issued, ticket_checked_in, attendance_verified, plan_cancelled, plan_completed, feedback_submitted, taste_consent_changed, social_request_sent, social_connection_accepted, plan_reported, moderation_action_taken`

> هر event: schema_version، actor role، plan mode/visibility/price model، category، source surface، ranker version، timestamp، consent context. **raw invitation token، ticket secret، payment secret، private location در analytics ممنوع.**

---

## ۲۳. تست و QA

### لایه‌ها
Domain unit، API/application integration، DB transaction/concurrency، provider contract، Gherkin acceptance، E2E، visual regression، accessibility، security، load، payment chaos/reconciliation، live media (آینده).

### Concurrency حیاتی
آخرین ظرفیت + simultaneous join، آخرین بلیت + concurrent checkout، duplicate webhook، payment success after hold expiry، host cancellation during checkout، repeated check-in، invitation max-use race، revoke concurrent with join، multiple staff scan same ticket، double submit create/publish.

### Fixtures
Public/Private، Free/Paid، Onsite/Online، Open/Approval/Invite-only، Full/Cancelled/Completed، stale/verified، timezone، Persian variants، low bandwidth، provider unavailable، blocked/suspended.

### Test Matrix (Design QA)
360px Android mid-range، 390px iPhone، 430px large mobile، 768px tablet، 1024px، 1280px laptop، 1440px desktop، Persian RTL / English LTR، Day/Night، reduced motion، keyboard only، slow/no network/reconnect، long title/missing image/no avatar، large text/zoom، private vs public، free vs paid، onsite vs online.

### E2E مسیرهای حیاتی
خانه بدون حساب، کشف/فیلتر، جزئیات، مقاله-to-Plan، ساخت/ویرایش Plan، دعوت مهمان، رأی/availability، تأیید، ورود و رزرو، Planهای من، بازخورد، گزارش اطلاعات غلط، `/join`.

### Definition of Done
Acceptance criteria پاس؛ تست خودکار؛ authorization تست؛ loading/empty/error؛ accessibility؛ analytics؛ no PII/secret leak؛ docs؛ observability؛ migration/rollback؛ demo و پذیرش Product Owner.

---

## ۲۴. Roadmap و Release Gates

### فازهای PRD (۱۰ فاز)
- **Phase 0:** Product Discovery & Architecture (PRD traceability، domain model، ADR، ERD، risk register)
- **Phase 1:** Foundation & Design System (RTL، tokens، components، auth، DB، states، tests)
- **Phase 2:** Catalog, Content Operations & Trust (provenance، Curator admin، media rights، `/join`)
- **Phase 3:** Home, Worlds, Discover & Magazine
- **Phase 4:** Recommendation Engine v1
- **Phase 5:** Plan Builder v1
- **Phase 6:** AI Experience Layer v1
- **Phase 7:** Plan Together & Memory/Taste
- **Phase 8:** Creator, Support & Commerce
- **Phase 9:** Launch Readiness & Growth

### Release Plan (Gherkin Blueprint — عملیاتی‌تر)
| Release | محتوا | Gate |
|---|---|---|
| **R0** | Discovery & Blueprint (audit، product map، ERD، permissions، state machines، risks) | تأیید blueprint |
| **R1** | Foundation (Identity/Guest، profile، RTL design system، navigation، Plan domain، admin/audit، CI/test/security) | پایهٔ قابل تست |
| **R2** | Create & Publish Onsite (wizard، schedule/location/capacity، public/private، free/paid، preview/publish/draft، Host dashboard پایه) | Host Plan معتبر منتشر کند |
| **R3** | Discover & Recommendation Baseline (search، browse، location/manual، filters، rule-based، explanations، analytics/golden set) | کاربر Plan مرتبط پیدا کند |
| **R4** | Join & Private Invitation (free join، approval، invite link/QR، private access، capacity concurrency، membership) | Public/Private Free end-to-end |
| **R5** | Paid Join & Ticketing (order/hold، payment adapter، webhook، ticket، refund/cancel، reconciliation) | تست پول واقعی، duplicate webhook، race، refund |
| **R6** | Event Operations (notifications، host comms، check-in، attendance، report، completion/feedback) | یک رویداد واقعی از ایجاد تا check-in و تکمیل |
| **R7** | Taste & Social (feedback، taste controls، consent، social discovery، mutual connection، block/report) | privacy-safe personalization/social |
| **R8** | Organizer & Supply Scale (Organization، staff roles، verification، curator، trust ops، reporting) | عملیات چند برگزارکننده |
| **R9** | Online Plans baseline (Online Plan، secure access، scheduled sessions، attendance، moderation/report) | تجربهٔ آنلاین زمان‌دار امن |
| **R10** | Live Interactive Beta (broadcaster، viewer، moderator، media provider، playback token، reaction/chat، reconnect، safety، recording، load/abuse) | beta محدود با runbook |

### بعد از launch (مشروط به اثبات نیاز)
Near Me Now (پس از تراکم عرضه)، route stories پیشرفته، voting چندگزینه‌ای، Who's Going (opt-in)، AI concierge chat، Rive Chiyo، Plan passport، Originals، organizer marketplace، analytics پیشرفته.

### ردشده/خارج از هسته
feed عمومی، followers، DM عمومی، live location، ranking خریدنی، انتشار خودکار Creator، دادهٔ ساختگی، loyalty بی‌هدف، ticket resale، seat maps، microservices زودهنگام، AI chat به‌عنوان هسته.

---

## ۲۵. مدل کسب‌وکار و GTM

### ارزش
- **کاربر:** تجربهٔ باکیفیت، تصمیم سریع‌تر، هماهنگی گروهی، گزینهٔ رایگان.
- **برگزارکننده:** مخاطب مرتبط و تقاضای واقعی.
- **کسب‌وکار محلی:** دیده‌شدن زمینه‌مند و مشتری جدید.
- **هنرمند:** معرفی و اتصال به مخاطب.

### درآمدهای بالقوه
1. کمیسیون رزرو/بلیت
2. ابزار حرفه‌ای برگزارکننده
3. کمپین تجاری با برچسب شفاف
4. همکاری محتوایی و اسپانسرینگ
5. بستهٔ خدماتی کسب‌وکار
6. Plan Chiye Originals (آینده)

> کشف، مجله، ساخت Plan، دعوت و تجربه‌های رایگان باید رایگان بمانند. رتبهٔ تحریریه خریدنی نیست. مدل نهایی بعد از اعتبارسنجی.

### فرضیه‌های نیازمند اعتبارسنجی
نرخ ساخت/تکمیل Plan، سهم تجربهٔ نیازمند رزرو، willingness-to-pay برگزارکننده، کمیسیون قابل تحمل، هزینهٔ تأمین داده/محتوا، CAC، بازگشت کاربر.

### GTM
پایلوت تهران در سه خوشه: **انقلاب–کریمخان**، **تجریش–دربند**، **شهرک غرب–سعادت‌آباد**. هدف عملیاتی اولیه: ۵۰–۱۰۰ تجربهٔ تأییدشده (ترکیب رایگان/کم‌هزینه/پولی). ریتم هفتگی «آخر هفته پلن چیه؟» چهارشنبه/پنج‌شنبه. محتوای ویدئویی: ~۶۰٪ الهام/تجربه، ۴۰٪ دعوت ظریف برگزارکننده. روایت احساسی/سینمایی، نه تبلیغ مستقیم.

### نقش عملیاتی
**Editorial & Experience Curator** (نیمه‌وقت): کشف نامزد → جمع‌آوری داده → تماس → بازدید → بررسی کیفیت/ایمنی → مجوز تصویر → ثبت منبع/اطمینان → انتشار → بازبینی → اصلاح/تعلیق.

---

## ۲۶. حریم خصوصی، ایمنی و داده

- حداقل‌سازی دادهٔ شخصی و گشتن بدون حساب.
- حذف حساب و data path روشن.
- پیشنهاد نگهداری Plan تکمیل‌شده: ۱۲ ماه (با امکان حذف زودتر)؛ اسناد مالی قانونی جداگانه. **نیازمند تأیید حقوقی.**
- برای فعالیت پرریسک: سطح دشواری، تجهیزات، آب‌وهوا، محدودیت‌ها، نیاز راهنما، هشدارها. **پلتفرم ایمنی را تضمین نمی‌کند.**
- گزارش محتوای خطرناک/نادرست، رسیدگی به حقوق عکس، شکایت برگزارکننده، تعلیق تا بررسی، audit trail.
- Review جعلی و دستکاری امتیاز کنترل شود.

---

## ۲۷. Open Decisions (نیازمند تأیید مالک)

1. **Stack و hosting**
2. Provider نقشه (Neshan/MapLibre)، پیامک، پرداخت
3. سیاست حقوقی و retention
4. مدل قیمت‌گذاری/commission و payout
5. Taxonomy نهایی (با کاربران)
6. روش ضدتقلب تأیید تکمیل Plan
7. سطح personalization
8. Provider و هزینهٔ AI
9. جزئیات نسخهٔ اول Plan Together
10. اصطلاحات Plan/Event/Experience در UI/domain
11. Hybrid در چه نسخه‌ای؟
12. Online در MVP: scheduled link یا interactive room؟
13. روش authentication/verification
14. Jalali/Gregorian و timezone
15. Currency و واحد محاسبه/نمایش/تسویه
16. Payment gateway و محدودیت قانونی
17. Refund/cancellation policy
18. Waitlist و hold duration
19. Capacity unlimited یا سقف
20. Age/identity checks
21. نمایش تعداد/هویت شرکت‌کنندگان
22. Social discovery چه داده‌ای نمایش دهد؟
23. Chat درون Plan یا announcement کافی؟
24. چه اطلاعاتی از Private پیش از Join دیده شود؟ زمان reveal مکان؟
25. Online/offline check-in
26. Verified attendance methodology
27. Public reviews یا private feedback؟
28. Organizer verification tiers
29. Media rights
30. Data retention/deletion
31. Personalization consent granularity
32. Ranking weights و sponsored placement
33. Map provider و route accuracy
34. Live media provider/architecture
35. Live chat policy/moderator ratio
36. Recording/replay default
37. Captions/transcription
38. Live participant capacity
39. Data residency/privacy/legal
40. SLA/support hours
41. ~~رنگ‌های HEX نهایی و نسبت‌ها~~ → **حل شد:** برندبوک واقعی در `Visual Identity/` (پالت Cream/Gold/Earth/Ink + Night). فقط نسبت‌ها و contrast نهایی باقی است.
42. ~~فونت Display فارسی~~ → **حل شد:** Dana (تیتر) + Vazirmatn (متن). فونت لاتین هنوز باز است.
43. ~~فایل مرجع نهایی Chiyo~~ → **حل شد:** Chiyo = نشان زندهٔ location-pin؛ ۵ حالت در برندبوک. **SVG برداری هنوز استخراج نشده.**
44. ~~نسخه‌های نهایی lockup لوگو~~ → **حل شد:** برندبوک شامل افقی/عمودی/تک‌رنگ/آیکون + Do&Don't. **SVG برداری هنوز استخراج نشده.**
45. ~~Tagline جهانی نهایی~~ → **حل شد:** «برنامه چیه؟ بریم زندگی!» (برندبوک).
46. وزن‌های دقیق motion و curves
47. حضور ثابت/متغیر Night band در Day mode
48. نام/جایگاه نهایی Worlds در بازار جهانی
49. سبک نهایی کارت‌ها و Home hero
50. نام/هویت live mode
51. سیاست نمایش علایق و social graph در کشورها
52. Trademark/domain availability برای PlanChie?

---

## ۲۸. Risk Register

| Risk | اثر | کنترل |
|---|---|---|
| Overselling | مالی/اعتماد | atomic capacity hold + concurrency test |
| پرداخت موفق، عضویت ناموفق | مالی | reconciliation queue |
| جعل پرداخت با redirect | مالی | server-side verification |
| افشای Private | privacy/safety | scoped token + object auth |
| اشتباه QR دعوت و بلیت | fraud | purpose-specific credential |
| اطلاعات غلط Host | trust/safety | provenance، report، verification |
| پیشنهاد نامرتبط | retention | hard filters + evaluation |
| Cold start | کیفیت کشف | context + supply curated |
| Popularity bias | fairness | re-ranking + exposure audit |
| Social unwanted | privacy/abuse | opt-in + mutual consent |
| رویداد ناایمن | physical safety | disclosure/report/host policy |
| لغو و refund | مالی | state machine |
| اینترنت ضعیف | operations | optimized check-in/offline design |
| Abuse در Live | safety | moderation + emergency controls |
| هزینهٔ streaming | unit economics | capacity tiers + provider review |
| AI hallucination | trust | evidence validation + fallback |
| Provider dependency | continuity | adapters + portability |
| Scope creep | schedule | release gates + non-goals |

---

## ۲۹. معیار پذیرش نهایی (Definition of Launch-Ready)

محصول آمادهٔ عرضه است اگر:
1. ارزش محصول در چند ثانیه فهمیده شود.
2. Home، Magazine و Discover بدون حساب کار کنند.
3. دادهٔ واقعی، منبع‌دار و تازه باشد.
4. تجربهٔ رایگان و پولی هر دو قابل استفاده باشند.
5. با ورودی کم پیشنهاد اولیه بگیریم.
6. Hard constraints در recommendation و Plan رعایت شوند.
7. پیشنهاد و رد گزینه توضیح‌پذیر باشد.
8. Plan چندتوقفی و شدنی ساخته شود.
9. مقاله/تجربه به Plan تبدیل شود.
10. گروه با لینک امن و بدون نصب مشارکت کند.
11. Memory/Taste خصوصی و قابل کنترل باشد.
12. Creator مسیر ارسال و پیگیری داشته باشد.
13. Support شواهد و rubric داشته باشد.
14. محتوای تأییدنشده قطعی نمایش داده نشود.
15. RTL، موبایل، Day/Night و accessibility درست باشند.
16. Motion هدفمند و reduced-motion compliant باشد.
17. loading/empty/error/success کامل باشد.
18. E2Eهای حیاتی پایدار باشند.
19. محصول بدون API خارجی حیاتی قابل استفاده باشد.
20. AI fallback داشته باشد و بدون شواهد ادعای واقعیت نکند.
21. عملیات پشتیبانی، moderation، monitoring و rollback آماده باشد.

---

## ۳۰. واژه‌نامه

| واژه | تعریف |
|---|---|
| **Plan** | تجربه/برنامهٔ جمعی اصلی (موجودیت مرکزی) |
| **PlanStop** | یک توقف یا بخش Plan |
| **Experience** | تجربهٔ قابل کشف، رایگان یا پولی |
| **CatalogItem** | رکورد Place/Event/Route/Idea/Guide |
| **World** | قلمرو موضوعی تجربه |
| **Magazine** | محتوای الهام‌بخش و اجرایی متصل به Plan |
| **Edit** | مجموعهٔ تحریریه‌ای تجربه‌ها/Planها |
| **Onsite** | حضور در مکان فیزیکی |
| **Online** | تجربه در بستر دیجیتال |
| **Hybrid** | تجربهٔ ترکیبی |
| **Host** | سازنده/مسئول Plan |
| **Participant** | عضو/شرکت‌کننده |
| **Organizer** | برگزارکنندهٔ فردی/سازمانی |
| **Co-host** | هم‌میزبان با دسترسی محدود |
| **Moderator** | مدیر تعاملات/ایمنی |
| **Public** | قابل کشف عمومی |
| **Private** | فقط با مجوز/دعوت |
| **Invitation** | مجوز scoped برای مشاهده/Join |
| **Ticket QR** | credential مستقل check-in |
| **Membership** | رابطهٔ کاربر با Plan |
| **Join Request** | درخواست عضویت منتظر تأیید |
| **Order** | سفارش خرید |
| **Payment** | وضعیت مالی |
| **Ticket** | مجوز ورود |
| **Check-in** | ثبت ورود واقعی |
| **Attendance** | حضور ثبت‌شده |
| **Recommendation** | پیشنهاد متناسب با context |
| **Taste Profile** | ترجیحات صریح/مجاز |
| **Social Connection** | ارتباط دوطرفه با رضایت |
| **Live Session** | نشست پخش زنده |
| **Broadcaster** | Host پخش‌کننده |
| **Viewer** | تماشاگر |
| **Curator** | مسئول کشف، بررسی و نگهداری کیفیت |
| **Memory** | خاطرهٔ خصوصی عضو |
| **Taste** | ترجیحات قابل مشاهده و کنترل کاربر |
| **VerificationRecord** | سابقهٔ منبع، زمان و روش تأیید |
| **QualityAssessment** | ارزیابی تجربه بر اساس rubric |
| **Gherkin** | زبان ساختاریافته Given/When/Then |
| **INVEST** | معیار کیفیت Story |
| **DoR / DoD** | Definition of Ready / Done |

---

## ۳۱. دستورالعمل برای هر جلسهٔ جدید

1. **این فایل را بخوان.** اگر نیاز به جزئیات بیشتر بود، سند مربوطه را در ریشهٔ پروژه بخوان.
2. **قبل از کدنویسی، audit کن:** ساختار، صفحات، دیتابیس، API، تست‌ها، docs، deployment، debt فنی.
3. **تصمیم قطعی را بی‌دلیل نقض نکن.** فرضیه را واقعیت جا نزن. داده جعل نکن.
4. **قبل از abstraction/dependency/microservice، ضرورت را ثابت کن.**
5. **تغییر معماری مهم را در ADR ثبت کن.**
6. **هدف، محصول منسجم و قابل عرضه است؛** نه صرفاً تعداد زیاد قابلیت یا تست سبز.
7. **هر فاز را با demo، تست و acceptance report تحویل بده.**
8. **هزینه، deployment، انتشار عمومی یا تغییر مخرب بدون تأیید مالک انجام نشود.**

### قالب گزارش هر فاز
هدف و دامنه؛ تصمیم‌ها؛ فایل‌ها/ماژول‌های تغییرکرده؛ migrationها؛ تست‌ها و نتیجه؛ معیارهای پذیرش؛ ریسک/بدهی فنی؛ demo/screenshots؛ تصمیم لازم برای ادامه.

---

## ۳۲. وضعیت فعلی پروژه (۲۰۲۶-۱۱-۲۹)

- **کد موجود:** هیچ. چهار سند + `PROJECT_KNOWLEDGE.md` + `CLAUDE.md` در ریشهٔ `d:\PlanChie`.
- **assetهای برند:** `Visual Identity/IMG_4821.JPG` و `IMG_4822.JPG` — برندبوک واقعی (لوگو، Chiyo، پالت، تایپ، آیکون، Do&Don't). **فقط JPG؛ SVG برداری هنوز استخراج نشده.**
- **هدف فعلی:** ساخت **نسخهٔ وب + PWA** (نصب‌پذیر، آفلاین‌پذیر، فارسی RTL، mobile-first).
- **ابزارهای نصب‌شده:** ۲۰ skill، ۱۰ agent عمومی، ۶ command، ۲ hook در `.claude/`.
- **ایجنت‌های اختصاصی PlanChie:** ۱۲ ایجنت `planchie-*.md` در `.claude/agents/`.
- **قدم بعدی پیشنهادی:** Blueprint کوتاه (Product Map، ERD، Sitemap، Permission Matrix، Story Map) → تأیید → Foundation (R1) به‌صورت vertical slice.

---

**اصل نهایی:** PlanChie? باید حس دعوت به یک زندگی جذاب‌تر را بدهد — و وقتی کاربر «بله» می‌گوید، قابل‌اعتماد کار کند.
