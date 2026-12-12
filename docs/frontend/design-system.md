# دیزاین سیستم پلن‌چیه؟ — Liquid Glass با Glisse

> تاریخ: ۲۰۲۶-۱۲-۰۵ · مکمل: `DESIGN.md` (قواعد ماندگار) و `docs/frontend/motion-system.md`

## معماری

دو لایه:
1. **Glisse v1.0.2** (نصب‌شده) — کامپوننت‌های Liquid Glass برای کنترل‌ها و ناوبری
2. **CSS سفارشی برند** — توکن‌های رنگ/تایپ/فاصله‌ی موجود (Cream/Gold/Earth/Ink + Night)

قاعده: کنترل‌های Glisse داخل Glass تکراری قرار نمی‌گیرند. شیشه فقط جایی که
پشتش محتوای قابل‌دیدن (تصویر، بافت، رنگ) وجود دارد.

## سه سطح شیشه

| سطح | کاربرد | توکن |
|---|---|---|
| Glass 1 — ظریف | کنترل‌های کوچک، نوار ابزار | `--glass-1-*` / `--lg-glass: 0.35` |
| Glass 2 — استاندارد | ناوبری، فیلترها، پنل‌ها | `--glass-2-*` / `--lg-glass: 0.5` |
| Glass 3 — شاخص | کارت ورود، دعوت‌نامه، عناصر روی تصویر | `--glass-3-*` / `--lg-glass: 0.65` |

## نقشه‌ی اتصال Glisse به تم برند

```css
:root {
  --lg-glass: 0.5;              /* شدت شیشه سطح ۲ */
  --lg-blur: 18px;
  --lg-foreground: var(--color-text);
  --lg-fill: color-mix(in srgb, var(--color-surface) 60%, transparent);
  --lg-rim-shine: 0.3;
}
[data-theme="night"] {
  --lg-glass: 0.55;
  --lg-fill: color-mix(in srgb, var(--ink-900) 55%, transparent);
  --lg-foreground: var(--color-text);
}
```

- تم Glisse با `data-theme` روی `<html>` هم‌گام می‌شود (همان اتریبیوت تم موجود)
- رنگ/شفافیت فقط از API تم رسمی (`--lg-*`)، نه بازنویسی CSS داخلی
- رویدادها: `onValueChange` (نه `onChange`) برای کنترل‌های مقداردار Glisse

## کاربرد اجزا

| کامپوننت Glisse | جای استفاده |
|---|---|
| `TabBar` | ناوبری پایین موبایل (۵ مقصد + دکمه مرکزی) |
| `Toolbar` | نوار بالای دسکتاپ |
| `Button` | دکمه‌های شیشه‌ای ثانویه |
| `SearchField` | جست‌وجوی کشف |
| `SegmentedControl` | تغییر نمای فید/نقشه/تقویم |
| `Switch` / `Checkbox` | تنظیمات، پذیرش قوانین |
| `Sheet` / `Modal` | «غافلگیرم کن»، فیلترهای پیشرفته |
| `Menu` | منوی آواتار |
| `Glass` (سطح خام) | کارت دعوت اسرارآمیز، پنل تقویم روی هرو |

کامپوننت‌های اختصاصی (Glisse ندارد): تقویم شمسی، آکاردئون FAQ، کارت پلن،
ردیف تحریریه‌ای، گذرنامه زندگی.

## حالت‌های پوشش‌داده‌شده

هر کنترل: Default / Hover / Pressed / Focus-visible / Selected / Disabled / Loading.
هر صفحه: Empty / Error / Success / Offline.
تنظیمات: `prefers-reduced-motion`، `prefers-reduced-transparency` (fallback خوانا)،
`prefers-contrast: more`.

## Fallback

- بدون `backdrop-filter`: پس‌زمینه‌ی solid `--color-surface` (قاعده‌ی موجود `@supports not`)
- دستگاه ضعیف: شکست نور سطوح غیرضروری در صفحات پرکارت غیرفعال
- صفحه‌ی کاملاً تخت: انتظار شکست نور واقعی ندار — شیشه را روی آن نگذار

## دارایی‌های تصویری (نقشه‌ی نهایی)

| مجموعه | مسیر | کاربرد |
|---|---|---|
| داستان لندینگ (۷) | `/brand/story/` | هرو + بیت‌های لندینگ |
| جهان‌ها (۷) | `/brand/worlds/` | ریل جهان‌ها |
| تجربه‌ها (۶) | `/brand/illustrations/` | نمونه‌های کشف |
| **No 3 — زمین و زمان (۵)** | `/brand/no3/earth-*.png` | **هرو خانه، بخش زمان، دعوت** |
| **No 3 — محصولی (۱۱)** | `/brand/no3/*.webp` | **فید همین‌الان، کشف، جزئیات خصوصی، ساخت، بازار، گروه، پیشنهادگر، خاطرات گروه، محتوای آموزشی** |
| **آواتارها (۱۲)** | `/brand/avatars/*.webp` | **پروفایل، اعضا، دعوت‌نامه — انتخاب پیش‌فرض** |
| لوگوی رسمی | `/brand/logo-header-fa.svg` و… | هدر، فوتر، favicon، PWA |

همه‌ی تصویرسازی‌ها شفاف‌اند: شناور با `drop-shadow`، هرگز `object-fit: cover` داخل کارت.
