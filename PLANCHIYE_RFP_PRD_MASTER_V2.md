# PlanChiye | سند جامع PRD + RFP برای بازسازی از صفر
**نسخه ۲.۰ — ۲۸ نوامبر ۲۰۲۶**  
**بازار آغازین:** ایران، پایلوت تهران | **زبان:** فارسی و RTL-first

> مأموریت: طراحی و ساخت دوباره پلن چیه به‌عنوان «برنامه‌ریز تجربه‌های جمعی»؛ محصولی که ایده را به برنامه، برنامه را به تجربه واقعی، تجربه را به خاطره و خاطره را به شناخت بهتر سلیقه تبدیل می‌کند.

## 0. دستور اجرایی و سلسله‌مراتب تصمیم‌ها

این سند از سند مادر محصول نسخه ۱.۰ (۲۱ نوامبر)، سند تصمیم‌های طراحی/UX (۱۸ نوامبر)، ممیزی و بریف فاز ۸ (۲۰ نوامبر) و تصمیم‌های متأخر پروژه جمع‌بندی شده است. تصمیم‌های صریح و متأخر مالک محصول بر پیشنهادهای قدیمی‌تر اولویت دارند. هرجا تصمیم قطعی وجود ندارد، موضوع باید با برچسب **Open Decision** ثبت شود؛ فرضیه نباید واقعیت معرفی شود.

**برای مدل سازنده:** ابتدا سند را کامل بخوان، سپس repository را audit کن. در مرحله اول هیچ کدی را تغییر نده. گزارش معماری، UX، AI، recommendation، roadmap و ریسک‌ها را ارائه کن و منتظر تأیید مالک بمان.

### تصمیم‌های تثبیت‌شده
- جایگاه غالب: برنامه‌ریز تجربه‌های جمعی.
- Plan موجودیت مرکزی است، نه Event یا Booking.
- رزرو/پرداخت فرعی و اختیاری‌اند؛ تجربه رایگان و کم‌هزینه به‌اندازه تجربه پولی ارزشمند است.
- کشف و مجله بدون ثبت‌نام ممکن باشند.
- فارسی و RTL از ابتدا؛ موبایل و اینترنت ضعیف اولویت طراحی‌اند.
- داده واقعی، منبع، تاریخ بررسی و سطح اطمینان باید ثبت شود.
- پیشنهادها توضیح‌پذیر باشند؛ hard constraint با AI یا امتیاز نرم دور زده نشود.
- هماهنگی گروهی خصوصی و ساده باشد؛ شبکه اجتماعی عمومی، feed، DM عمومی و live location خارج از هسته‌اند.
- حمایت از طبیعت، هنرمندان و کسب‌وکارهای مستقل باید مبتنی بر معیار و شواهد باشد.
- اسپانسر شفاف و جدا از رتبه ارگانیک تحریریه باشد.
- خط مسیر کهربایی امضای Motion است؛ reduced motion الزامی است.
- لوگوی فعلی location pin تا تصمیم و مرجع جدید دست‌نخورده بماند.
- Chiyo محدود و با شخصیت بالغ/مینیمال استفاده شود، نه به‌عنوان تزئین همه‌جا.
- معماری آغازین modular monolith؛ microservice زودهنگام ممنوع.
- معیار اصلی موفقیت Plan واقعاً تکمیل‌شده است، نه صرفاً بازدید یا ساخت Plan.

### تصمیم‌های باز
Stack و hosting، نقشه/پیامک/پرداخت، سیاست حقوقی و retention، مدل قیمت‌گذاری، taxonomy نهایی، روش ضدتقلب تأیید تکمیل Plan، سطح personalization، provider و هزینه AI، و جزئیات نسخه اول Plan Together باید بررسی و تأیید شوند.

---

# بخش اول — PRD

## 1. تعریف محصول، مسئله و وعده

**پلن چیه؟** پلتفرمی برای کشف تجربه‌های واقعی، الهام گرفتن، ساختن برنامه، هماهنگی با دیگران، انجام تجربه و ثبت خاطره است.

وعده محصول: **از «یه کاری کنیم» به «یه پلن واقعی و قطعی» برسیم.**

چرخه راهبردی:
`Idea → Plan → Experience → Memory → Taste → Better Idea`

چرخه اجرایی:
`Inspiration → Discovery → Decision → Planning → Invitation → Experience → Memory → Learning → Better Discovery`

مشکل کاربر کمبود گزینه نیست؛ پراکندگی اطلاعات، بی‌اعتمادی به ساعت/قیمت/مکان، سختی تصمیم‌گیری، هماهنگی گروهی و فاصله میان الهام و اجرای واقعی است.

پلن چیه نباید به سایت بلیت‌فروشی، دایرکتوری مکان، وبلاگ سئویی، شبکه اجتماعی عمومی، اپ تخفیف یا چت‌بات نمایشی تقلیل پیدا کند.

## 2. کاربران و Jobs To Be Done

- **فرد جویای تجربه:** نمی‌داند امروز/امشب چه کند؛ می‌خواهد با چند ورودی ساده پیشنهاد بگیرد.
- **زوج/دو نفر:** تجربه متناسب با حال‌وهوا، بودجه، زمان و فاصله می‌خواهد.
- **گروه دوستان:** ایده، گزینه، زمان و هماهنگی را در یک لینک خصوصی می‌خواهد.
- **کاوشگر شهر/طبیعت:** تجربه‌ها و مسیرهای تازه و قابل اعتماد می‌خواهد.
- **Creator/Organizer:** می‌خواهد تجربه‌اش به مخاطب مناسب برسد و وضعیت بررسی را بداند.
- **هنرمند/کسب‌وکار مستقل:** معرفی معتبر و اتصال به مخاطب واقعی می‌خواهد.
- **Curator/تحریریه:** کشف، راستی‌آزمایی، انتشار و نگهداری کیفیت محتوا را انجام می‌دهد.

