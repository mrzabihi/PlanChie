# نقشه‌ی دارایی‌های تصویری پلن‌چیه؟

> به‌روزرسانی: ۲۰۲۶-۱۲-۰۵ · منبع: `Visual Identity/Assets/` · نسخه‌ی داخل پروژه: `apps/web/public/brand/`
> قاعده‌ی کلی: تصویرسازی‌های شفاف شناور با `drop-shadow`؛ صحنه‌های تمام‌صفحه (Hero) داخل قاب با نسبت حفظ‌شده

## Hero — پنج مفهوم × دو ترکیب (Landscape/Portrait)

منبع: `Visual Identity/Assets/ILLUSTRATION/Hero/` · داخل پروژه: `public/brand/hero/{landscape,portrait}/`
همه **کدر (بدون شفافیت)** و WebP (~۱۳۰–۱۵۰KB). Portrait بازچینش مستقل است، نه crop.
ابعاد: Landscape 1672×941 (16:9) · Portrait 941×1672 (9:16).

| فایل | مفهوم | کاربرد پیشنهادی |
|---|---|---|
| `01-world-in-your-hand` | جهان تجربه‌ها در دستان تو؛ کره‌ی زمین و والیبال ساحلی | **صفحه ورود/ثبت‌نام** (کنار فرم در دسکتاپ) · هرو لندینگ مهمان |
| `02-discover-experiences` | کشف هنر، طبیعت، کتاب، سینما، موسیقی | **صفحه کشف** (`/discover`) — خالی/راهنما |
| `03-create-a-plan` | ساخت پلن با زمان، مکان و جزئیات | **صفحه ساخت پلن** (`/plans/new`) — بالای ویزارد |
| `04-join-and-share` | دعوت و پیوستن به جمع | صفحه دعوت‌نامه / پلن خصوصی (آینده R4) |
| `05-people-and-communities` | آدم‌ها، گروه‌ها و اجتماع‌ها | **صفحه گروه‌ها** (`/groups`) — خالی/راهنما |

**Art direction:** با `<picture>` نسخه‌ی Portrait را زیر 768px بارگذاری کن؛ هرگز Landscape را
با `object-fit: cover` در قاب عمودی نبر. نسبت حفظ شود؛ نقطه‌ی کانونی با `object-position` کنترل شود.

## Splash — مسکات و کارت‌های شیشه‌ای

منبع: `Visual Identity/Assets/ILLUSTRATION/Splash Page/PlanChie-Splash.html` (خودکفا، بدون وابستگی شبکه)
داخل پروژه: `public/brand/splash-mascot.webp` (894×1263، شفاف، ~92KB — استخراج‌شده از base64 همان فایل)

عناصر: مسکات پین با انیمیشن bob، هاله، سه کارت شیشه‌ای (نقشه/تقویم/آدم‌ها)، نوار پیشرفت ۳ثانیه‌ای،
سه mood تصادفی (spring/orbit/peek)، برند `PlanChie?` با `direction:ltr; unicode-bidi:isolate`.
رنگ‌ها همان پالت برند (paper #F6F2E9، gold #CBB183، sage #79938A، ink #2E2A25).

## No 3 — زمین و زمان (۵ صحنه کدر)

داخل پروژه: `public/brand/no3/earth-*.png` (1672×941). کاربرد: هرو خانه، بخش زمان، دعوت.

## No 3 — محصولی (۱۱ تصویرسازی شفاف)

داخل پروژه: `public/brand/no3/*.webp` (1536×1024). کاربرد بر اساس `docs/illustrations.json`:
فید همین‌الان، کشف، جزئیات خصوصی، ساخت، بازار، گروه، پیشنهادگر، خاطرات گروه، محتوای آموزشی.

## Avatar — ۱۲ چهره‌ی متنوع

داخل پروژه: `public/brand/avatars/*.webp` (512×512، شفاف خارج دایره).
کاربرد: پروفایل، اعضا، دعوت‌نامه — با `object-fit: cover` داخل قاب دایره.

## Logo

داخل پروژه: `public/brand/logo-*.svg` + `public/icons/*` + `public/favicon.ico`.
SVGهای wordmark متن زنده دارند (Bonyan لازم دارند)؛ PNGها خودکفا و شفاف‌اند.

## قواعد بارگذاری

- Hero اصلی صفحه: `priority` + `fetchPriority=high`
- بقیه: lazy (پیش‌فرض next/image)
- تصویر تزئینی: `alt=""` · تصویر محتوایی: متن جایگزین معنادار فارسی
- موبایل: تصویر نباید اسکرول غیرضروری بسازد؛ حداکثر ~۵۰svh برای هرو اپ
