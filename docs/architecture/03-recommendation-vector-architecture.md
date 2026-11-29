# ۰۳ — معماری ریکامندر و وکتورسازی (Recommendation & Vector Architecture)

> **PlanChie? · نسخه ۱.۰ · ۲۰۲۶-۱۱-۲۹**
> وضعیت: **Accepted** — مبنای R3 و R7
> ADR: 0006 · مرجع: `PROJECT_KNOWLEDGE.md` §10، §11

---

## ۰. اصل حاکم

> **ریکامندر هرگز hard constraint را نقض نمی‌کند. هر پیشنهاد توضیح‌پذیر است. AI هرگز state را تغییر نمی‌دهد. بدون AI هم محصول کار می‌کند.**

معماری سه‌لایه است تا این اصول تضمین شوند:

```
┌──────────────────────────────────────────────────────────────┐
│  Layer 3: Explanation & Ranking (قابل توضیح، قابل بازبینی)     │
├──────────────────────────────────────────────────────────────┤
│  Layer 2: Soft Ranking (vector similarity + signals)          │
├──────────────────────────────────────────────────────────────┤
│  Layer 1: Hard Constraint Filter (SQL، قطعی، غیرقابل دور زدن) │
└──────────────────────────────────────────────────────────────┘
```

**ترتیب اجرا اجباری است:** اول فیلتر سخت (SQL)، بعد ranking نرم (vector)، بعد توضیح. ranking هرگز نمی‌تواند چیزی را که فیلتر سخت حذف کرده برگرداند.

---

## ۱. وکتورسازی — چه چیزی، چرا، چگونه

### ۱.۱ چهار نوع موجودیت وکتور می‌شوند

| موجودیت | چه چیزی embed می‌شود | چرا | به‌روزرسانی |
|---|---|---|---|
| **Plan** | عنوان + توضیح + World + tags + mode + price band + location band + PlanStopها | شباهت Planها | on publish/edit |
| **CatalogItem (تجربه/مکان/مسیر)** | عنوان + توضیح + type + attributes + location band | «هر رویداد» — Discover/Magazine معنایی | on publish/edit |
| **User** | علایق + Worlds + بودجه + محدوده + تاریخچهٔ join/feedback | شخصی‌سازی | on profile/taste/feedback (فقط با consent) |
| **Group** | ترکیب اعضای یک Plan (میانگین وزنی user vectors + context) | پیشنهاد گروهی (Plan Together) | on membership change |

> **چرا CatalogItem جدا از Plan؟** Plan یک «برنامهٔ مشخص با زمان/میزبان» است؛ CatalogItem یک «تجربه/مکان/مسیر» است که می‌تواند در چند Plan استفاده شود و در Discover/Magazine مستقل دیده می‌شود. هر دو وکتور جدا دارند تا جستجوی معنایی روی هر دو ممکن باشد.

> **چرا Group جدا؟** یک Plan گروهی باید هم به «سلیقهٔ جمعی» نزدیک باشد هم به «تک‌تک اعضا». Group vector = میانگین وزنی با وزن اعتماد.

### ۱.۲ مدل embedding

| مورد | انتخاب |
|---|---|
| مدل | **چندزبانه** (فارسی‌پسند): `multilingual-e5` یا `bge-m3` (self-host) |
| بُعد | ۱۰۲۴ (قابل کاهش به ۵۱۲ با matryoshka) |
| اجرا | Python worker، batch، CPU-first (GPU اختیاری) |
| ذخیره | `pgvector`، ستون `vector(1024)`، ایندکس HNSW |
| نسخه‌بندی | `embedding_model_version` روی هر رکورد |

**قاعدهٔ سخت:** تغییر مدل = re-embed کامل با نسخهٔ جدید، بدون downtime (dual-write + backfill + switch).

### ۱.۳ ساخت متن embedding (deterministic template)

```
Plan:        "{title} | {world} | {mode} | {price_band} | {location_band} | {tags} | {stops_summary}"
CatalogItem: "{type} | {title} | {description} | {attributes} | {location_band}"
User:        "{worlds} | {budget_band} | {distance_band} | {interests} | {recent_joins}"
Group:       weighted_mean(member_vectors) + "{plan_context}"
```

