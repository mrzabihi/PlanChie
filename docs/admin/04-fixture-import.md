# ۰۴ — خط لولهٔ ورود fixture (دستور §۴)

این سند نیمهٔ «بعد» نقشهٔ منشأ داده است. نیمهٔ «قبل» در
[`03-data-source-audit.md`](./03-data-source-audit.md) ثبت شده است.

## ۱. مسئله‌ای که حل شد

پیش از این تغییر، محتوای نمونه در دو آرایهٔ hardcoded زندگی می‌کرد:

| منبع | تعداد | شناسه‌ها | دیده‌شدن در پنل |
|---|---|---|---|
| `packages/core/src/discovery/demo-week.ts` | ۱۲ پلن | `demo-<i>-<world>` | هرگز |
| `SAMPLE_GROUPS` در `/groups` | ۶ گروه | `g1` … `g6` | هرگز |
| `plan/dev-store` (واقعی) | ۳ پلن | `devplan_…` | بله |

نتیجه: `/discover` دوازده پلن نشان می‌داد و پنل سه پلن. هیچ‌کدام از آن دوازده
رکورد قابل ویرایش، حذف یا بازیابی نبودند و هیچ‌کدام شناسهٔ پایدار نداشتند.

## ۲. مدل دامنه

`packages/core/src/admin/fixture-import.ts` تنها نقطهٔ ورود این خط لوله است.

### کلید پایدار

```ts
export const FIXTURE_SOURCE = "planchie-demo";

export function fixtureKey(env: string, source: string, externalId: string): string {
  return `${env}:${source}:${externalId}`;
}
```

کلید هرگز از عنوان ساخته نمی‌شود. دو منبع با عنوان یکسان دو کلید متفاوت
دارند و یک منبع با عنوان تغییرکرده همان کلید قبلی را نگه می‌دارد. این همان
قاعدهٔ «اختلاف بر اساس شناسه، نه صرفاً عنوان» در T01 است.

### نتیجهٔ هر ردیف

| outcome | معنی | دلیل فارسی (`reason_fa`) |
|---|---|---|
| `new` | رکوردی با این کلید در انبار نیست | «رکورد تازه» |
| `matched` | از قبل وارد شده و دست‌نخورده است | «از قبل وارد شده» |
| `conflict` | مدیر آن را ویرایش کرده است | «مدیر ویرایش کرده؛ بازنویسی نمی‌شود» |
| `skipped` | مدیر آن را حذف کرده است (tombstone) | «حذف‌شده توسط مدیر؛ بازتولید نمی‌شود» |
| `invalid` | زمان قابل تعیین نیست | «زمان قابل تعیین نیست؛ امروز جای خالی نمانده» |

### سطح API

```ts
previewFixtureImport(now: number): FixtureImportReport   // dry-run، هیچ نوشتنی ندارد
applyFixtureImport(now: number, options?: { includeGroups?: boolean }): FixtureImportReport
hasImportedFixtures(): boolean
listImportedFixturePlans(): DevPlan[]
devResetFixtureImport(): void
```

`FixtureImportReport` شامل `asOf`، `env`، `source`، `dryRun`، `counts` و
`rows` است. هر ردیف `kind` (`plan` | `group`)، `externalId`، `key`، `title`،
`outcome`، `reason_fa` و در صورت وجود `existingId` دارد.

## ۳. گزارش dry-run (اجرای واقعی روی :۳۰۰۰)

از مسیر سرویس‌توکن `POST /api/internal/admin/fixtures` با `dryRun: true`
گرفته شد و در `docs/admin/dryrun-live.json` ذخیره شده است:

```json
{
  "env": "dev",
  "source": "planchie-demo",
  "asOf": "2026-12-31T03:31:36.093Z",
  "dryRun": true,
  "counts": { "new": 0, "matched": 18, "conflict": 0, "skipped": 0, "invalid": 0 },
  "total": 18,
  "byKind": { "plan": 12, "group": 6 }
}
```

نمونهٔ کلیدها: `dev:planchie-demo:demo-0-فرهنگ` → `existingId: "devplan_dv73b8cswcvmy8weois"`.

یعنی در این لحظه هر ۱۸ fixture قبلاً وارد شده‌اند و هیچ رکورد تازه‌ای باقی
نمانده است.

## ۴. اثبات idempotency (اجرای دوباره)

`docs/admin/dryrun-apply.json` نتیجهٔ `apply` و سپس dry-run دوباره را ثبت
می‌کند:

