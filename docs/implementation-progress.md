# وضعیت پیاده‌سازی پلن‌چیه؟

> به‌روزرسانی: ۲۰۲۶-۱۲-۰۵ · وضعیت‌ها: Not Started / In Progress / Implemented / Verified / Blocked / Requires External Integration
> هر بار context محدود شد، وضعیت را از این فایل و Git بازیابی کن

## فازها

| فاز | نام | وضعیت | یادداشت |
|---|---|---|---|
| 0 | Repository Audit + Asset Analysis | ✅ Verified | دارایی‌های No 3 + Logo + Avatar کپی شد؛ Glisse v1.0.2 نصب و مستنداتش خوانده شد |
| 1 | Product + Information Architecture | ✅ Implemented | docs/product/*, docs/backend/domain-model.md, docs/frontend/design-system.md |
| 2 | Database + Domain + API | 🔶 In Progress | timing/scope در migration 0004؛ Place؛ بقیه موجود از R2 |
| 3 | Design System + Liquid Glass | 🔶 In Progress | نقشه‌ی سه‌سطحی + اتصال --lg-* نوشته شد؛ اعمال در صفحات |
| 4 | Auth + Onboarding | 🔶 In Progress | چک‌باکس قوانین + ردیف فشرده سرویس‌دهنده‌ها |
| 5 | Navigation + App Shell | 🔶 In Progress | TabBar شیشه‌ای موبایل + Toolbar دسکتاپ |
| 6 | Home + Feed + Discovery | 🔶 In Progress | ۱۰ بخش خانه با داده‌ی واقعی/برچسب‌دار |
| 7 | Map + Calendar + Time | ⬜ Not Started | قرارداد Adapter؛ تقویم شمسی اختصاصی |
| 8 | Plan Creation + Participation + Invitations | 🔶 Partial | ویزارد ۵ مرحله‌ای موجود (R2)؛ پیوستن/دعوت = R4 |
| 9 | Profile + Avatars + Life Passport | 🔶 Partial | آواتارهای رسمی کپی شد؛ گذرنامه = طرح |
| 10 | Memories + Friends + Groups | ⬜ Not Started | آرشیو گروه در معماری مستند شد |
| 11 | Budget + Expenses + Settlements | ⬜ Not Started | R8+؛ بدون floating point |
| 12 | Marketplace + Recommender | ⬜ Not Started | قرارداد MVP قانون‌محور مستند شد |
| 13 | Magazine + CMS | ⬜ Not Started | — |
| 14 | Demo Data (1000 plans) | ⬜ Not Started | Seed Generator با Flag مشخص |
| 15 | PWA + Performance | 🔶 Existing | manifest + offline موجود؛ بهینه‌سازی باقی است |
| 16 | Visual QA + Security + Integration | 🔶 Ongoing | lint/typecheck/test/build سبز (R2) |

## قابلیت‌ها (جزئیات)

| قابلیت | وضعیت | فایل/مدرک |
|---|---|---|
| ورود OTP شماره‌محور | ✅ Verified | `(auth)/auth/login-form.tsx` + تست‌های R1 |
| ساخت پلن (ویزارد ۵ مرحله) | ✅ Verified | R2-ACCEPTANCE.md |
| انتشار RC9-safe | ✅ Verified | publish-plan.usecase.ts |
| داشبورد میزبانی | ✅ Verified | `/plans/manage` |
| گزارش تخلف | ✅ Verified | `/api/reports` |
| نام برند مرکزی | ✅ Implemented | `lib/brand.ts` + جاروب پلن چیه→پلن‌چیه |
| لوگوی رسمی SVG/PNG | ✅ Implemented | `public/brand/logo-*.svg`, `public/icons/*` |
| آواتارهای رسمی (۱۲) | ✅ Implemented (دارایی) | `public/brand/avatars/` |
| تصویرسازی‌های No 3 (۱۶) | ✅ Implemented (دارایی) | `public/brand/no3/` |
| Glisse | ✅ Installed | `apps/web/package.json` — v1.0.2 |
| چک‌باکس پذیرش قوانین | 🔶 In Progress | این فاز |
| ناوبری شیشه‌ای ۵ مقصدی | 🔶 In Progress | این فاز |
| خانه ۱۰ بخشی | 🔶 In Progress | این فاز |
| تقسیم دنگ | ⬜ Not Started | R8+ |
| پرداخت | ⬜ Requires External Integration | R5 |
| نقشه | ⬜ Requires External Integration | Provider Adapter |
| SMS واقعی | ✅ Verified (adapter) | prod-guard دارد |

## قواعد همیشگی

- هیچ قابلیت نمایشی را کامل جا نزن
- تغییرات کاربر را بازنویسی نکن
- commit/push فقط با درخواست صریح (این فاز: بدون commit)
