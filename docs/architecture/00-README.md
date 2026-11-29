# معماری فنی PlanChie — فهرست

> **نسخه ۱.۰ · ۲۰۲۶-۱۱-۲۹ · Accepted**
> این پوشه معماری فنی کامل قبل از توسعه است. مبنای R1.

---

## اسناد معماری

| # | سند | محتوا |
|---|---|---|
| ۰۱ | [معماری سیستم](01-system-architecture.md) | نمای کلی، لایه‌ها، ماژول‌ها، جریان‌ها |
| ۰۲ | [طراحی فیزیکی دیتابیس](02-database-physical-design.md) | DDL، ایندکس، پارتیشن، vector |
| ۰۳ | [ریکامندر و وکتور](03-recommendation-vector-architecture.md) | pipeline، embedding، مقیاس |
| ۰۴ | [معماری بک‌اند](04-backend-architecture.md) | ساختار، use-case، authz، job |
| ۰۵ | [مقیاس‌پذیری](05-scalability-capacity.md) | مراحل S0–S4، گلوگاه، cache |
| ۰۶ | [امنیت و حریم خصوصی](06-security-privacy-architecture.md) | تهدید، دفاع، checklist |
| ۰۷ | [فرانت‌اند و PWA](07-frontend-architecture.md) | RSC، tokens، RTL، PWA |
| ۰۸ | [Observability و Analytics](08-observability-analytics.md) | logs، metrics، SLO، taxonomy |

## ADRها

| ADR | موضوع | وضعیت |
|---|---|---|
| [0001](../decisions/ADR-0001-stack-and-hosting.md) | Stack و Hosting | Accepted |
| [0002](../decisions/ADR-0002-database.md) | PostgreSQL + pgvector | Accepted |
| [0003](../decisions/ADR-0003-authentication.md) | OTP + session | Accepted |
| [0004](../decisions/ADR-0004-brandbook-authority.md) | مرجعیت برندبوک | Accepted |
| [0005](../decisions/ADR-0005-module-boundaries.md) | مرزهای ماژول | Accepted |
| [0006](../decisions/ADR-0006-recommendation-vector.md) | ریکامندر و وکتور | Accepted |
| [0007](../decisions/ADR-0007-infrastructure-baseline.md) | CI/CD، backup | Accepted |
| [0008](../decisions/ADR-0008-frontend-pwa.md) | فرانت‌اند و PWA | Accepted |
| [0009](../decisions/ADR-0009-ai-layer.md) | لایهٔ AI | Accepted |
| [0010](../decisions/ADR-0010-security-privacy.md) | امنیت و حریم خصوصی | Accepted |
| [0011](../decisions/ADR-0011-observability.md) | Observability | Accepted |
| [0012](../decisions/ADR-0012-data-retention-deletion.md) | Retention و حذف | Accepted |

## تصمیم‌ها

[Decision Log](../decisions/DECISION-LOG.md) — D1–D11.

---

## تصمیم‌های فنی که در R1 بسته می‌شوند (نه قبل از آن)

این‌ها انتخاب ابزارند، نه معماری. معماری قفل است؛ ابزار در R1 با یک ADR کوتاه نهایی می‌شود:

| مورد | گزینه‌ها | معیار |
|---|---|---|
| ORM / query builder | Drizzle / Kysely / Prisma | type-safety + SQL کنترل‌شده برای ANN |
| Migration tool | Drizzle-kit / node-pg-migrate | expand/contract |
| Validation | Zod | — |
| Test | Vitest + Playwright | — |
| Auth lib | custom (session در Postgres) | ADR-0003 |
| Payment provider | آداپتور؛ provider در R5 | interface ثابت |
| SMS provider | Kavenegar / Ghasedak | آداپتور |
| Map | Neshan / MapLibre | آداپتور |
| Media pipeline | sharp + S3 signed URL | — |
| i18n / تاریخ | next-intl + Jalali lib | — |
| Error tracking | Sentry (self-host یا hosted) | — |
| Embedding model نهایی | bge-m3 vs multilingual-e5 | benchmark فارسی در R3 |
| Feature flag | جدول DB ساده | — |

> **هیچ‌کدام معماری را تغییر نمی‌دهند** — همه پشت interface/آداپتور هستند. R1 با انتخاب پیش‌فرض شروع می‌شود و ADR کوتاه ثبت می‌کند.

## خلاصهٔ فنی در یک نگاه

- **Stack:** Next.js 15 + React 19 + TypeScript + Node 22 + PostgreSQL 16 + pgvector
- **معماری:** modular monolith، ۱۳ bounded context، domain-outside-UI
- **ریکامندر:** سه‌لایه (hard filter → vector → explanation)، Python worker، fallback قطعی
- **وکتور:** Plan + CatalogItem + User (consent) + Group، pgvector HNSW، مسیر مقیاس تا 5M
- **ظرفیت:** `plan.seats_taken` — holdها صندلی می‌گیرند (بدون overselling)
- **امنیت:** object-level authz مرکزی، token فقط hash، payment فقط server-side
- **PWA:** stale-while-revalidate برای ticket/QR، offline check-in با Ed25519
- **مقیاس:** S0 (pilot) → S4 (sharding)، منبع حقیقت همیشه Postgres
