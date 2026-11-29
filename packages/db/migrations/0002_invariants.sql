-- Invariants that reference tables (run AFTER the generated table migration).
-- Idempotent so re-running is safe.

-- ── Composite FK: order.price_tier must belong to order.plan ──────────────
ALTER TABLE "order" DROP CONSTRAINT IF EXISTS order_price_tier_plan_fk;
ALTER TABLE "order"
  ADD CONSTRAINT order_price_tier_plan_fk
  FOREIGN KEY (price_tier_id, plan_id)
  REFERENCES price_tier (id, plan_id);

-- ── I3: paid membership requires a paid/fulfilled order (or comped) ───────
CREATE OR REPLACE FUNCTION assert_paid_membership() RETURNS trigger AS $$
DECLARE
  plan_price text;
  ord_status text;
BEGIN
  SELECT price_model INTO plan_price FROM plan WHERE id = NEW.plan_id;
  IF plan_price = 'paid'
     AND NEW.status IN ('confirmed','checked_in','attended')
     AND NEW.source <> 'comped' THEN
    IF NEW.order_id IS NULL THEN
      RAISE EXCEPTION 'paid membership requires order_id';
    END IF;
    SELECT status INTO ord_status FROM "order" WHERE id = NEW.order_id;
    IF ord_status NOT IN ('paid','fulfilled') THEN
      RAISE EXCEPTION 'paid membership requires paid/fulfilled order, got %', ord_status;
    END IF;
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_paid_membership ON plan_membership;
CREATE CONSTRAINT TRIGGER trg_paid_membership
  AFTER INSERT OR UPDATE ON plan_membership
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION assert_paid_membership();

-- ── I13: audit sensitive transitions ──────────────────────────────────────
CREATE OR REPLACE FUNCTION audit_sensitive() RETURNS trigger AS $$
BEGIN
  INSERT INTO audit_log (actor_id, action, entity_type, entity_id, before, after)
  VALUES (
    NULLIF(current_setting('app.actor_id', true), '')::uuid,
    TG_TABLE_NAME || '.' || TG_OP,
    TG_TABLE_NAME,
    NEW.id,
    to_jsonb(OLD),
    to_jsonb(NEW)
  );
  RETURN NEW;
END $$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_plan ON plan;
CREATE TRIGGER trg_audit_plan
  AFTER UPDATE OF status ON plan
  FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION audit_sensitive();

DROP TRIGGER IF EXISTS trg_audit_membership ON plan_membership;
CREATE TRIGGER trg_audit_membership
  AFTER UPDATE OF status ON plan_membership
  FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION audit_sensitive();
