-- «غافلگیرم کن» — server-authoritative weighted-random wheel.
--
-- Additive + idempotent: safe to re-run. No existing table is altered and no
-- row is deleted. The wheel is feature-flagged (policy.enabled /
-- policy.emergency_stop); turning it off restores the previous discover path
-- without losing recorded gift allocations.
--
-- Revert (run in this order; recorded gifts are preserved by NOT dropping
-- surprise_gift_allocation unless the owner explicitly asks):
--   DROP TABLE IF EXISTS "surprise_wheel_audit";
--   DROP TABLE IF EXISTS "surprise_wheel_report_event";
--   DROP TABLE IF EXISTS "surprise_gift_allocation";
--   DROP TABLE IF EXISTS "surprise_gift_campaign";
--   DROP TABLE IF EXISTS "surprise_wheel_priority";
--   DROP TABLE IF EXISTS "surprise_wheel_spin";
--   DROP TABLE IF EXISTS "surprise_wheel_policy";
--
-- Conflict report (run BEFORE applying; no rows are deleted):
--   -- duplicate idempotency keys that would violate the unique index:
--   SELECT idempotency_key, count(*) FROM surprise_wheel_spin
--   GROUP BY 1 HAVING count(*) > 1;

CREATE TABLE IF NOT EXISTS "surprise_wheel_policy" (
  "id" text PRIMARY KEY NOT NULL,
  "version" integer NOT NULL,
  "enabled" boolean NOT NULL DEFAULT true,
  "emergency_stop" boolean NOT NULL DEFAULT false,
  "window_start_hour" integer NOT NULL DEFAULT 9,
  "window_end_hour" integer NOT NULL DEFAULT 23,
  "tz" text NOT NULL DEFAULT 'Asia/Tehran',
  "type_shares" jsonb NOT NULL,
  "gift_caps" jsonb NOT NULL,
  "attempt_limits" jsonb NOT NULL,
  "freshness_window_hours" integer NOT NULL DEFAULT 72,
  "animation_ms" integer NOT NULL DEFAULT 5000,
  "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_by" text,
  "reason" text
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "surprise_wheel_spin" (
  "id" text PRIMARY KEY NOT NULL,
  "owner_id" text,
  "idempotency_key" text NOT NULL,
  "policy_version" integer NOT NULL,
  "filter_summary" jsonb NOT NULL,
  "started_at" timestamp with time zone NOT NULL,
  "reveal_at" timestamp with time zone NOT NULL,
  "status" text NOT NULL DEFAULT 'pending',
  "result_type" text,
  "result_ref" text,
  "result_payload" jsonb,
  "replacement_reason" text,
  "failure_reason" text,
  "created_at" timestamp with time zone NOT NULL DEFAULT now()
);
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "surprise_wheel_spin_idem_uq"
  ON "surprise_wheel_spin" ("idempotency_key");
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "surprise_wheel_spin_owner_time_idx"
  ON "surprise_wheel_spin" ("owner_id", "created_at" DESC);
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "surprise_wheel_spin_reveal_idx"
  ON "surprise_wheel_spin" ("reveal_at");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "surprise_wheel_priority" (
  "id" text PRIMARY KEY NOT NULL,
  "item_type" text NOT NULL,
  "item_id" text NOT NULL,
  "multiplier" integer NOT NULL DEFAULT 1,
  "starts_at" timestamp with time zone,
  "ends_at" timestamp with time zone,
  "reason" text,
  "paused" boolean NOT NULL DEFAULT false,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_by" text
);
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "surprise_wheel_priority_item_idx"
  ON "surprise_wheel_priority" ("item_type", "item_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "surprise_gift_campaign" (
  "id" text PRIMARY KEY NOT NULL,
  "title" text NOT NULL,
  "kind" text NOT NULL,
  "value" integer NOT NULL,
  "max_discount" integer,
  "min_purchase" integer NOT NULL DEFAULT 0,
  "allowed_services" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "expires_at" timestamp with time zone,
  "stock" integer NOT NULL DEFAULT 0,
  "remaining_stock" integer NOT NULL DEFAULT 0,
  "budget_total" integer NOT NULL DEFAULT 0,
  "budget_used" integer NOT NULL DEFAULT 0,
  "budget_cost" integer NOT NULL DEFAULT 0,
  "per_user_cap" integer NOT NULL DEFAULT 1,
  "daily_cap" integer NOT NULL DEFAULT 1,
  "status" text NOT NULL DEFAULT 'paused',
  "discount_code_id" text,
  "codes" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "surprise_gift_allocation" (
  "id" text PRIMARY KEY NOT NULL,
  "campaign_id" text NOT NULL REFERENCES "surprise_gift_campaign"("id"),
  "user_id" text NOT NULL,
  "code" text NOT NULL,
  "spin_id" text NOT NULL REFERENCES "surprise_wheel_spin"("id"),
  "status" text NOT NULL DEFAULT 'allocated',
  "allocated_at" timestamp with time zone NOT NULL DEFAULT now(),
  "consumed_at" timestamp with time zone,
  "expires_at" timestamp with time zone
);
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "surprise_gift_allocation_spin_uq"
  ON "surprise_gift_allocation" ("spin_id");
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "surprise_gift_allocation_code_uq"
  ON "surprise_gift_allocation" ("campaign_id", "code");
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "surprise_gift_allocation_user_idx"
  ON "surprise_gift_allocation" ("user_id", "allocated_at" DESC);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "surprise_wheel_report_event" (
  "id" text PRIMARY KEY NOT NULL,
  "spin_id" text NOT NULL REFERENCES "surprise_wheel_spin"("id"),
  "event" text NOT NULL,
  "created_at" timestamp with time zone NOT NULL DEFAULT now()
);
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "surprise_wheel_report_event_uq"
  ON "surprise_wheel_report_event" ("spin_id", "event");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "surprise_wheel_audit" (
  "id" text PRIMARY KEY NOT NULL,
  "at" timestamp with time zone NOT NULL DEFAULT now(),
  "admin_id" text NOT NULL,
  "admin_role" text NOT NULL,
  "action" text NOT NULL,
  "entity" text NOT NULL,
  "entity_id" text,
  "reason" text,
  "before" jsonb,
  "after" jsonb,
  "version" integer NOT NULL DEFAULT 1
);
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "surprise_wheel_audit_at_idx"
  ON "surprise_wheel_audit" ("at" DESC);