Jobs:
1. وقتی نمی‌دانم چه کار کنم، چند پیشنهاد مناسب و قابل اجرا می‌خواهم.
2. وقتی مقاله یا تجربه‌ای الهام‌بخش می‌بینم، می‌خواهم همان را به Plan تبدیل کنم.
3. وقتی با دوستان برنامه می‌چینم، می‌خواهم با یک لینک و بدون نصب اپ مشارکت کنند.
4. می‌خواهم بدانم چرا یک گزینه پیشنهاد شده و اطلاعاتش چقدر معتبر است.
5. بعد از تجربه می‌خواهم خاطره و بازخورد خصوصی ثبت کنم تا پیشنهاد بعدی بهتر شود.
6. به‌عنوان برگزارکننده می‌خواهم تجربه‌ام را ارسال و وضعیت بررسی را پیگیری کنم.

## 3. معماری محصول و ماژول‌ها

1. Home
2. Worlds / دنیاهای تجربه
3. Discover / کشف
4. Magazine / مجله
5. Recommendation Engine
6. AI Experience Layer
7. Plan Builder
8. Plan Together
9. Memory & Taste
10. Support
11. Creator / Organizer
12. Trust, Operations & Moderation

ناوبری موبایل پیشنهادی: خانه، کشف، پلن‌ها، من؛ مجله باید دسترسی روشن داشته باشد. نقشه داخل Discover است، نه تب مستقل Near.

Routeهای مفهومی:
`/`, `/explore`, `/mag`, `/mag/[slug]`, `/world/[slug]`, `/place/[slug]`, `/experience/[slug]`, `/route/[slug]`, `/plan`, `/plan/[id]`, `/plans`, `/join`, `/creator/[slug]`, `/login`, `/profile`, `/admin`.

## 4. Home و Worlds

خانه باید در چند ثانیه حس «امروز چه چیزی می‌توانم تجربه کنم؟» بدهد. Editorial، تصویری، زنده و متنوع باشد؛ نه هشت ریل هم‌شکل و تکراری.

ترتیب محتوایی پیشنهادی:
1. Hero تصویری/روایی.
2. ورودی سریع «امروز دلت چی می‌خواد؟» یا «چه پلنی بچینیم؟».
3. انتخاب‌های امشب و آخر هفته، فقط با داده معتبر و تازه.
4. دنیاهای تجربه.
5. Plan Chiye Edits و انتخاب تحریریه.
6. مجله و روایت‌ها.
7. Planهای آماده و تجربه‌های قابل تبدیل به Plan.
8. حمایت از طبیعت، هنرمندان و کسب‌وکارهای مستقل.
9. چرایی پلن چیه.

اگر داده واقعی برای ماژول وجود ندارد، آن ماژول پنهان یا با محتوای تحریریه‌ای معتبر جایگزین شود؛ داده ساختگی ممنوع.

هفت دنیای پایه:
- حرکت و ماجراجویی: دوچرخه، کوه، کمپ، آفرود مسئولانه، سنگ‌نوردی، کایاک، دویدن.
- هنر و خلاقیت: سفال، نقاشی، عکاسی، صنایع‌دستی، گالری و ورکشاپ.
- موسیقی و شب: اجرای زنده، جَز، DJ night، موسیقی مستقل و سینمای روباز.
- طبیعت و سفر کوتاه: رصد ستاره، کمپ مسئولانه، پیک‌نیک، سفر یک‌روزه و پرنده‌نگری.
- غذا و دورهمی: کافه‌گردی، فودتراک، بازار غذا، آشپزی گروهی.
- شهر و فرهنگ: معماری، محله‌گردی، تاریخ، تور محلی و هنر خیابانی.
- آرامش و حال خوب: یوگا، مدیتیشن، کتاب‌خوانی، باغ و پیاده‌روی آرام.

هر World اکوسیستم مقاله، راهنما، مکان، رویداد، مسیر، ایده، Plan آماده و Creator مرتبط دارد.

## 5. Magazine / مجله

مجله یک Lifestyle Publication واقعی است، نه وبلاگ سئویی. باید الهام‌بخش، تصویری، خوش‌سلیقه و اجرایی باشد و هر مقاله به تجربه یا Plan منتهی شود.

ترکیب تحریریه اولیه (فرضیه): ۳۰٪ کشف تجربه، ۲۵٪ Plan و راهنمای اجرایی، ۲۰٪ فرهنگ/هنر/آدم‌های مستقل، ۱۵٪ طبیعت و مسئولیت اجتماعی، ۱۰٪ روایت سبک زندگی.

ساختار مقاله:
1. عنوان و لید تصویری.
2. تجربه چیست و برای چه کسی مناسب است؟
3. چرا ارزش امتحان دارد؟
4. مکان، زمان و فصل مناسب.
5. مدت، هزینه تقریبی و دشواری.
6. وسایل لازم و مراحل اجرا.
7. ایمنی، دسترسی و محدودیت‌ها.
8. مسئولیت محیطی/اجتماعی در صورت ارتباط.
9. مکان‌ها و برگزارکنندگان مرتبط با اطلاعات تأییدشده.
10. CTA: **«همینو پلن کن»**.

صفحه مجله باید حس کاغذی/editorial داشته باشد و محتوای آن به Plan Builder متصل باشد. مقاله صرفاً برای SEO تولید نشود.

