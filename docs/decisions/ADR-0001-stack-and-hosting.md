# ADR-0001 — Stack، Hosting و محیط‌ها

- **وضعیت:** **Accepted** (تأیید مالک — ۲۰۲۶-۱۱-۲۹)
- **تصمیم‌گیرنده:** مالک محصول + `planchie-cto`
- **مرتبط:** `PROJECT_KNOWLEDGE.md` §21، §27؛ `docs/architecture/01-system-architecture.md`

---

## تصمیم

| لایه | انتخاب | نسخه |
|---|---|---|
| زبان | **TypeScript** (strict) | 5.x |
| فریم‌ورک وب | **Next.js App Router** | 15.x |
| UI | **React** | 19.x |
| Runtime | **Node.js LTS** | 22.x |
| بسته‌بندی | **pnpm** workspace (monorepo سبک) | latest |
| دیتابیس | **PostgreSQL** | 16.x |
| Vector | **pgvector** (HNSW) | 0.7+ |
| Cache/Queue | **Redis** (cache) + **pg-boss** (job queue روی Postgres) | — |
| Object storage | **S3-compatible** (Arvan S3 / MinIO) | — |
| Container | **Docker** + docker-compose (dev) | — |
| Reverse proxy | **Caddy** یا Nginx | — |

## چرا Next.js (و نه Remix/SvelteKit)

1. **SEO اجباری:** مجله، Discover، Worlds، Place/Experience/Route باید indexable باشند. RSC + SSR این را بومی می‌دهد.
2. **PWA + App Router:** manifest، service worker، route handlers در یک جا.
3. **RSC = JS کمتر:** بخش‌های تعاملی به‌صورت جزیره‌های client-only؛ بودجهٔ Home JS ~150KB قابل دستیابی است.
4. **استخدام:** بزرگ‌ترین استخر نیروی TS/React در بازار.
5. **ریسک پذیرفته‌شده:** bundle creep. کنترل: بودجهٔ اندازه در CI + قاعدهٔ «client component فقط وقتی لازم است».

**گزینه‌های رد‌شده:** Remix (اکوسیستم کوچک‌تر برای PWA/RSC)، SvelteKit (نیروی کار کمتر)، Laravel/Django (RTL/PWA مدرن نیاز به کار بیشتر).

## چرا modular monolith (نه microservices)

- v1 یک تیم کوچک است؛ microservices = هزینهٔ ops بدون سود.
- مرزهای ماژولار از روز اول (ADR-0005) تا استخراج آیندهٔ سرویس‌ها بدون بازنویسی ممکن باشد.
- **استثنا:** pipeline ریکامندر/وکتور یک **worker process جدا** است (Python) که فقط به Postgres می‌نویسد — نه یک microservice با API مستقل (ADR-0006).

## Hosting

| محیط | پیکربندی |
|---|---|
| **dev** | docker-compose: app + postgres + redis + minio |
| **staging** | همان تصاویر، دادهٔ مصنوعی، دسترسی محدود |
| **production (pilot)** | ۱–۲ VPS یا ابر ایرانی (Arvan/Parspack) + Postgres managed + S3-compatible + CDN |

**قواعد:**
- **بدون lock-in:** همه‌چیز containerized؛ Postgres استاندارد؛ S3 API استاندارد.
- **Data residency:** دادهٔ کاربران ایرانی روی زیرساخت داخل ایران (تصمیم D8/L3).
- **Secrets:** فقط env/secret manager؛ هرگز در repo.
- **Deploy:** immutable image + migration جداگانه + health check + rollback.

## پیامدها

- `planchie-frontend-engineer` و `planchie-backend-engineer` روی TS/Next کار می‌کنند.
- Python فقط در `workers/` برای embedding/recommendation.
- هر dependency جدید باید در PR توجیه شود.

## معیار بازبینی

اگر در R3 بودجهٔ performance نقض شد یا هزینهٔ hosting از سقف گذشت، این ADR بازبینی می‌شود.
