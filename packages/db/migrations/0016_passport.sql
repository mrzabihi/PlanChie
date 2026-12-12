-- 0016 — passport (J4: ثبت و بازگشت) — one ink stamp per (user, experience).
--   * Primary key (user_id, plan_id) enforces at most one stamp per experience.
--   * world is denormalized at earn time (survives plan deletion).
-- Idempotent so re-running is safe.

CREATE TABLE IF NOT EXISTS "passport_stamp" (
  "user_id"   uuid NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "plan_id"   uuid NOT NULL REFERENCES "plan"("id") ON DELETE CASCADE,
  "world"     text,
  "earned_at" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("user_id", "plan_id")
);

CREATE INDEX IF NOT EXISTS passport_stamp_user_idx ON "passport_stamp" ("user_id");