سیاست تصویر:
- عکس مکان واقعی فقط از همان مکان یا تهیه/تأییدشده توسط تیم.
- عکس حال‌وهوا جای عکس واقعی مکان مشخص ننشیند.
- تصویر AI مدرک تصویری مکان/رویداد واقعی جا زده نشود.
- منبع، عکاس، مجوز، attribution و محل استفاده هر asset ثبت شود.
- 4:5 نسبت نمایشی ترجیحی کارت‌هاست؛ نه الزام رد upload.
- پوستر می‌تواند artifact گالری باشد، اما اطلاعات اصلی باید ساختاریافته و قابل جست‌وجو بماند.

## 6. Support / حمایت

حمایت ستون هویتی و تحریریه‌ای است، نه badge تزئینی.

محورها:
- **طبیعت و جامعه محلی:** زباله، حیات‌وحش، پوشش گیاهی، آتش، اندازه گروه، آسیب مسیر، احترام به جامعه محلی، ایمنی و آمادگی اضطراری.
- **هنرمندان مستقل:** موسیقی‌دان، تئاتر، هنرمند تجسمی، صنایع‌دستی، مدرس ورکشاپ.
- **کسب‌وکار مستقل:** کافه، فودتراک، تولیدکننده محلی، گالری، راهنمای محلی و تجربه‌محور.

وضعیت شواهد باید روشن باشد: بررسی تحریریه، اظهار برگزارکننده، ارزیابی‌نشده یا نیازمند بازبینی. ادعای سبز/مسئولانه بدون شواهد ممنوع.

Rubric کیفیت: کیفیت تجربه، صداقت وعده، ایمنی، اصالت، مسئولیت محیطی، اثر اجتماعی، دسترس‌پذیری و تناسب قیمت. پرداخت پول یا محبوبیت به‌تنهایی کیفیت نیست. Sponsored جدا از رتبه ارگانیک نمایش داده شود.

## 7. Catalog، Data Provenance و Curator

انواع کاتالوگ: Place، Event، Route، Activity/Idea، Guide و Experience. Plan از یک یا چند مورد ساخته می‌شود؛ همه چیز Event نیست.

هر رکورد: شناسه پایدار، عنوان، نوع، توضیح، موقعیت، شهر/محله، ساعت/زمان، قیمت/بازه، سن/دسترسی، دشواری، ظرفیت، رسانه/مجوز، وضعیت انتشار، منبع، تاریخ دریافت، تاریخ تأیید، تأییدکننده، سطح اطمینان و زمان بازبینی.

برای داده حساس به زمان provenance الزامی است. ساعت/قیمت قدیمی نباید تازه جلوه کند. داده کم‌اطمینان پنهان یا با برچسب مناسب نمایش داده شود.

فرایند:
`Candidate → Data Collection → Contact → Visit/Verification → Quality/Safety Review → Media Permission → Provenance → Publish → Recheck → Update/Suspend`

نقش نیمه‌وقت Editorial & Experience Curator برای انتخاب، تماس، بازدید، بررسی ساعت/قیمت/موقعیت، مجوز عکس و کشف عرضه‌کنندگان در نظر گرفته شده است.

پایلوت تهران: انقلاب–کریمخان، تجریش–دربند، شهرک غرب–سعادت‌آباد. هدف عملیاتی اولیه ۵۰ تا ۱۰۰ تجربه تأییدشده با ترکیب رایگان، کم‌هزینه و پولی است؛ این عدد شرط فنی launch نیست.

## 8. Recommendation Engine

هدف: از میان تجربه‌های واقعی و معتبر، گزینه‌های سازگار با نیت، حال‌وهوا، زمان، بودجه، گروه، دسترسی، موقعیت و سلیقه را پیدا کند و آن‌ها را به Plan شدنی تبدیل کند.

### ورودی
- زمان/تاریخ و مدت.
- محدوده یا نقطه شروع با اجازه کاربر.
- تعداد نفر و نوع همراهی.
- بودجه و سقف سخت.
- علاقه و World.
- حال‌وهوا/انرژی: آرام، پرتحرک، اجتماعی، خلاق، رمانتیک، ماجراجویانه.
- رفت‌وآمد، سن، دسترسی و دشواری.
- رایگان/کم‌هزینه/پولی.
- با رضایت: ذخیره‌ها، Planهای قبلی، تجربه‌های تکمیل‌شده و بازخورد.

### Pipeline
1. **Candidate Retrieval:** بازیابی بر اساس زمان، محدوده، نوع، انتشار و تازگی.
2. **Hard Filtering:** حذف بسته/لغوشده/منقضی، عبور از بودجه سخت، ناسازگاری سن/دسترسی/دشواری، زمان سفر غیرواقعی، ظرفیت ناموجود، داده منقضی یا خطر ناسازگار.
3. **Ranking:** تناسب نیت و حال‌وهوا، taste، کیفیت تأییدشده، تازگی داده، ارزش نسبت به هزینه، فاصله، تنوع، انتخاب تحریریه، مسئولیت محیطی و محبوبیت با وزن محدود و ضدتقلب.
4. **Plan Feasibility & Diversity:** ترتیب توقف‌ها، زمان انتقال، بودجه کل، فشردگی برنامه، تنوع و گزینه جایگزین.

وزن‌های دقیق را بدون داده نساز. ابتدا baseline rule-based و قابل بازتولید بساز، سپس با ارزیابی آفلاین و تست کاربر تنظیم کن.

