-- PS05 — self-reported experience claim («این تجربه رو انجام دادی؟»).
--
-- One row per (user, plan) while the claim is active. The partial unique index
-- `experience_claim_active_uq` (status <> 'revoked') is the DB-level de-dup
-- backstop: two clicks or two devices can never create two active claims for
-- the same (user, plan). A revoked claim frees the slot so the member can
-- answer again later.
--
-- The experience end time, the confirmation time, the source, and the stamp
-- template version are SEPARATE columns — the claim never rewrites the
-- experience's own time. Self-declaration alone creates no reward, financial
-- proof, or settlement: this table has no money columns and no ledger/order
-- reference.
--
-- Additive + idempotent: safe to re-run. Revert (only if no rows exist):
--   DROP TABLE IF EXISTS "experience_claim";
--
-- Conflict report (run BEFORE applying, must return 0 rows):
--   SELECT user_id, plan_id, count(*) FROM experience_claim
--   WHERE status <> 'revoked' GROUP BY 1,2 HAVING count(*) > 1;
-- The table is new, so no pre-existing duplicates can exist; the query is
-- recorded here for the migration log.

CREATE TABLE IF NOT EXISTS "experience_claim" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "plan_id" uuid NOT NULL,
  "occurrence_id" text,
  "status" text DEFAULT 'deferred' NOT NULL,
  "source" text DEFAULT 'self_reported' NOT NULL,
  "stamp_version" integer DEFAULT 1 NOT NULL,
  "experience_ends_at" timestamp with time zone,
  "confirmed_at" timestamp with time zone,
  "revoked_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint

ALTER TABLE "experience_claim"
  DROP CONSTRAINT IF EXISTS "experience_claim_user_id_user_id_fk";
ALTER TABLE "experience_claim"
  ADD CONSTRAINT "experience_claim_user_id_user_id_fk"
  FOREIGN KEY ("user_id") REFERENCES "public"."user"("id")
  ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint

ALTER TABLE "experience_claim"
  DROP CONSTRAINT IF EXISTS "experience_claim_plan_id_plan_id_fk";
ALTER TABLE "experience_claim"
  ADD CONSTRAINT "experience_claim_plan_id_plan_id_fk"
  FOREIGN KEY ("plan_id") REFERENCES "public"."plan"("id")
  ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint

ALTER TABLE "experience_claim"
  DROP CONSTRAINT IF EXISTS "experience_claim_status_chk";
ALTER TABLE "experience_claim"
  ADD CONSTRAINT "experience_claim_status_chk"
  CHECK ("status" IN ('earned','skipped','deferred','revoked'));
--> statement-breakpoint

ALTER TABLE "experience_claim"
  DROP CONSTRAINT IF EXISTS "experience_claim_source_chk";
ALTER TABLE "experience_claim"
  ADD CONSTRAINT "experience_claim_source_chk"
  CHECK ("source" IN ('self_reported','host_confirmed'));
--> statement-breakpoint

ALTER TABLE "experience_claim"
  DROP CONSTRAINT IF EXISTS "experience_claim_stamp_version_chk";
ALTER TABLE "experience_claim"
  ADD CONSTRAINT "experience_claim_stamp_version_chk"
  CHECK ("stamp_version" >= 1);
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "experience_claim_active_uq"
  ON "experience_claim" USING btree ("user_id", "plan_id")
  WHERE "experience_claim"."status" <> 'revoked';
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "experience_claim_occurrence_uq"
  ON "experience_claim" USING btree ("user_id", "occurrence_id")
  WHERE "experience_claim"."occurrence_id" IS NOT NULL
    AND "experience_claim"."status" <> 'revoked';
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "experience_claim_user_idx"
  ON "experience_claim" USING btree ("user_id");
