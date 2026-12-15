-- 0039: Vintage passport stamps — the 30-stamp set (owner directive 2026-12-14).
--
-- `passport_issued_stamp` is the durable issuance ledger: one row per earned
-- catalog stamp (PC-001 … PC-030) per user, with the server-assigned serial,
-- issuance time, real source event, and page/slot placement.
--
-- Invariants:
--   - unique (user_id, stamp_id): issuance is idempotent — a retried request
--     can never create a duplicate stamp;
--   - unique (user_id, page_no, slot): no two stamps share a page slot;
--   - slot ∈ [0, 10): at most 10 stamps per page;
--   - page_no ≥ 1.
--
-- `passport_page` records each page; unique (user_id, page_no) prevents a
-- duplicate page on retry. The 10-per-page rule is enforced by the issuance
-- usecase inside a transaction (SELECT … FOR UPDATE on the last page).

CREATE TABLE IF NOT EXISTS "passport_issued_stamp" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" uuid NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "stamp_id" text NOT NULL,
  "serial" text NOT NULL,
  "source" text NOT NULL,
  "plan_id" uuid REFERENCES "plan"("id") ON DELETE SET NULL,
  "city" text,
  "page_no" integer NOT NULL,
  "slot" integer NOT NULL,
  "issued_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "passport_issued_stamp_slot_chk" CHECK ("slot" >= 0 AND "slot" < 10),
  CONSTRAINT "passport_issued_stamp_page_chk" CHECK ("page_no" >= 1)
);

CREATE UNIQUE INDEX IF NOT EXISTS "passport_issued_stamp_user_stamp_uq"
  ON "passport_issued_stamp" ("user_id", "stamp_id");
CREATE UNIQUE INDEX IF NOT EXISTS "passport_issued_stamp_slot_uq"
  ON "passport_issued_stamp" ("user_id", "page_no", "slot");
CREATE INDEX IF NOT EXISTS "passport_issued_stamp_user_idx"
  ON "passport_issued_stamp" ("user_id");

CREATE TABLE IF NOT EXISTS "passport_page" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" uuid NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "page_no" integer NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "passport_page_no_chk" CHECK ("page_no" >= 1)
);

CREATE UNIQUE INDEX IF NOT EXISTS "passport_page_user_page_uq"
  ON "passport_page" ("user_id", "page_no");