> **مهم:** متن embedding از فیلدهای ساختاریافته ساخته می‌شود، نه از HTML خام. این باعث می‌شود embedding پایدار و قابل بازتولید باشد.

---

## ۲. Pipeline ریکامندر (گام‌به‌گام)

```
┌─────────────────────────────────────────────────────────────────┐
│ 1. INPUT                                                        │
│    user_id / guest_context / group_id / surface (home/discover) │
└───────────────────────────┬─────────────────────────────────────┘
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│ 2. HARD CONSTRAINT FILTER  (روی read-model، قطعی)               │
│    منبع: recommendation_candidate (denormalized، یک ماژول)      │
│    - visibility = public AND status = published                 │
│    - seats_taken < capacity (یا capacity IS NULL)               │
│    - time ∉ user_unavailable                                    │
│    - budget ≤ user_budget                                       │
│    - distance ≤ user_radius                                     │
│    - age/accessibility compatible                               │
│    → candidate_set (SQL rows)                                   │
└───────────────────────────┬─────────────────────────────────────┘
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│ 3. VECTOR CANDIDATE RETRIEVAL  (pgvector HNSW)                  │
│    SELECT ... FROM recommendation_candidate                     │
│    WHERE <hard filter>                                          │
│    ORDER BY embedding <=> :user_vec LIMIT 200                   │
│    (hard filter + ANN در یک query روی read-model)               │
└───────────────────────────┬─────────────────────────────────────┘
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│ 4. SOFT RANKING  (score ترکیبی)                                 │
│    score = w1·cosine + w2·freshness + w3·quality + w4·social    │
│            + w5·price_fit + w6·novelty − w7·already_seen        │
│    (وزن‌ها قابل تنظیم، versioned)                                │
└───────────────────────────┬─────────────────────────────────────┘
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│ 5. DIVERSITY / DEDUP                                            │
│    - حداکثر N از یک World                                       │
│    - حذف Planهای تکراری/مشابه بیش از حد                          │
│    - تضمین حضور «رایگان و کم‌هزینه» (non-negotiable #2)          │
└───────────────────────────┬─────────────────────────────────────┘
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│ 6. EXPLANATION  (چرا این؟)                                      │
│    - کدام نیاز را برآورده کرد                                    │
│    - کدام hard constraint را چک کرد                              │
│    - deterministic template (بدون LLM اجباری)                    │
└───────────────────────────┬─────────────────────────────────────┘
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│ 7. OUTPUT + LOG                                                 │
│    RecommendationRequest + Impression[] + ranker_version        │
└─────────────────────────────────────────────────────────────────┘
```

### ۲.۰ read-model ریکامندر (چرا و چگونه)

**مشکل:** hard filter به دادهٔ Plan + Membership + UserPreference نیاز دارد، اما ADR-0005 JOIN بین ماژول‌ها را ممنوع می‌کند. همچنین `ORDER BY embedding <=> :v LIMIT 200` با `WHERE` انتخابی، recall را کم می‌کند (pgvector فیلتر را حین graph walk اعمال می‌کند و ممکن است <200 ردیف برگرداند).

**راه‌حل:** جدول `recommendation_candidate` (مالکیت: ماژول Recommendation) که با **domain events** به‌روز می‌شود:
- `PlanPublished` / `PlanUpdated` → upsert ردیف + embedding
- `MembershipConfirmed` / `OrderHeld` / `OrderExpired` → به‌روزرسانی `seats_taken`
- `PlanCancelled` / `PlanFull` → به‌روزرسانی `status`

**فیلتر سخت + ANN در یک query** روی این read-model اجرا می‌شود — بدون JOIN بین ماژول‌ها.

> **مالکیت embedding (مهم):** `recommendation_candidate.embedding` **منبع ranking** است. `plan_embedding` فقط برای جستجوی معنایی مستقیم (Discover/Magazine) استفاده می‌شود و recommender آن را نمی‌خواند. هر دو از **یک writer و یک `source_hash`** نوشته می‌شوند تا هرگز واگرا نشوند.

**recall:** اگر candidate set کوچک بود، `SET LOCAL hnsw.ef_search = 200` و در صورت نیاز `hnsw.iterative_scan = relaxed_order` (pgvector 0.8+) یا دو مرحله: filter → ID list → ANN روی IDها.

