-- 0004: plan dimensions (timing, scope) + place entity
-- Idempotent: safe to re-run. Follows the journal convention (0003).

-- ── plan.timing: moment (happening now) vs schedule (planned ahead) ──
ALTER TABLE plan ADD COLUMN IF NOT EXISTS timing TEXT NOT NULL DEFAULT 'schedule';
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'plan_timing_chk') THEN
    ALTER TABLE plan ADD CONSTRAINT plan_timing_chk CHECK (timing IN ('moment','schedule'));
  END IF;
END $$;

-- ── plan.scope: who the plan is for ──
ALTER TABLE plan ADD COLUMN IF NOT EXISTS scope TEXT NOT NULL DEFAULT 'group';
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'plan_scope_chk') THEN
    ALTER TABLE plan ADD CONSTRAINT plan_scope_chk CHECK (scope IN ('self','group','community','tribe'));
  END IF;
END $$;

-- ── domain rule: a personal (self) plan cannot sell public tickets ──
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'plan_self_no_public_ticket_chk') THEN
    ALTER TABLE plan ADD CONSTRAINT plan_self_no_public_ticket_chk
      CHECK (NOT (scope = 'self' AND visibility = 'public' AND price_model = 'paid'));
  END IF;
END $$;

-- ── place: reusable named location, independent of plan coordinates ──
-- owner_id references the owning USER (a place belongs to a person, not a plan).
-- Referencing plan(host_id) was invalid: host_id is not unique, so Postgres
-- rejects the foreign key ("no unique constraint matching given keys").
CREATE TABLE IF NOT EXISTS place (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'custom',
  city TEXT,
  address_band TEXT,
  address_exact TEXT,
  lat NUMERIC(9,6),
  lng NUMERIC(9,6),
  is_public BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT place_public_no_exact_chk CHECK (is_public = FALSE OR address_exact IS NULL)
);
CREATE INDEX IF NOT EXISTS place_owner_idx ON place (owner_id);
CREATE INDEX IF NOT EXISTS place_city_idx ON place (city);