### توضیح‌پذیری
برای هر پیشنهاد: چرا پیشنهاد شده، کدام ورودی کاربر تطبیق دارد، کدام داده تأیید شده، چه چیزی تخمینی است و چرا گزینه‌های دیگر حذف شده‌اند. sponsored نباید پنهانی رتبه ارگانیک را تغییر دهد.

### سنجش
نرخ انتخاب، تبدیل به Plan، تأیید و تکمیل Plan، رد و علت، لغو به علت اطلاعات غلط، تازگی داده، رضایت، تنوع و شکایت. baseline، offline replay، golden cases، تست edge cases، آزمایش کنترل‌شده و امکان rollback الزامی‌اند.

## 9. AI Experience Engine

AI لایه نامرئی کیفیت و فهم محصول است؛ نه چت‌باتی که برای هر کار مکالمه طولانی تحمیل کند. AI جایگزین قوانین قطعی، دیتابیس، hard constraints، ایمنی یا تأیید انسانی نیست.

### مسئولیت‌ها
1. **Intent parsing فارسی:** تبدیل «جمعه شب یه برنامه آروم برای دو نفر، نزدیک مرکز و نه خیلی گرون» به context ساختاریافته شامل زمان، تعداد نفر، حال‌وهوا، بودجه، محدوده، constraints، confidence و فیلدهای ناقص.
2. **Plan assistance:** پیشنهاد ترتیب توقف، تشخیص تناقض، ساخت draft از مقاله/تجربه، جایگزین و خلاصه اشتراک‌گذاری.
3. **Comparison & explanation:** توضیح trade-off ارزان‌تر/نزدیک‌تر/آرام‌تر/کوتاه‌تر.
4. **Memory/Taste:** استخراج ترجیح صریح از تجربه و بازخورد فقط با رضایت، confidence و امکان اصلاح.
5. **Editorial copilot:** draft کردن خلاصه، دسته، tag، استخراج فیلد ناقص و تشخیص تکراری؛ انتشار و تأیید نهایی فقط انسانی.

### ممنوعیت‌ها
- ساخت مکان، قیمت، ساعت، ظرفیت، مسیر یا review جعلی.
- ادعای تأیید داده بدون VerificationRecord.
- دور زدن hard constraint و safety.
- انتشار خودکار محتوای Creator.
- تغییر رتبه ارگانیک به سود اسپانسر.
- ذخیره ترجیح حساس بدون رضایت.
- ثبت تجربه تکمیل‌شده از روی حدس.

### معماری
AI orchestrator کوچک؛ prompt و schema versioned؛ structured output؛ validation پیش از استفاده؛ context محدود و مجاز؛ ابزارهای محدود؛ log شامل model/provider، prompt version، evidence IDs، output، cost و validation status؛ fallback قطعی در timeout/خطا؛ عدم وابستگی AI در checkout و authorization.

### معیار ارزش
AI باید نسبت به baseline غیرهوشمند زمان تصمیم را کم کند، سؤال‌های لازم را کاهش دهد، Plan قابل اجرا را بیشتر کند یا کیفیت توضیح/عملیات تحریریه را بهتر کند. اگر lift قابل اندازه‌گیری ندارد، در مسیر اصلی استفاده نشود.

## 10. Plan Builder

ورودی‌ها تدریجی و اختیاری: زمان، مدت، محدوده، تعداد نفر، همراهی، mood، علاقه، بودجه، رفت‌وآمد، سن، دسترسی و دشواری. با حداقل اطلاعات پیشنهاد اولیه بده.

Plan شامل عنوان، هدف/mood، تاریخ، اعضا و مجوز، بودجه، توقف‌ها، ترتیب، مدت، انتقال، هشدارها، گزینه جایگزین، وضعیت داده، دعوت‌ها و خاطره خصوصی اعضاست.

هر Plan یک یا چند PlanStop دارد. هر Stop به CatalogItem یا توضیح سفارشی متصل است.

وضعیت‌های تصمیمی: Draft، Proposed/Awaiting decision، Confirmed، Cancelled. «در حال اجرا» و «انجام‌شده» ترجیحاً از رخداد/زمان مشتق شوند. خاطره هر عضو مستقل است.

Plan بیش از حد فشرده نساز. مسیر طبیعت فقط با GPX/داده معتبر؛ مسیر ساختگی ممنوع. زمان سفر نامطمئن برچسب تخمینی داشته باشد.

## 11. Plan Together و Privacy

نسخه پایه:
- لینک خصوصی برای Plan.
- مشاهده خلاصه توسط مهمان بدون حساب/نصب.
- «پایم / شاید / نمیام».
- اعلام زمان آزاد در صورت نیاز.
- مشاهده نتیجه و تأیید/لغو دعوت.
- خرید و مالکیت حساب نیازمند ورود.

امنیت invite:
- token تصادفی غیرقابل حدس.
- ذخیره hash، نه token خام.
- revoke/rotate.
- scope محدود به همان Plan.
- مهمان به رأی/availability دسترسی دارد، نه مالکیت یا خرید.
- rate limit و anti-spam.

خارج از هسته: feed عمومی، followers، DM عمومی، live location و نمودار عمومی حضور. Plan خصوصی پیش‌فرض؛ Memory هر عضو خصوصی است و مالک Plan حق ویرایش/حذف خاطره عضو دیگر را ندارد. Split payment نسخه اول خارج از scope است.

## 12. Memory & Taste

تفکیک دقیق:
- Saved: ذخیره برای بعد.
- Planned: در Plan قرار گرفته.
- Completed: با روش معتبر تکمیل ثبت شده.
- Memory: یادداشت/عکس/برداشت خصوصی.
- Feedback: ارزیابی پس از تجربه.
- Taste Profile: ترجیحات قابل مشاهده، ویرایش و کنترل.

