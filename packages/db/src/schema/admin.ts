import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./identity";

/**
 * Admin Control Center — independent admin identity, session, RBAC, and
 * security-event tables (Phase 1 foundation).
 *
 * This is a SEPARATE identity realm from the public `user` table (which is
 * phone/OTP). Admins sign in with a username + password + TOTP and get their
 * own session store and audit trail. The public platform never reads these.
 *
 * Note: `totp_secret_enc` MUST be AES-256-GCM encrypted at rest (see
 * `@planchie/core/admin/encryption`). The column is named `_enc` to make the
 * intent explicit; core refuses to write a plaintext secret into it.
 */

export const adminAccount = pgTable(
  "admin_account",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    username: text("username").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    totpSecretEnc: text("totp_secret_enc"),
    /**
     * Highest TOTP step (RFC 6238 counter) ever accepted for this admin. Replay
     * protection (SEC-H1): a code whose step is ≤ this value is rejected, so a
     * captured 6-digit code cannot be reused inside its ~90s window. NULL until
     * the first successful MFA login.
     */
    lastTotpStep: bigint("last_totp_step", { mode: "number" }),
    mustChangePassword: boolean("must_change_password").notNull().default(true),
    mfaEnabled: boolean("mfa_enabled").notNull().default(false),
    status: text("status").notNull().default("active"),
    /**
     * Link to the existing platform `user` this admin was provisioned from.
     * NULL for the bootstrap admin (no platform user). One admin per user.
     */
    userId: uuid("user_id").references(() => user.id, { onDelete: "set null" }),
    /**
     * One-time temporary credential, stored ONLY as a hash (unrecoverable from
     * the DB). Cleared once the admin completes first-run setup.
     */
    tempCredentialHash: text("temp_credential_hash"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("admin_account_status_chk", sql`${t.status} IN ('invited', 'active', 'suspended')`),
    uniqueIndex("admin_account_user_uq")
      .on(t.userId)
      .where(sql`${t.userId} IS NOT NULL`),
  ],
);

export const adminSession = pgTable(
  "admin_session",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    adminId: uuid("admin_id")
      .notNull()
      .references(() => adminAccount.id, { onDelete: "cascade" }),
    sessionHash: text("session_hash").notNull(),
    userAgent: text("user_agent"),
    ipHash: text("ip_hash"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [
    index("admin_session_admin_idx").on(t.adminId),
    index("admin_session_hash_idx").on(t.sessionHash),
  ],
);

export const adminRole = pgTable("admin_role", {
  key: text("key").primaryKey(),
  labelFa: text("label_fa").notNull(),
  description: text("description"),
});

export const adminPermission = pgTable("admin_permission", {
  key: text("key").primaryKey(),
  labelFa: text("label_fa").notNull(),
  category: text("category").notNull(),
});

export const adminRolePermission = pgTable(
  "admin_role_permission",
  {
    roleKey: text("role_key")
      .notNull()
      .references(() => adminRole.key, { onDelete: "cascade" }),
    permissionKey: text("permission_key")
      .notNull()
      .references(() => adminPermission.key, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.roleKey, t.permissionKey] })],
);

export const adminAccountRole = pgTable(
  "admin_account_role",
  {
    adminId: uuid("admin_id")
      .notNull()
      .references(() => adminAccount.id, { onDelete: "cascade" }),
    roleKey: text("role_key")
      .notNull()
      .references(() => adminRole.key, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.adminId, t.roleKey] })],
);

/**
 * Per-admin permission overrides, layered on top of the role-derived set.
 * `granted = true` adds a permission the roles do not include; `granted = false`
 * removes one the roles do include. This is how "every new admin starts
 * read-only, Super Admin grants individually" is expressed.
 */
export const adminAccountPermission = pgTable(
  "admin_account_permission",
  {
    adminId: uuid("admin_id")
      .notNull()
      .references(() => adminAccount.id, { onDelete: "cascade" }),
    permissionKey: text("permission_key").notNull(),
    granted: boolean("granted").notNull(),
  },
  (t) => [primaryKey({ columns: [t.adminId, t.permissionKey] })],
);

export const adminSecurityEvent = pgTable(
  "admin_security_event",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    adminId: uuid("admin_id").references(() => adminAccount.id, { onDelete: "set null" }),
    event: text("event").notNull(),
    severity: text("severity").notNull().default("info"),
    ipHash: text("ip_hash"),
    meta: jsonb("meta"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("admin_security_severity_chk", sql`${t.severity} IN ('info', 'warning', 'critical')`),
    index("admin_security_admin_idx").on(t.adminId),
    index("admin_security_created_idx").on(t.createdAt),
  ],
);

/**
 * Single-use recovery codes (SEC-H2). An admin who loses their authenticator
 * uses one of these to sign in; using one revokes all sessions and marks the
 * code used. Only the SHA-256 hash is stored — the plaintext is shown once at
 * generation time and never again.
 */
