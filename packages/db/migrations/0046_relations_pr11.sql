-- PR11 — social relations and saved plans.
--
-- `social_connection` is one row per unordered pair of accounts: a friend
-- request (pending) that becomes a friendship (accepted) or is declined. The
-- pair is unique regardless of direction (expression index on least/greatest),
-- a self-connection is rejected by a check constraint, and both FKs cascade
-- with the account. Social connection is opt-in and mutual-consent: a
-- friendship exists only after the addressee accepts.
--
-- `saved_item` is an owner-scoped bookmark of a plan: one row per
-- (owner, plan), unique so saving is idempotent, both FKs cascade.
--
-- Idempotent: safe to re-run.

CREATE TABLE IF NOT EXISTS "social_connection" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "requester_id" uuid NOT NULL,
  "addressee_id" uuid NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "responded_at" timestamp with time zone
);
--> statement-breakpoint

ALTER TABLE "social_connection"
  DROP CONSTRAINT IF EXISTS "social_connection_requester_id_user_id_fk";
ALTER TABLE "social_connection"
  ADD CONSTRAINT "social_connection_requester_id_user_id_fk"
  FOREIGN KEY ("requester_id") REFERENCES "public"."user"("id")
  ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint

ALTER TABLE "social_connection"
  DROP CONSTRAINT IF EXISTS "social_connection_addressee_id_user_id_fk";
ALTER TABLE "social_connection"
  ADD CONSTRAINT "social_connection_addressee_id_user_id_fk"
  FOREIGN KEY ("addressee_id") REFERENCES "public"."user"("id")
  ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint

ALTER TABLE "social_connection"
  DROP CONSTRAINT IF EXISTS "social_connection_pair_not_self_chk";
ALTER TABLE "social_connection"
  ADD CONSTRAINT "social_connection_pair_not_self_chk"
  CHECK ("requester_id" <> "addressee_id");
--> statement-breakpoint

ALTER TABLE "social_connection"
  DROP CONSTRAINT IF EXISTS "social_connection_status_chk";
ALTER TABLE "social_connection"
  ADD CONSTRAINT "social_connection_status_chk"
  CHECK ("status" in ('pending', 'accepted', 'declined'));
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "social_connection_pair_uq"
  ON "social_connection" (least("requester_id", "addressee_id"), greatest("requester_id", "addressee_id"));
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "social_connection_requester_idx"
  ON "social_connection" ("requester_id");
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "social_connection_addressee_idx"
  ON "social_connection" ("addressee_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "saved_item" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "owner_id" uuid NOT NULL,
  "plan_id" uuid NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint

ALTER TABLE "saved_item"
  DROP CONSTRAINT IF EXISTS "saved_item_owner_id_user_id_fk";
ALTER TABLE "saved_item"
  ADD CONSTRAINT "saved_item_owner_id_user_id_fk"
  FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id")
  ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint

ALTER TABLE "saved_item"
  DROP CONSTRAINT IF EXISTS "saved_item_plan_id_plan_id_fk";
ALTER TABLE "saved_item"
  ADD CONSTRAINT "saved_item_plan_id_plan_id_fk"
  FOREIGN KEY ("plan_id") REFERENCES "public"."plan"("id")
  ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "saved_item_owner_plan_uq"
  ON "saved_item" ("owner_id", "plan_id");
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "saved_item_owner_idx"
  ON "saved_item" ("owner_id");
