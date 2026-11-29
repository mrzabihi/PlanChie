# ADR-0006 — معماری ریکامندر و وکتور

- **وضعیت:** Accepted (۲۰۲۶-۱۱-۲۹)
- **مرتبط:** `docs/architecture/03-recommendation-vector-architecture.md`

---

## تصمیم

1. **سه‌لایهٔ اجباری:** Hard Constraint Filter (SQL) → Vector Ranking (pgvector) → Explanation.
2. **pgvector در Postgres** برای v1؛ بدون vector DB جدا.
3. **Python worker جدا** برای embedding و precompute — فقط به Postgres می‌نویسد، API مستقل ندارد.
4. **سه نوع embedding:** Plan، User (با consent)، Group.
5. **مدل:** multilingual-e5 / bge-m3، بُعد ۱۰۲۴، نسخه‌بندی‌شده.
6. **Fallback قطعی:** بدون worker، ranking rule-based کار می‌کند.
7. **مسیر مقیاس:** pgvector → HNSW پارتیشن‌شده → Qdrant read-model (v3) → sharding (v4).

## قواعد سخت

- ranking هرگز چیزی که hard filter حذف کرده برنمی‌گرداند.
- هر impression explanation دارد.
- user vector فقط با `consent = true`.
- منبع حقیقت همیشه Postgres؛ vector store فقط read-model.
- تغییر مدل = re-embed نسخه‌بندی‌شده، بدون downtime.

## چرا Python worker جدا

- اکوسیستم embedding/ML در Python بالغ‌تر است.
- CPU-bound batch job نباید event loop Next.js را اشغال کند.
- مقیاس مستقل (worker می‌تواند چند replica داشته باشد).

## پیامدها

- `workers/` یک پروژهٔ Python جدا با دسترسی read/write به Postgres.
- pg-boss job برای هر embedding/recompute.
- تست: hard-constraint violation = 0 در هر release.