export const adminRecoveryCode = pgTable(
  "admin_recovery_code",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    adminId: uuid("admin_id")
      .notNull()
      .references(() => adminAccount.id, { onDelete: "cascade" }),
    codeHash: text("code_hash").notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("admin_recovery_code_admin_hash_uq").on(t.adminId, t.codeHash),
    index("admin_recovery_code_admin_used_idx").on(t.adminId, t.usedAt),
  ],
);

/**
 * Login throttle + lockout (SEC-H3). One row per bucket key — `user:<canonical>`
 * or `ip:<hash>`. `failures` is a sliding window of failure timestamps;
 * `locked_until` is set when the window trips the threshold. Rows are small and
 * self-expiring (the window prunes on read), so no cleanup job is required.
 */
export const adminLoginThrottle = pgTable("admin_login_throttle", {
  key: text("key").primaryKey(),
  failures: timestamp("failures", { withTimezone: true }).array().notNull().default(sql`'{}'`),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Maker-checker approval requests (Phase 2). A sensitive action (money,
 * membership, permission, suspension) is not applied by the actor who requests
 * it — a SECOND, distinct admin must approve. This table is the durable record
 * of that two-person rule.
 *
 * Lifecycle: `pending` → `approved` (applied) | `rejected` | `expired`.
 * The maker and checker MUST be different admins (enforced in core + a CHECK).
 * `payload` holds the action's parameters (JSONB) so the checker sees exactly
 * what will be applied; `result` records the applied outcome.
 */
export const adminApprovalRequest = pgTable(
  "admin_approval_request",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** The permission the action requires (e.g. admin.finance.settle). */
    permission: text("permission").notNull(),
    /** A stable action key (e.g. "order.refund", "plan.moderate"). */
    action: text("action").notNull(),
    /** The entity the action targets (order id, plan id, admin id, …). */
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    /** The parameters the checker will apply verbatim. */
    payload: jsonb("payload").notNull(),
    /** Why the maker is requesting this — shown to the checker. */
    reason: text("reason").notNull(),
    status: text("status").notNull().default("pending"),
    makerAdminId: uuid("maker_admin_id")
      .notNull()
      .references(() => adminAccount.id, { onDelete: "restrict" }),
    checkerAdminId: uuid("checker_admin_id").references(() => adminAccount.id, {
      onDelete: "restrict",
    }),
    /** The applied outcome (JSONB) once approved. */
    result: jsonb("result"),
    /** Optional note from the checker (rejection reason, etc.). */
    checkerNote: text("checker_note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    /** Requests expire so a stale approval cannot be applied much later. */
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    check(
      "admin_approval_status_chk",
      sql`${t.status} IN ('pending', 'approved', 'rejected', 'expired')`,
    ),
    // The maker and checker must be different people (two-person rule).
    check(
      "admin_approval_distinct_chk",
      sql`${t.checkerAdminId} IS NULL OR ${t.checkerAdminId} <> ${t.makerAdminId}`,
    ),
    index("admin_approval_status_idx").on(t.status, t.createdAt),
    index("admin_approval_maker_idx").on(t.makerAdminId),
    index("admin_approval_entity_idx").on(t.entityType, t.entityId),
  ],
);

/**
 * Append-only admin action audit log (Phase 2, P2.3).
 *
 * Every state-changing admin action — plan review, user suspend, role change,
 * approval decision, etc. — writes one immutable row here. This is the
 * authoritative "who did what, when, to which entity, with what before/after"
 * trail. It is APPEND-ONLY: there is no update or delete path in core, and the
 * DB grants no UPDATE/DELETE to the app role (enforced by convention + the
 * absence of any mutating usecase).
 *
 * Distinct from `admin_security_event` (auth lifecycle: login, MFA, throttle).
 * This table is about *business* actions on platform entities.
 */
export const adminActionLog = pgTable(
  "admin_action_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** The admin who performed the action (NULL only for system actions). */
    adminId: uuid("admin_id").references(() => adminAccount.id, { onDelete: "set null" }),
    /** Stable action key, e.g. "plan.review.approve", "user.suspend". */
    action: text("action").notNull(),
    /** The entity kind the action targeted, e.g. "plan", "user", "admin". */
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    /** Snapshot of the relevant fields BEFORE the action (JSONB). */
    before: jsonb("before"),
    /** Snapshot of the relevant fields AFTER the action (JSONB). */
    after: jsonb("after"),
    /** Free-form reason/note supplied by the admin. */
    reason: text("reason"),
    /** The approval request that authorized this action, if any (maker-checker). */
    approvalId: uuid("approval_id").references(() => adminApprovalRequest.id, {
      onDelete: "set null",
    }),
    /** Salted hash of the request IP (never the raw IP). */
    ipHash: text("ip_hash"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("admin_action_log_admin_idx").on(t.adminId),
    index("admin_action_log_entity_idx").on(t.entityType, t.entityId),
    index("admin_action_log_created_idx").on(t.createdAt),
    index("admin_action_log_action_idx").on(t.action),
  ],
);
