-- 0010 — plan_join_request (CIMO phase 2): admission toward one occurrence.
-- For open plans this is a direct (auto-approved) record; for approval plans it
-- is a pending request the host resolves. Idempotent so re-running is safe.

CREATE TABLE IF NOT EXISTS "plan_join_request" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "occurrence_id" uuid NOT NULL REFERENCES "occurrence"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "status" text NOT NULL DEFAULT 'pending',
  "role" text NOT NULL DEFAULT 'member',
  "requested_at" timestamptz NOT NULL DEFAULT now(),
  "resolved_at" timestamptz,
  "resolved_by" uuid REFERENCES "user"("id")
);

-- a user may hold at most one *pending* request per occurrence
CREATE UNIQUE INDEX IF NOT EXISTS join_request_one_pending_uq
  ON "plan_join_request" ("occurrence_id", "user_id")
  WHERE "status" = 'pending';

CREATE INDEX IF NOT EXISTS join_request_occurrence_idx ON "plan_join_request" ("occurrence_id");
CREATE INDEX IF NOT EXISTS join_request_user_idx ON "plan_join_request" ("user_id");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'join_request_status_chk' AND conrelid = '"plan_join_request"'::regclass) THEN
    ALTER TABLE "plan_join_request" ADD CONSTRAINT join_request_status_chk CHECK ("status" IN ('pending','approved','rejected','withdrawn','expired'));
  END IF;
END $$;