```json
{
  "apply": { "new": 0, "matched": 18, "conflict": 0, "skipped": 0, "invalid": 0 },
  "after": { "new": 0, "matched": 18, "conflict": 0, "skipped": 0, "invalid": 0 },
  "applyRows": 18,
  "afterRows": 18
}
```

اجرای دوباره صفر رکورد تازه ساخت و تعداد ردیف‌ها ثابت ماند. این همان
الزام T01 است.

## ۵. محافظت از کار مدیر

- **ویرایش‌شده** (`adminEditedAt !== null`) → `conflict`؛ `apply` هرگز
  بازنویسی نمی‌کند.
- **حذف‌شده** (`deletedAt !== null`) → `skipped`؛ tombstone پس از seed دوباره
  هم باقی می‌ماند و رکورد برنمی‌گردد.
- **بازیابی** فقط از سطل زباله و پس از شرایط انتشار دوباره رکورد را ظاهر
  می‌کند.

## ۶. دروازهٔ production

`applyFixtureImport` وقتی `isDevNoDbMode()` برقرار نباشد گزارش خالی برمی‌گرداند
(«هرگز دادهٔ نمونه را وارد دیتابیس production نکن»). این دروازه در تست
`never imports into a production database` پوشش داده شده است.

## ۷. تست‌ها

`packages/core/src/admin/fixture-import.test.ts` — ۱۲ تست در ۴ بلوک:

- **dry run** — همه `new` و بدون نوشتن؛ کلید پایدار `env:source:externalId` و
  هرگز عنوان.
- **apply** — ساخت پلن و گروه و idempotent بودن در اجرای دوباره؛
  `includeGroups: false` فقط پلن؛ هرگز در production؛ علامت `demo` با کلید
  پایدار.
- **admin protection** — ویرایش‌شده → `conflict` و بازنویسی نمی‌شود؛
  حذف‌شده → `skipped` برای همیشه.
- **single source of truth** — کشف از ردیف‌های واردشده می‌خواند نه آرایهٔ
  hardcoded؛ tombstone فوراً پلن را از کشف حذف می‌کند؛ `devResetFixtureImport`
  همهٔ ردیف‌ها را پاک می‌کند.

اجرا: `npx vitest run packages/core/src/admin/fixture-import.test.ts`

## ۸. شکاف‌های صادقانه

### ۸.۱ migration دیتابیس وجود ندارد

ستون‌های `source_key`، `demo` و `admin_edited_at` فقط در انبار dev
(`packages/core/src/plan/dev-store.ts`) هستند. در `packages/db/src/schema/plan.ts`
و در `packages/db/migrations/*.sql` هیچ ستون یا migration متناظری وجود ندارد
(آخرین migrationها `0053_surprise_wheel.sql` و `0054_surprise_wheel_policy_v2.sql`
هستند). بنابراین «دستور migration و rollback» برای این خط لوله هنوز نوشته
نشده است.

DDL پیشنهادی برای migration بعدی (اجرا نشده، فقط پیشنهاد):

```sql
ALTER TABLE plan
  ADD COLUMN source_key text,
  ADD COLUMN demo boolean NOT NULL DEFAULT false,
  ADD COLUMN admin_edited_at timestamptz;

CREATE UNIQUE INDEX plan_source_key_uidx
  ON plan (source_key)
  WHERE source_key IS NOT NULL;
```

rollback:

```sql
DROP INDEX IF EXISTS plan_source_key_uidx;
ALTER TABLE plan
  DROP COLUMN IF EXISTS admin_edited_at,
  DROP COLUMN IF EXISTS demo,
  DROP COLUMN IF EXISTS source_key;
```

### ۸.۲ تست اختصاصی T01 برای «دو منبع مشترک» وجود ندارد

تست‌های موجود idempotency و کلید پایدار را پوشش می‌دهند، اما سناریوی دقیق
T01 («سه fixture قدیمی + دو پلن واقعی جدا + یک مورد مشترک میان دو منبع →
پنج شناسهٔ یکتا») به‌صورت یک تست جداگانه نوشته نشده است. کار باقی‌مانده:
افزودن یک تست در `fixture-import.test.ts` که دو منبع با یک `externalId`
مشترک را وارد کند و بررسی کند که تعداد شناسه‌های یکتا پنج است.

### ۸.۳ انبار dev در حافظه است

`plan/dev-store` روی `globalThis` است؛ restart سرور :۳۰۰۰ آن را پاک می‌کند.
این علت اثبات‌شدهٔ اختلاف «پنل صفر پلن نشان می‌دهد» بود.
