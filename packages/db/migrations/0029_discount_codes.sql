-- 0029: Discount codes (owner directive 2026-12-13 — Event Creation & Experience Engine).
--
-- A discount code reduces an order's payable amount. It is plan-scoped,
-- case-insensitive (stored upper-cased), and validated server-side. A code never
-- reserves capacity and never issues a ticket on its own; payment stays R5-gated.
--
-- Concurrency: `discount_redemption` has a unique (code_id, order_id) index so a
-- single order can never redeem the same code twice, and `used_count` is
-- incremented inside the same transaction that inserts the redemption.
--
-- All statements are idempotent (IF NOT EXISTS) so the migration is safe to
-- re-run. No data is destroyed.

CREATE TABLE IF NOT EXISTS "discount_code" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "plan_id" uuid NOT NULL REFERENCES "plan"("id") ON DELETE CASCADE,
  "code" text NOT NULL,
  "kind" text NOT NULL,
  "value" integer NOT NULL,
  "max_discount" bigint,
  "min_order" bigint NOT NULL DEFAULT 0,
  "usage_limit" integer,
  "per_user_limit" integer,
  "used_count" integer NOT NULL DEFAULT 0,
  "status" text NOT NULL DEFAULT 'active',
  "starts_at" timestamptz,
  "expires_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT discount_kind_chk CHECK ("kind" IN ('percent', 'amount')),
  CONSTRAINT discount_status_chk CHECK ("status" IN ('active', 'disabled')),
  CONSTRAINT discount_code_format_chk CHECK ("code" ~ '^[A-Z0-9._]{1,6}$'),
  CONSTRAINT discount_value_chk CHECK ("value" > 0),
  CONSTRAINT discount_percent_range_chk
    CHECK ("kind" <> 'percent' OR ("value" >= 1 AND "value" <= 100)),
  CONSTRAINT discount_used_chk CHECK ("used_count" >= 0),
  CONSTRAINT discount_usage_limit_chk
    CHECK ("usage_limit" IS NULL OR "usage_limit" > 0),
  CONSTRAINT discount_per_user_limit_chk
    CHECK ("per_user_limit" IS NULL OR "per_user_limit" > 0),
  CONSTRAINT discount_window_chk
    CHECK ("starts_at" IS NULL OR "expires_at" IS NULL OR "starts_at" < "expires_at")
);

CREATE UNIQUE INDEX IF NOT EXISTS "discount_code_plan_code_uq"
  ON "discount_code" ("plan_id", "code");
CREATE INDEX IF NOT EXISTS "discount_code_plan_idx"
  ON "discount_code" ("plan_id");

CREATE TABLE IF NOT EXISTS "discount_redemption" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "code_id" uuid NOT NULL REFERENCES "discount_code"("id") ON DELETE CASCADE,
  "order_id" uuid NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "user"("id"),
  "amount" bigint NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT discount_redemption_amount_chk CHECK ("amount" >= 0)
);

-- The concurrency backstop: one redemption per (code, order).
CREATE UNIQUE INDEX IF NOT EXISTS "discount_redemption_code_order_uq"
  ON "discount_redemption" ("code_id", "order_id");
CREATE INDEX IF NOT EXISTS "discount_redemption_code_user_idx"
  ON "discount_redemption" ("code_id", "user_id");
