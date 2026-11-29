# ADR-0008 — معماری فرانت‌اند و PWA

- **وضعیت:** Accepted (۲۰۲۶-۱۱-۲۹)
- **مرتبط:** `docs/architecture/07-frontend-architecture.md`

---

## تصمیم

| مورد | انتخاب |
|---|---|
| رندر | RSC پیش‌فرض؛ client island فقط برای تعامل |
| استایل | CSS Modules + design tokens (CSS variables)؛ بدون runtime CSS-in-JS |
| RTL | logical properties (`margin-inline`, `padding-inline`)؛ `dir="rtl"` |
| فونت | Dana (تیتر) + Vazirmatn (متن)، self-host، `font-display: swap` |
| State | server state از RSC؛ client state حداقلی (Zustand فقط اگر لازم) |
| PWA | manifest + service worker (Workbox) + offline page |
| Cache | app shell precache؛ ticket/QR stale-while-revalidate + `checked_at`؛ دادهٔ تازه network-first |

## قواعد سخت

- **بدون raw HEX در component** — فقط token.
- **`prefers-reduced-motion`** برای همهٔ انیمیشن‌ها.
- **بودجهٔ JS:** Home < 150KB gzip؛ هر صفحه اندازه‌گیری می‌شود.
- **a11y:** WCAG 2.2 AA؛ focus visible؛ target size ≥ 24px.
- **QR استاتیک** — بدون انیمیشن.
- **دادهٔ حساس به زمان** هرگز از کش به‌عنوان «تازه» نمایش داده نمی‌شود؛ برچسب زمان کش.

## PWA cache layers

| سطح | استراتژی |
|---|---|
| App shell | precache |
| Home/Discover | network-first + fallback |
| Plan detail | network-first |
| Ticket/QR | **stale-while-revalidate** + برچسب `checked_at` (اعتبار QR با credential امضاشده تأیید می‌شود) |
| Scanner snapshot | prefetch قبل رویداد |
| Offline page | precache |

## پیامدها

- `planchie-frontend-engineer` مسئول.
- Lighthouse CI در pipeline.
