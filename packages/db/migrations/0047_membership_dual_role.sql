-- PS04 — dual-role member (host + participant on the same plan).
--
-- I2 previously allowed only ONE active membership per (plan, user), which made
-- it impossible for a host to also be a participant on their own plan. The
-- partial unique index now includes `role`, so a user may hold one active
-- `host` row AND one active `participant` row on the same plan, while a
-- duplicate of the SAME role is still rejected.
--
-- The de-dup backstop for the stamp stays `passport_stamp` PK (user_id, plan_id)
-- and for money stays `ledger_entry.reference` unique — neither changes here.

DROP INDEX IF EXISTS "membership_one_active";
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "membership_one_active"
  ON "plan_membership" USING btree ("plan_id", "user_id", "role")
  WHERE "plan_membership"."status" NOT IN ('cancelled','refunded','rejected','withdrawn','expired');
