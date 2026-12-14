-- 0033: Admin login throttle + lockout (CTO audit SEC-H3, backlog S05).
--
-- One row per throttle bucket. A bucket key is either `user:<canonical>` or
-- `ip:<hash>`. `failures` is a sliding window of failure timestamps; when the
-- in-window count reaches the threshold the bucket sets `locked_until` and the
-- lock doubles on each further failure (capped in application code).
--
-- Rows are small and self-expiring (the window prunes on read), so no cleanup
-- job is required. Additive and idempotent; no existing data is modified.

CREATE TABLE IF NOT EXISTS "admin_login_throttle" (
  "key" text PRIMARY KEY,
  "failures" timestamp with time zone[] NOT NULL DEFAULT '{}',
  "locked_until" timestamp with time zone,
  "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);
