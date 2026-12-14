-- 0007 — geo discovery: bbox-friendly indexes + coordinate-pair invariants + world×time index.
-- Part of the map+time discovery build (PlanChie-Map-Simo.md §3 — Database & Geospatial).
-- Plain PostgreSQL: Tehran-pilot volumes are served by bbox scans over numeric
-- lat/lng (no hard dependency — non-negotiable 14). PostGIS stays an optional
-- later upgrade: ADR-0015 records the decision and the migration path.
-- Idempotent so re-running is safe.

-- Bounding-box scans for "near me" (plan_location is the plan's main venue).
CREATE INDEX IF NOT EXISTS plan_location_lat_lng_idx
  ON "plan_location" ("lat", "lng")
  WHERE "lat" IS NOT NULL;

-- City lives on `place`, not `plan_location` (plan_location has no city column).
-- Indexing plan_location("city") failed with SQLSTATE 42703 on a fresh DB.
CREATE INDEX IF NOT EXISTS place_city_idx
  ON "place" ("city")
  WHERE "city" IS NOT NULL;

-- Reusable places get the same bbox support.
CREATE INDEX IF NOT EXISTS place_lat_lng_idx
  ON "place" ("lat", "lng")
  WHERE "lat" IS NOT NULL;

-- A coordinate pair must be complete or absent — never one half of a pair.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'plan_location_coord_pair_chk'
      AND conrelid = '"plan_location"'::regclass
  ) THEN
    ALTER TABLE "plan_location"
      ADD CONSTRAINT plan_location_coord_pair_chk
      CHECK (("lat" IS NULL) = ("lng" IS NULL));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'place_coord_pair_chk'
      AND conrelid = '"place"'::regclass
  ) THEN
    ALTER TABLE "place"
      ADD CONSTRAINT place_coord_pair_chk
      CHECK (("lat" IS NULL) = ("lng" IS NULL));
  END IF;
END $$;

-- "What's on, in which world, when" — the discovery rail's hot path.
CREATE INDEX IF NOT EXISTS plan_world_starts_idx
  ON "plan" ("world", "starts_at")
  WHERE "visibility" = 'public'
    AND "status" = 'published'
    AND "deleted_at" IS NULL;