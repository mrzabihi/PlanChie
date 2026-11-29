# ۰۵ — مقیاس‌پذیری و ظرفیت (Scalability & Capacity)

> **PlanChie? · نسخه ۱.۰ · ۲۰۲۶-۱۱-۲۹** · Accepted
> ADR: 0001، 0002، 0006

---

## ۱. اصول مقیاس

1. **Scale up قبل از scale out** — یک Postgres قوی + app replica کافی است تا مقیاس متوسط.
2. **Read replica** برای Discover/ANN قبل از sharding.
3. **Cache** برای Home/Discover/recommendation.
4. **Async** برای هر چیز سنگین (embedding، notification، analytics).
5. **منبع حقیقت یکی** — Postgres.

---

## ۲. مراحل مقیاس (Stages)

| مرحله | کاربر فعال | معماری |
|---|---|---|
| **S0 pilot** | < 10k | 1 app + 1 Postgres + Redis + worker |
| **S1** | 10k–100k | 2–3 app replica + read replica + CDN |
| **S2** | 100k–500k | read replica برای ANN + cache layer + worker pool |
| **S3** | 1M–5M | Qdrant read-model + partition + queue scale |
| **S4** | > 5M | sharding (geo/world) + سرویس‌های مستقل |

> آستانه‌ها با سند ۰۳ (§۵) هم‌تراز است: v1 <100k، v2 100k–1M، v3 1M–5M، v4 >5M.

---

## ۳. گلوگاه‌ها و راهکار

| گلوگاه | علامت | راهکار |
|---|---|---|
| ANN query | p95 بالا | ایندکس HNSW، read replica، precompute |
| Discover query | کندی فیلتر | ایندکس partial، cache، materialized view |
| Payment webhook | صف | idempotency + queue + retry |
| Embedding backlog | تأخیر | worker pool، batch، incremental |
| DB write | lock | partition، connection pool، batching |
| Media | پهنای باند | CDN + S3 |

---

## ۴. ظرفیت تخمینی (پایلوت)

| منبع | تخمین |
|---|---|
| Plan | ~1k–10k در سال اول |
| User | ~10k–50k |
| بردار Plan | 1 per plan |
| بردار User | 1 per user (با consent) |
| Impression | ~100k–1M/ماه |
| Check-in | ~10k/ماه |

> در این مقیاس، pgvector + یک Postgres کافی است. Qdrant لازم نیست.

---

## ۵. Connection Pooling

- PgBouncer (transaction mode) بین app و Postgres.
- pool size per replica محدود.
- worker از pool جدا.

---

## ۶. Cache Strategy

| داده | TTL | invalidation |
|---|---|---|
| Home recommendation | 5–15 min | on publish/feedback/**capacity-full**/cancel |
| Discover results | 1–5 min | on publish/**capacity-full**/cancel |
| Plan detail | 1 min | on edit |
| Catalog item | 1 hour | on recheck |
| User embedding | تا تغییر | on profile/feedback |

> **قاعدهٔ سخت:** cache هرگز نباید Plan پر/لغوشده را به‌عنوان قابل‌join نشان دهد. علاوه بر invalidation، **در لحظهٔ serve یک re-validate ارزان** روی `status`/`seats_taken` انجام می‌شود (lookup تک‌ردیفی). این جلوی hard-constraint violation از cache کهنه را می‌گیرد.

---

## ۷. Load & Stress Test

- k6 یا autocannon در staging.
- سناریو: Discover + recommendation + join race.
- هدف: p95 در بودجه تا ۱۰× بار پایلوت.

---

## ۸. معیار موفقیت

- [ ] مسیر S0→S4 مشخص است.
- [ ] هر گلوگاه راهکار دارد.
- [ ] cache invalidation درست است.
- [ ] load test در staging اجرا می‌شود.
