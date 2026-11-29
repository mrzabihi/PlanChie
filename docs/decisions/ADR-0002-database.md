# ADR-0002 — دیتابیس: PostgreSQL 16 + pgvector

- **وضعیت:** **Accepted** (تأیید مالک — ۲۰۲۶-۱۱-۲۹)
- **مرتبط:** `docs/architecture/02-database-physical-design.md`، ADR-0006

---

## تصمیم

**PostgreSQL 16** به‌عنوان تنها store اصلی، با extensionهای:

| Extension | کاربرد |
|---|---|
| `pgvector` | embeddingها + ANN search (HNSW) |
| `pg_trgm` | جستجوی فازی فارسی (typo tolerance) |
| `unaccent` | نرمال‌سازی اعراب |
| `pgcrypto` | `gen_random_uuid()`، hash |
| `pg_cron` | jobهای زمان‌بندی‌شدهٔ سبک (recheck، cleanup) |

**بدون** دیتابیس دوم در v1. Redis فقط cache/rate-limit است، نه منبع حقیقت.

## چرا Postgres (و نه MySQL/SQLite/vector DB جدا)

1. **invariants در DB:** partial unique index (I2)، CHECK constraint (I1)، FK composite (I9) — MySQL partial index ندارد.
2. **transaction برای پرداخت/ظرفیت:** ACID کامل.
3. **pgvector کافی است:** تا ~۱۰۰k–۱M بردار، HNSW در Postgres سریع و ساده است. افزودن Qdrant/Milvus در v1 = پیچیدگی بی‌توجیه.
4. **JSONB:** attributes انعطاف‌پذیر CatalogItem/AIOutputAudit.
5. **FTS + pg_trgm:** جستجوی فارسی بدون Elasticsearch.

**مسیر مهاجرت آینده:** اگر بردارها از ~۵M گذشت یا QPS ANN بالا رفت → Qdrant به‌عنوان read-model جداگانه، بدون تغییر منبع حقیقت (ADR-0006 §7).

## پیامدها

- `planchie-database-architect` مسئول schema/migration.
- backup روزانه + WAL archiving + restore drill در R1.
- migration با expand/contract؛ هرگز DROP در همان release که code حذف می‌شود.
- `lock_timeout` + `statement_timeout` روی migrationها.

## معیار بازبینی

اگر p95 جستجوی برداری > ۱۰۰ms در مقیاس پایلوت شد، ایندکس/پارامتر HNSW بازبینی می‌شود.
