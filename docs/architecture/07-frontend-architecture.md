# ۰۷ — معماری فرانت‌اند و PWA

> **PlanChie? · نسخه ۱.۰ · ۲۰۲۶-۱۱-۲۹** · Accepted
> ADR: 0008 · `PROJECT_KNOWLEDGE.md` §19

---

## ۱. ساختار

```
apps/web/
├── app/
│   ├── (public)/               # guest-accessible
│   │   ├── page.tsx            # home
│   │   ├── discover/
│   │   ├── mag/
│   │   ├── world/[slug]/
│   │   ├── place/[slug]/
│   │   ├── plan/[id]/
│   │   └── join/[token]/
│   ├── (auth)/
│   │   ├── login/
│   │   └── profile/
│   ├── (app)/
│   │   ├── plan/new/
│   │   ├── plan/[id]/manage/
│   │   ├── plans/
│   │   ├── checkout/[orderId]/
│   │   ├── ticket/[id]/
│   │   └── scan/
│   ├── (admin)/
│   │   └── admin/
│   ├── offline/
│   ├── layout.tsx              # dir="rtl", fonts, providers
│   └── manifest.ts
├── components/
│   ├── ui/                     # primitives (button, input, card)
│   ├── plan/                   # plan card, detail blocks
│   ├── discover/               # filters, map
│   └── layout/                 # nav, footer
├── lib/
│   ├── api/                    # fetch wrappers
│   ├── hooks/
│   └── utils/
└── public/
    ├── icons/
    └── sw.js
```

---

## ۲. RSC vs Client

| نوع | استفاده |
|---|---|
| **Server Component** (پیش‌فرض) | داده‌محور: Plan detail، Discover، Magazine |
| **Client Component** | تعامل: mood picker، filters، wizard، scanner، QR |

**قاعده:** `"use client"` فقط وقتی لازم است. هر client component یک دلیل دارد.

---

## ۳. Design Tokens

```css
:root {
  /* Day */
  --cream-50: #F6F0E6;
  --cream-100: #F6F2E9;
  --sand-200: #E8DCC0;
  --sand-300: #E7D8B5;
  --gold-500: #C6A154;
  --gold-600: #CBB183;
  --earth-700: #6B5F4E;
  --earth-800: #6B4F2E;
  --ink-950: #1A1A1A;
  --ink-900: #2E2A25;
  /* Night */
  --night-950: #121212;
  --night-900: #1E1E1E;
  --night-800: #2E2A25;
  --gold-400: #EAD8A6;
  /* semantic */
  --color-bg: var(--cream-50);
  --color-text: var(--ink-950);
  --color-action: var(--gold-500);
  --color-path: var(--gold-500);
}
```

- **بدون raw HEX در component.**
- dark mode با `[data-theme="night"]`.

---

## ۴. RTL

- `<html dir="rtl" lang="fa">`
- logical properties: `margin-inline-start`, `padding-inline-end`, `inset-inline`.
- آیکون‌های جهت‌دار mirror می‌شوند.
- اعداد فارسی در UI (با `Intl.NumberFormat('fa-IR')`).

---

## ۵. PWA

```ts
// manifest.ts
export default {
  name: 'پلن چیه؟',
  short_name: 'پلن چیه',
  dir: 'rtl',
  lang: 'fa-IR',
  display: 'standalone',
  theme_color: '#C6A154',
  background_color: '#F6F0E6',
  icons: [...],
};
```

### Service Worker (Workbox)

| route | strategy |
|---|---|
| app shell | precache |
| static assets | cache-first |
| Home/Discover | network-first (fallback cache) |
| Plan detail | network-first |
| **Ticket/QR** | **stale-while-revalidate** + برچسب `checked_at` |
| Scanner snapshot | prefetch |
| offline | precache |

> **چرا نه cache-first خالص؟** بلیت دادهٔ حساس به زمان است (لغو/ریفاند). QR باید آفلاین قابل نمایش باشد، اما صفحه باید «آخرین تأیید» را نشان دهد و در پس‌زمینه revalidate کند. اعتبار واقعی QR با **credential امضاشده و expiry** در اسکنر تأیید می‌شود، نه با کش.

---

## ۶. Performance Budget

| متریک | هدف |
|---|---|
| LCP | < 2.5s |
| CLS | < 0.1 |
| INP | < 200ms |
| Home JS | < 150KB gzip |
| font | self-host، swap، subset فارسی |

---

## ۷. Accessibility (WCAG 2.2 AA)

- focus visible
- target size ≥ 24px
- contrast ≥ 4.5:1
- `prefers-reduced-motion`
- semantic HTML + ARIA
- keyboard nav کامل

---

## ۸. معیار موفقیت

- [ ] بدون raw HEX.
- [ ] RTL درست.
- [ ] installable + offline.
- [ ] بودجهٔ performance.
- [ ] a11y AA.
- [ ] QR استاتیک.
