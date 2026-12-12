-- 0022: Admin Control Center — independent admin identity, session, RBAC, and
-- security-event tables (Phase 1 foundation). Hand-written (custom) migration:
-- idempotent and safe to re-run, following the journal convention.
--
-- The admin realm is deliberately SEPARATE from the public `user` table:
-- admins sign in with username + password + TOTP and have their own session
-- store and audit trail.

-- ── admin_account: admin identity (username/password/TOTP) ───────────────
CREATE TABLE IF NOT EXISTS admin_account (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  totp_secret_enc TEXT,
  must_change_password BOOLEAN NOT NULL DEFAULT TRUE,
  mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT admin_account_username_key UNIQUE (username),
  CONSTRAINT admin_account_status_chk CHECK (status IN ('active', 'suspended'))
);

-- ── admin_session: opaque-token sessions (SHA-256 hash stored) ────────────
CREATE TABLE IF NOT EXISTS admin_session (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID NOT NULL REFERENCES admin_account (id) ON DELETE CASCADE,
  session_hash TEXT NOT NULL,
  user_agent TEXT,
  ip_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS admin_session_admin_idx ON admin_session (admin_id);
CREATE INDEX IF NOT EXISTS admin_session_hash_idx ON admin_session (session_hash);

-- ── admin_role / admin_permission / admin_role_permission (RBAC) ─────────
CREATE TABLE IF NOT EXISTS admin_role (
  key TEXT PRIMARY KEY,
  label_fa TEXT NOT NULL,
  description TEXT
);

CREATE TABLE IF NOT EXISTS admin_permission (
  key TEXT PRIMARY KEY,
  label_fa TEXT NOT NULL,
  category TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_role_permission (
  role_key TEXT NOT NULL REFERENCES admin_role (key) ON DELETE CASCADE,
  permission_key TEXT NOT NULL REFERENCES admin_permission (key) ON DELETE CASCADE,
  PRIMARY KEY (role_key, permission_key)
);

-- ── admin_account_role: account ↔ role assignment ─────────────────────────
CREATE TABLE IF NOT EXISTS admin_account_role (
  admin_id UUID NOT NULL REFERENCES admin_account (id) ON DELETE CASCADE,
  role_key TEXT NOT NULL REFERENCES admin_role (key) ON DELETE CASCADE,
  PRIMARY KEY (admin_id, role_key)
);

-- ── admin_security_event: evidence-based security audit trail ─────────────
CREATE TABLE IF NOT EXISTS admin_security_event (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES admin_account (id) ON DELETE SET NULL,
  event TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info',
  ip_hash TEXT,
  meta JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT admin_security_severity_chk CHECK (severity IN ('info', 'warning', 'critical'))
);
CREATE INDEX IF NOT EXISTS admin_security_admin_idx ON admin_security_event (admin_id);
CREATE INDEX IF NOT EXISTS admin_security_created_idx ON admin_security_event (created_at);

-- ── Seed the five fixed roles (FK target for admin_account_role). ─────────
-- Authorization is code-driven today (RBAC map in @planchie/core/admin), so
-- the role rows are seeded here but the permission catalog is intentionally
-- NOT duplicated into SQL yet — it would create a second source of truth that
-- can drift. `admin_permission` / `admin_role_permission` become the authority
-- when RBAC moves DB-side in a later phase.
INSERT INTO admin_role (key, label_fa, description) VALUES
  ('super_admin',    'مدیر کل',        'دسترسی کامل به همهٔ بخش‌ها'),
  ('finance_officer','مسئول مالی',     'امور مالی، تسویه و بازپرداخت'),
  ('content_editor', 'ویراستار محتوا', 'تولید، بازبینی و انتشار محتوا'),
  ('support_agent',  'پشتیبانی',       'پاسخ‌گویی به کاربران و رسیدگی به شکایات'),
  ('viewer',         'ناظر',           'فقط مشاهده و گزارش‌خوانی')
ON CONFLICT (key) DO NOTHING;