ساخت Plan به معنی تکمیل نیست. ثبت Memory و استفاده در personalization opt-in باشد. کاربر بتواند profile را ببیند، اصلاح کند، حذف کند یا personalization را خاموش کند. روش نهایی ضدتقلب برای تأیید تکمیل Plan یک Open Decision است.

## 13. Creator / Organizer و Support

صفحه `/join` برای برگزارکننده، هنرمند، مکان و کسب‌وکار مستقل:
1. معرفی ارزش همکاری.
2. انتخاب نوع همکاری.
3. ارسال اطلاعات پایه.
4. ارسال تجربه/رویداد.
5. وضعیت بررسی.
6. اصلاح اطلاعات.
7. انتشار پس از تأیید.

ارسال اولیه می‌تواند بدون حساب باشد؛ مدیریت بلندمدت و عملیات حساس نیازمند احراز هویت است. Marketplace استخدام برگزارکننده کسب‌وکار جداگانه است و در هسته نسخه اول نیست.

## 14. Booking / Payment / Ticket

رزرو فرعی است. اگر خارج از پلتفرم انجام می‌شود، واضح اعلام شود. در صورت پرداخت داخلی: server-side confirmation، reconciliation، idempotency، status مستقل، لغو/استرداد، audit، جلوگیری از overselling و شفافیت کارمزد لازم است.

Offline ticket design:
- PWA بلیت و QR را cache کند.
- scanner پیش از رویداد guest list را دریافت کند.
- اعتبارسنجی آفلاین با public-key signature؛ secret سرور در scanner قرار نگیرد.
- Ed25519، device authorization، snapshot، ثبت اسکن و duplicate flag پیشنهاد شده است.
- duplicateهای چند scanner آفلاین بعد از sync reconcile شوند.
- پیش از launch، door test واقعی انجام شود.

## 15. Design System

شخصیت: معاصر، خوش‌سلیقه، گرم، زنده و editorial؛ نه SaaS سرد، نه کودکانه و نه مارکت‌پلیس تخفیف.

Day/Night:
- Night با جوهر گرم، امضای برند.
- Day با زمینه کرم برای مطالعه.
- System پیش‌فرض؛ انتخاب Day/Night/System.
- تغییر خودکار غروب/طلوع بدون انتخاب کاربر انجام نشود.
- Hero شبانه، ticket، scanner و share preview می‌توانند همیشه Night باشند، مشروط به تست خوانایی.

رنگ نقش‌محور:
- Amber: action/time.
- Pomegranate: urgency/error/real scarcity.
- Sage: trust/safe/verified.
- neutral warm برای سطوح.
رنگ تنها حامل معنا نباشد.

Typography:
- Vazirmatn برای UI.
- اعداد فارسی؛ tabular figures برای قیمت/زمان.
- Display فارسی مجزا برای تیترهای شاخص در صورت مجوز.
- scale پیشنهادی 34/26/20/16/14/12؛ body line-height حدود 1.6؛ letter-spacing برای فارسی ممنوع.

Photography:
- 4:5 ترجیح نمایشی.
- عکس واقعی با مجوز و focal point.
- warm grade ملایم.
- عکس مکان از عکس حال‌وهوا جدا.
- پوستر در gallery artifact، نه منبع داده ساختاریافته.

Chiyo:
- محدود به empty state، success، onboarding و picker.
- روی تمام کارت‌ها و checkout تکرار نشود.
- Rive برای آینده.

## 16. Motion System

اصل: Motion فقط وقتی به فهم تغییر، رابطه، ترتیب، مسیر یا نتیجه عمل کمک کند.

امضای برند: **خط مسیر کهربایی** که تصاویر، توقف‌های Plan، مسیر تجربه و لحظه قطعی‌شدن را به هم وصل می‌کند.

الگوها:
1. Path/route line و reveal توقف‌ها.
2. Shared element از کارت به صفحه جزئیات.
3. Bottom sheet برای فیلتر/انتخاب/share.
4. feedback ذخیره، انتخاب و «پایم».
5. Plan assembly.
6. Plan confirmed.
7. skeleton loading در شکل محتوا.
8. success محدود با Chiyo.

زمان‌های پیشنهادی: feedback 120ms، component 220ms، page 320ms، success خاص تا حدود 600ms. CSS برای micro-interaction، View Transitions برای page/shared element، Motion library به‌صورت lazy برای gesture/spring و SVG برای مسیر/timeline. Lottie/GSAP برای نسخه اول لازم نیست؛ Rive بعداً فقط برای Chiyo.

RTL-aware، reduced-motion، fallback ثابت، و animation عمدتاً با transform/opacity. فرم مالی و checkout باید پایدار و بدون حرکت غیرضروری باشند. auto-scroll، background دائم متحرک، scroll-jacking و parallax اپ ممنوع.

Motion بر اساس نوع تجربه:
- طبیعت: route line و elevation profile؛ draw once سپس ثابت.
- تور: timeline و توقف‌های شماره‌دار.
- کارگاه/غذا: timeline ساده و عمدتاً ثابت.
- کافه/موسیقی: pin و تصویر ثابت.
- نقشه عمومی فقط پس از تراکم عرضه.

## 17. Business Model & GTM

درآمدهای بالقوه: commission رزرو، ابزار حرفه‌ای Organizer، کمپین شفاف، همکاری محتوایی/sponsorship، بسته خدمات کسب‌وکار و Originals در آینده. مدل نهایی بعد از اعتبارسنجی.

