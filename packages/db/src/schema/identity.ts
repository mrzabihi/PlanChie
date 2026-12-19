import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { USER_STATUSES, inList } from "./_shared";

/**
 * Identity context — User, Session, OtpChallenge, UserPreference.
 * ADR-0003: OTP mobile primary, email magic link fallback.
 * Sensitive data: phone stored as hash (lookup) + encrypted (recovery).
 */

export const USER_ROLES = ["user", "curator", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const user = pgTable(
  "user",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // phone_hash = HMAC(phone, pepper) for lookup; phone_enc = encrypted for recovery
    phoneHash: text("phone_hash"),
    phoneEnc: text("phone_enc"),
    email: text("email"),
    displayName: text("display_name"),
    // CIMO phase 1: unique normalized @handle (optional, for channel/public identity)
    handle: text("handle"),
    // CIMO phase 6: normalized display name for @username fuzzy search
    nameNormal: text("name_normal"),
    status: text("status").notNull().default("active"),
    // R2 (D11): 'curator' reviews public plans; 'admin' is platform-level.
    role: text("role").notNull().default("user"),
    // SE01: optional category scoping for curators. NULL = reviews everything;
    // otherwise the curator only reviews plans whose `world` is in this set.
    reviewWorlds: text("review_worlds").array(),
    locale: text("locale").notNull().default("fa-IR"),
    // consent for behavioral vectorization (ADR-0006 / privacy)
    tasteConsent: boolean("taste_consent").notNull().default(false),
    // ST09: explicit opt-in for precise location. Default false — the product
    // never turns GPS on automatically; the city is changed manually.
    preciseLocationConsent: boolean("precise_location_consent").notNull().default(false),
    // ST05: audit of the last login-method change. The previous identifier is
    // stored as a hash only (never raw PII).
    previousIdentifierHash: text("previous_identifier_hash"),
    identifierChangedAt: timestamp("identifier_changed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("user_phone_hash_uq").on(t.phoneHash),
    uniqueIndex("user_email_uq").on(t.email),
    uniqueIndex("user_handle_uq").on(t.handle).where(sql`${t.handle} IS NOT NULL`),
    check("user_status_chk", sql`${t.status} IN (${sql.raw(inList(USER_STATUSES))})`),
    check("user_role_chk", sql`${t.role} IN ('user', 'curator', 'admin')`),
    // at least one identifier
    check(
      "user_identifier_chk",
      sql`${t.phoneHash} IS NOT NULL OR ${t.email} IS NOT NULL`,
    ),
  ],
);

export const session = pgTable(
  "session",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // only the hash of the session token is stored
    sessionHash: text("session_hash").notNull(),
    userAgent: text("user_agent"),
    ipHash: text("ip_hash"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("session_hash_uq").on(t.sessionHash),
    index("session_user_idx").on(t.userId),
  ],
);

export const otpChallenge = pgTable(
  "otp_challenge",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // identifier = phone_hash or email; never the raw value
    identifierHash: text("identifier_hash").notNull(),
    channel: text("channel").notNull(), // 'sms' | 'email'
    otpHash: text("otp_hash").notNull(),
    attempts: bigint("attempts", { mode: "number" }).notNull().default(0),
    maxAttempts: bigint("max_attempts", { mode: "number" }).notNull().default(5),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
  },
  (t) => [
    index("otp_identifier_idx").on(t.identifierHash),
    check("otp_channel_chk", sql`${t.channel} IN ('sms', 'email')`),
    check("otp_attempts_chk", sql`${t.attempts} <= ${t.maxAttempts}`),
  ],
);

export const userPreference = pgTable("user_preference", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  budgetBand: text("budget_band"),
  distanceBand: text("distance_band"),
  worlds: text("worlds").array(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