> **منبع حقیقت ظرفیت:** `plan.seats_taken` (نه شمارش membership). holdها هم صندلی می‌گیرند (ADR-0002 §6، اصلاح overselling).

### ۲.۱ فرمول soft score (قابل تنظیم)

```
score = 0.40·cosine_sim
      + 0.15·freshness          (تازگی Plan)
      + 0.15·quality            (QualityAssessment)
      + 0.10·social_proof       (join rate، نه هویت)
      + 0.10·price_fit          (نزدیکی به بودجه)
      + 0.10·novelty            (تجربهٔ جدید، نه تکراری)
      − 0.20·already_seen       (penalty)
```

> وزن‌ها در جدول `RankerConfig` (versioned) ذخیره می‌شوند تا A/B و rollback ممکن باشد.

### ۲.۲ حالت بدون AI (fallback قطعی)

اگر worker/embedding در دسترس نبود:
- ranking به **rule-based** برمی‌گردد: hard filter + freshness + quality + price_fit.
- explanation از template ثابت.
- **محصول کامل کار می‌کند** (non-negotiable #14).

---

## ۳. توضیح‌پذیری (Explainability)

هر پیشنهاد یک `explanation` ساختاریافته دارد:

```json
{
  "matched_needs": ["آرامش", "بودجهٔ کم"],
  "hard_constraints_checked": ["time", "budget", "distance", "capacity"],
  "signals": {"cosine": 0.82, "freshness": 0.9, "quality": 0.75},
  "reason_fa": "چون دنبال تجربهٔ آرام و کم‌هزینه بودی و این پلن نزدیک توست."
}
```

**قاعده:** `reason_fa` از template ساخته می‌شود، نه از LLM آزاد. LLM فقط می‌تواند بازنویسی زبانی کند (ADR-0009)، نه تغییر منطق.

---

## ۴. وکتور گروه (Plan Together)

```
group_vector = Σ (w_i · user_vector_i) / Σ w_i
  که w_i = trust_weight(user_i) × recency_weight(user_i)

final_score = α·cosine(plan, group_vector)
            + β·mean_i(cosine(plan, user_vector_i))
            + γ·min_i(cosine(plan, user_vector_i))   ← تضمین «هیچ‌کس ناراضی نباشد»
```

> جملهٔ `min_i` مهم است: Planی که برای یک عضو کاملاً نامناسب است، جریمه می‌شود — حتی اگر میانگین بالا باشد.

**محاسبهٔ min_i:** `group_embedding` فقط میانگین را ذخیره می‌کند؛ برای `min_i` باید بردار تک‌تک اعضا خوانده شود. دو راه:
- **راه A (پیش‌فرض v1):** برای Planهای گروهی کوچک (< 20 عضو)، بردار اعضا در query خوانده و `min_i` محاسبه می‌شود.
- **راه B (مقیاس):** `group_embedding` یک ستون `member_vectors_summary` (یا جدول `group_member_vector`) نگه می‌دارد تا `min_i` بدون خواندن همه محاسبه شود.

**consent در گروه:** عضوی که `consent=false` دارد، بردار ندارد. رفتار:
- در `mean` و `min` **حاضر نیست** (نه صفر، نه حذف کامل).
- اما hard constraintهای او (بودجه/زمان/فاصله) **همچنان اعمال می‌شوند** — چون این‌ها دادهٔ صریح‌اند، نه استنتاجی.
- اگر بیش از نیمی از اعضا consent نداشته باشند، `min_i` غیرقابل‌اعتماد است → به hard filter گروهی برمی‌گردیم (fallback).

---

## ۵. مقیاس‌پذیری (چگونه تا میلیون‌ها بردار رشد می‌کند)

| مرحله | مقیاس | راهکار |
|---|---|---|
| **v1 (pilot)** | < 100k بردار | pgvector HNSW در همان Postgres |
| **v2** | 100k–1M | ایندکس HNSW پارتیشن‌شده + read replica برای ANN |
| **v3** | 1M–5M | Qdrant به‌عنوان read-model جدا (dual-write از Postgres) |
| **v4** | > 5M | sharding بر اساس geography/world + ANN سرویس مستقل |

**قواعد مقیاس:**
- **منبع حقیقت همیشه Postgres است.** vector store فقط read-model است.
- embeddingها **incremental** به‌روز می‌شوند (فقط تغییر‌یافته‌ها).
- ANN query همیشه بعد از hard filter اجرا می‌شود (candidate set کوچک‌تر = سریع‌تر).
- precompute برای Home/Discover در cache؛ on-demand برای جستجوی خاص.

### ۵.۱ ظرفیت و بودجهٔ عملکرد

| متریک | هدف |
|---|---|
| p95 recommendation (cache hit) | < 50ms |
| p95 recommendation (cold) | < 300ms |
| p95 ANN query (100k) | < 30ms |
| embedding batch throughput | > 500/min (CPU) |
| re-embed کامل (100k) | < 4 ساعت |

---

## ۶. جدول‌های وکتور (خلاصه — جزئیات در سند ۰۲)

```sql
-- Plan embedding
CREATE TABLE plan_embedding (
  plan_id uuid PRIMARY KEY REFERENCES plan(id),
  embedding vector(1024) NOT NULL,
  model_version text NOT NULL,
  source_hash text NOT NULL,        -- برای تشخیص تغییر
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON plan_embedding USING hnsw (embedding vector_cosine_ops);

-- User embedding — ردیف فقط وقتی وجود دارد که consent=true باشد (وجود ردیف = consent).
CREATE TABLE user_embedding (
  user_id uuid PRIMARY KEY REFERENCES "user"(id),
  embedding vector(1024) NOT NULL,
  model_version text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- با withdraw → DELETE + recompute group.

-- Group embedding (محاسبه‌شده، cache)
CREATE TABLE group_embedding (
  plan_id uuid PRIMARY KEY REFERENCES plan(id),
  embedding vector(1024) NOT NULL,
  member_count int NOT NULL,
  computed_at timestamptz NOT NULL DEFAULT now()
);
```

> **consent:** ردیف `user_embedding` فقط وقتی وجود دارد که کاربر consent داده باشد. نبود ردیف = بدون بردار = خارج از ranking (privacy by default).

---

## ۷. مسیر مهاجرت به vector DB جدا (v3)

```
1. Qdrant راه‌اندازی، dual-write از worker
2. backfill کامل از Postgres
3. shadow-read: مقایسهٔ نتایج Qdrant vs pgvector
4. switch read به Qdrant (feature flag)
5. pgvector به‌عنوان fallback نگه داشته می‌شود
6. rollback = خاموش کردن flag
```

**هیچ‌گاه** منبع حقیقت به Qdrant منتقل نمی‌شود؛ فقط read path.

### ۷.۱ قاعدهٔ حیاتی: re-filter در Postgres

Qdrant به‌صورت async dual-write می‌شود و ممکن است از Postgres عقب بماند. بنابراین:

```
1. Qdrant برمی‌گرداند K× candidates (مثلاً 500) با payload فیلتر
2. Postgres hard filter را دوباره اعمال می‌کند (روی recommendation_candidate)
3. فقط candidateهای معتبر rank می‌شوند
```

> **هرگز payload Qdrant را معتبر ندان.** Plan لغوشده در Postgres ممکن است هنوز در Qdrant باشد؛ re-filter جلوی hard-constraint violation را می‌گیرد.

---

## ۸. تست و کیفیت

| تست | هدف |
|---|---|
| hard-constraint violation = 0 | golden set، هر release |
| explanation present | هر impression |
| fallback بدون AI | خاموش کردن worker، محصول کار کند |
| determinism | همان input → همان output (با seed) |
| fairness | Plan رایگان در نتایج حضور دارد |
| privacy | user بدون consent در ranking نیست |
| latency | p95 در بودجه |

---

## ۹. معیار موفقیت این سند

- [ ] hard filter همیشه قبل از ranking اجرا می‌شود.
- [ ] هر پیشنهاد explanation دارد.
- [ ] بدون AI، محصول کار می‌کند.
- [ ] user vector فقط با consent.
- [ ] مسیر مقیاس تا ۵M بردار مشخص است.
- [ ] منبع حقیقت همیشه Postgres است.