کشف، مجله، ساخت Plan، دعوت و تجربه رایگان باید رایگان بمانند. رتبه تحریریه خریدنی نیست.

فرضیه‌های تجاری: نرخ تکمیل Plan، سهم تجربه نیازمند رزرو، willingness-to-pay برگزارکننده، commission قابل تحمل، هزینه محتوا/داده، CAC و retention.

پایلوت تهران در سه خوشه فوق؛ هدف ۵۰–۱۰۰ تجربه تأییدشده. رشد با مجله، Edits، تجربه‌های واقعی و shareable Plan. ریتم هفتگی «آخر هفته پلن چیه؟» چهارشنبه/پنج‌شنبه؛ زمان دقیق انتشار نهایی شود. جهت محتوای ویدئویی: حدود ۶۰٪ الهام و تجربه برای مخاطب، ۴۰٪ دعوت ظریف از برگزارکننده‌ها. روایت احساسی/سینمایی، نه تبلیغ مستقیم.

## 18. Architecture, Data & Security

پیشنهاد آغازین: modular monolith. منطق دامنه خارج از UI؛ schema validation در مرز API؛ use-case/application layer؛ repository/service برای data access؛ server-side authorization و object-level access؛ migrations نسخه‌بندی‌شده؛ provider adapters؛ تست دامنه، integration و E2E؛ logging بدون داده حساس؛ backup و restore؛ idempotency؛ timezone/currency صریح.

دامنه‌های منطقی: Identity، Catalog، Discovery، Recommendation، AI، Plans، Collaboration، Memory، Editorial، Creator، Commerce، Trust، Media، Moderation، Analytics. این‌ها مرز مفهومی‌اند، نه الزاماً سرویس جدا.

موجودیت‌های مفهومی:
User, TasteProfile, Place, Event, Route, Activity/Idea, CatalogItem, Plan, PlanStop, PlanParticipant, Invitation, AvailabilityResponse, SavedItem, Memory, Feedback, EditorialArticle, EditorialCollection, Creator, Organizer, Organization, MediaAsset, MediaRight, QualityAssessment, DataSource, VerificationRecord, ModerationReport, Booking, Ticket, Payment, CheckIn, Notification, RecommendationRun, RecommendationReason, AIOutputAudit.

Stack نهایی پس از audit و بررسی هزینه/مهارت/hosting تعیین شود. ساختار ساده و تک‌repo در صورت کفایت بر monorepo پیچیده ترجیح دارد.

نقشه:
- Neshan برای search/POI و بازکردن مسیر قابل ارزیابی.
- MapLibre و self-hosted OSM/PMTiles برای استقلال قابل ارزیابی.
- Google Maps و Mapbox برای بازار هدف فعلی گزینه مطلوب نیستند.
- مسیر طبیعت فقط GPX/داده معتبر.
- route image/SVG/elevation در زمان انتشار pre-render شود؛ full map on-demand.

امنیت:
- حداقل‌سازی داده؛ guest browsing.
- حذف حساب و data path روشن.
- retention پیشنهادی قدیمی برای Plan تکمیل‌شده ۱۲ ماه بوده و نیازمند تأیید حقوقی است.
- secure session، rate limit، XSS protection، server validation، secrets خارج از کد، عدم log کردن OTP/token/payment.
- object-level access برای Plan و Memory.
- upload محدودشده و کنترل امنیتی.
- backup و restore drill.
- سیاست نهایی با مشاوره حقوقی بازار هدف.

Performance targets پیشنهادی برای تست: LCP <2.5s، CLS <0.1، Home JS حدود 150KB gzipped یا کمتر روی پروفایل تست مشخص؛ اعداد باید در دستگاه/شبکه واقعی اندازه‌گیری شوند. Responsive images، lazy loading، fixed aspect ratios و cache با توجه به تازگی داده.

## 19. QA, Accessibility & Analytics

Unit: Plan rules، filters/ranking، time/budget، privacy، data freshness، AI schema/fallback.  
Integration: DB integrity، invite، access control، Memory privacy، verification، payment/offline ticket.  
E2E: guest home، discover، detail، article-to-plan، create/edit Plan، guest invite/vote، confirm، booking، My Plans، Memory/Feedback، report inaccurate data، `/join`.  
Visual regression: mobile/desktop، Day/Night، RTL، loading/empty/error/success.  
Accessibility: semantic HTML، keyboard، focus، screen reader، RTL focus order، contrast، labels، alt، reduced motion، TalkBack فارسی.

تحقیق کاربر پیشنهادی: هر دو هفته ۵ کاربر در تهران با سناریوی ثابت. قبل از تثبیت Home و detail، prototype قابل کلیک تست شود.

North Star: **تعداد Planهای واقعاً تکمیل‌شده در هفته.**

قیف: visit → discover → detail → save → start Plan → recommendation → choose → confirm → invite → complete → memory/feedback → return.

Guardrails: شکایت ایمنی، اطلاعات غلط، افشای Plan/Memory، پیشنهاد ناممکن، خطای پرداخت/بلیت، محتوای بدون مجوز، تبلیغ پنهان و performance ضعیف.

---

# بخش دوم — ROADMAP فازبندی‌شده

## Phase 0 — Product Discovery & Architecture
خروجی: PRD traceability، domain model، user journeys، ADR، stack options، ERD، risk register، roadmap و تخمین.  
Gate: تأیید هسته Plan، privacy، provenance، scope و معماری توسط مالک.

## Phase 1 — Foundation & Design System
Repo/tooling، RTL، typography، Day/Night tokens، components، navigation، guest browsing، auth پایه، DB/migrations، error/loading/empty/success، تست پایه.  
Gate: مسیر پایه موبایل و هر دو theme پایدار.

## Phase 2 — Catalog, Content Operations & Trust
مدل کاتالوگ، provenance، Curator admin، review/publish، media rights، quality assessment، `/join`، search و detail.  
Gate: یک تجربه واقعی از candidate تا publish و recheck قابل مدیریت باشد.

## Phase 3 — Home, Worlds, Discover & Magazine
Home editorial، Worlds، Discover، detail، Magazine، Edits، مقاله-to-Plan، weekly drop و shareable content.  
Gate: کاربر بدون حساب از الهام به تجربه معتبر و شروع Plan برسد.

## Phase 4 — Recommendation Engine v1
Context schema، retrieval، hard filters، rule ranking، diversity، explanation، logging، evaluation و fixtures.  
Gate: خروجی بازتولیدپذیر و توضیح‌پذیر؛ هیچ hard constraint نقض نشود.

## Phase 5 — Plan Builder v1
Plan/Stop، ورودی تدریجی، افزودن/حذف/مرتب‌سازی، زمان‌بندی، بودجه، feasibility، alternatives، lifecycle و My Plans.  
Gate: کاربر Plan واقعی بسازد، اصلاح و ذخیره کند.

## Phase 6 — AI Experience Layer v1
Persian intent parser، structured extraction، clarification policy، comparison/explanation، draft Plan، fallback، prompt/model versioning و golden test set.  
Gate: lift قابل اندازه‌گیری نسبت به baseline؛ در غیر این صورت AI در مسیر اصلی فعال نشود.

## Phase 7 — Plan Together & Memory/Taste
Invite امن، guest view، پایم/شاید، availability، privacy، private memory، feedback، taste profile و personalization اولیه.  
Gate: مهمان بدون حساب مشارکت کند و داده خصوصی محفوظ بماند.

## Phase 8 — Creator, Support & Commerce
Creator/Organizer، submission/review، ابزارهای پایه، حمایت و rubric، booking/payment در صورت تأیید، ticket/offline verification و audit.  
Gate: عرضه‌کننده مسیر شفاف داشته باشد؛ commerce فقط پس از تست کامل فعال شود.

## Phase 9 — Launch Readiness & Growth
پایلوت تهران، ۵۰–۱۰۰ تجربه هدف، user research، performance/accessibility/security audit، monitoring، support runbook، weekly editorial، story cards، KPI dashboard و rollback.  
Gate: مسیر حیاتی پایدار، داده معتبر و پشتیبانی آماده باشد.

### بعد از launch، مشروط به اثبات نیاز
Near Me Now پس از تراکم عرضه؛ route stories پیشرفته؛ voting چندگزینه‌ای؛ Who's Going با opt-in/privacy؛ AI concierge chat؛ Rive Chiyo؛ Plan passport سبک؛ Originals؛ organizer marketplace و analytics پیشرفته.

### ردشده/خارج از هسته
feed عمومی، followers، DM عمومی، live location، ranking خریدنی، انتشار خودکار Creator، داده ساختگی، loyalty امتیازی بی‌هدف، ticket resale، seat maps، microservices زودهنگام و AI chat به‌عنوان هسته.

---

# بخش سوم — RFP: درخواست پیشنهاد برای ساخت محصول

## 20. مأموریت پیمانکار یا مدل سازنده

شما مسئول Product Architecture، UX/UI، Design/Motion، Software Engineering، AI و Recommendation Systems، QA و Security هستید. محصول را از صفر و بر اساس این سند طراحی کنید؛ نه اینکه صرفاً ظاهر یا کد فعلی را کپی کنید.

## 21. دامنه خدمات
1. Product discovery و رفع ابهام.
2. User journey و information architecture.
3. UX research و clickable prototype.
4. Design system و motion system.
5. معماری، domain model، ERD و API contracts.
6. Home، Worlds، Discover و Magazine.
7. Recommendation Engine.
8. AI Experience Layer.
9. Plan Builder و Plan Together.
10. Memory/Taste.
11. Creator/Organizer و Support.
12. Commerce/ticketing در صورت تأیید.
13. پنل تحریریه و عملیات.
14. Analytics، monitoring، QA، deployment و handover.

## 22. تحویل‌دادنی‌های الزامی
- Architecture diagram و ADRها.
- Sitemap، user flows و clickable prototype.
- Design tokens/components و Motion specification.
- Domain model و ERD.
- API contracts.
- Recommendation specification و evaluation report.
- AI architecture، prompt/schema catalog و evaluation plan.
- Privacy/security threat model.
- Test strategy و coverage report.
- Deployment/runbook و local setup.
- Risk register و roadmap.
- Source code کامل و مستند.
- گزارش پذیرش هر فاز.

## 23. پرسش‌هایی که پیشنهاددهنده باید پاسخ دهد
1. معماری پیشنهادی چیست و چرا؟
2. چه چیزهایی در monolith می‌مانند؟
3. مرز دامنه‌ها چگونه تعریف می‌شود؟
4. موتور پیشنهاد با داده کم چطور شروع می‌کند؟
5. AI کجا ارزش واقعی دارد و کجا نباید استفاده شود؟
6. چگونه hallucination و داده ساختگی مهار می‌شود؟
7. کیفیت و تازگی کاتالوگ چگونه تضمین می‌شود؟
8. مهمان بدون حساب چگونه در Plan Together مشارکت می‌کند؟
9. حریم خصوصی Plan و Memory چگونه حفظ می‌شود؟
10. راهکار اینترنت ضعیف و provider محدود چیست؟
11. هزینه ماهانه در سناریوی کم/متوسط/رشد چقدر است؟
12. ریسک فنی، حقوقی و عملیاتی چیست؟
13. چه چیزی قبل launch و چه چیزی بعد launch ساخته می‌شود؟
14. معیار قبول/رد هر فاز چیست؟

## 24. روش اجرا و کنترل تغییر
- کار را به vertical sliceهای کوچک تقسیم کنید.
- در هر فاز design/contract، implementation، test و demo داشته باشید.
- تغییر معماری/dependency مهم با ADR.
- هر ادعای داده‌ای منبع داشته باشد.
- قابلیت نمایشی به‌عنوان قابلیت واقعی معرفی نشود.
- هزینه، deployment، انتشار عمومی یا تغییر مخرب بدون تأیید مالک انجام نشود.
- پس از هر فاز گزارش تفاوت با PRD، تست‌ها، ریسک‌ها و تصمیم لازم ارائه شود.

---

# بخش چهارم — معیار پذیرش نهایی

محصول آماده عرضه است اگر:
1. ارزش محصول در چند ثانیه فهمیده شود.
2. Home، Magazine و Discover بدون حساب کار کنند.
3. داده واقعی، منبع‌دار و تازه باشد.
4. تجربه رایگان و پولی هر دو قابل استفاده باشند.
5. با ورودی کم پیشنهاد اولیه بگیریم.
6. hard constraints در recommendation و Plan رعایت شوند.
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

# بخش پنجم — پرامپت شروع برای مدل سازنده

تو Principal Product Architect، Senior PM، UX/UI & Motion Lead، Staff Engineer، AI Systems Engineer، Recommendation Engineer و QA/Security Lead پروژه PlanChiye هستی.

**مأموریت:** محصول را از صفر طراحی و پیاده‌سازی کن. این سند را کامل بخوان. هدف سایت نمایشی یا نمونه اولیه بی‌منطق نیست؛ هدف محصول واقعی و منسجم برای کشف، برنامه‌ریزی و انجام تجربه‌های جمعی است.

### مرحله اول: فقط تحلیل، بدون کدنویسی
- کل repository، فایل‌ها، git status، branch، remote، DB، API، تست‌ها، docs و deployment را بررسی کن.
- هیچ تغییر موجود را overwrite یا discard نکن.
- اگر repo در دسترس نیست، صریح اعلام کن و تحلیل محصول را بر اساس همین سند انجام بده.
- گزارش بده: برداشت محصول، ماژول‌ها، معماری و trade-off، domain model/ERD، sitemap/user journeys، recommendation design، AI boundaries، design/motion، trust/data operations، ریسک‌ها، Open Decisions، roadmap/gates و تخمین effort/cost با فرض‌های روشن.
- پس از گزارش منتظر تأیید مالک بمان.

### مرحله دوم: پس از تأیید
- ابتدا Phase 1 را vertical slice اجرا کن.
- پیش از توسعه کامل، Home و Plan flow را با prototype قابل کلیک تست کن.
- هر فاز را با demo، تست و acceptance report تحویل بده.
- پس از هر فاز برای تأیید توقف کن.

### قوانین غیرقابل مذاکره
- Plan را به Event یا Booking تقلیل نده.
- مجله، recommendation، AI، Memory و Support را در یک چرخه متصل نگه دار.
- AI جایگزین منطق قطعی، داده واقعی، safety gate یا تأیید انسانی نیست.
- داده/مکان/قیمت/عکس/رویداد/review جعل نکن.
- از microservice و dependency غیرضروری دوری کن.
- فارسی، RTL، موبایل، شبکه ضعیف، privacy و reduced motion از ابتدا رعایت شوند.
- تصمیم معماری مهم را در ADR ثبت کن.
- هیچ هزینه، انتشار، deployment یا تغییر مخرب بدون تأیید انجام نشود.

### قالب گزارش هر فاز
هدف و دامنه؛ تصمیم‌ها؛ فایل‌ها و ماژول‌های تغییرکرده؛ migrationها؛ تست‌ها و نتیجه؛ معیارهای پذیرش؛ ریسک/بدهی فنی؛ demo/screenshots؛ تصمیم لازم برای ادامه.

---

# پیوست — واژه‌نامه

| اصطلاح | تعریف |
|---|---|
| Plan | برنامه یک یا چند تجربه برای فرد/گروه |
| PlanStop | یک توقف یا بخش Plan |
| Experience | تجربه قابل کشف، رایگان یا پولی |
| CatalogItem | رکورد Place/Event/Route/Idea/Guide |
| World | قلمرو موضوعی تجربه |
| Magazine | محتوای الهام‌بخش و اجرایی متصل به Plan |
| Edit | مجموعه تحریریه‌ای تجربه‌ها/Planها |
| Creator/Organizer | سازنده یا برگزارکننده تجربه |
| Curator | مسئول کشف، بررسی و نگهداری کیفیت |
| Memory | خاطره خصوصی عضو |
| Taste | ترجیحات قابل مشاهده و کنترل کاربر |
| Recommendation | خروجی موتور پیشنهاد |
| AI Experience Layer | فهم زبان طبیعی و کمک به برنامه‌ریزی |
| VerificationRecord | سابقه منبع، زمان و روش تأیید |
| QualityAssessment | ارزیابی تجربه بر اساس rubric |

**اصل نهایی:** پلن چیه باید کمک کند آدم‌ها تجربه‌های واقعی بیشتری را با کیفیت، اعتماد و هماهنگی بهتر زندگی کنند. هر تصمیم محصول، طراحی و فنی باید در خدمت این هدف باشد.
