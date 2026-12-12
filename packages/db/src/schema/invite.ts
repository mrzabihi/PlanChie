import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { plan } from "./plan";
import { user } from "./identity";

/**
 * JTBD J2 — «دعوت‌نامه»: the invitation card (Invite + AccessGrant).
 *
 * `invite.id` is the un-guessable 128-bit token — the only thing exposed in the
 * invite URL. It is deliberately a text PK (not a uuid) so the public id *is*
 * the secret and nothing guessable leaks. The password is stored only as its
 * Argon2id/scrypt hash (`password_hash`; NULL = publicly open invite).
 *
 * `invite_access_grant` stores the SHA-256 of an opaque grant token issued
 * after a successful unlock. The raw token lives only in the browser's
 * HttpOnly cookie (scoped to the invite). Grants are re-checked on every
 * authorized read and are invalidated on cancel / password change / expiry.
 */
export const invite = pgTable(
  "invite",
  {
    id: text("id").primaryKey(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => plan.id, { onDelete: "cascade" }),
    // Real plan title — revealed only after unlock. Never in the shell.
    title: text("title").notNull(),
    // Safe locked-shell headline (default «یه دعوت منتظرته»). Must carry no
    // private detail (no cover/time/location). See JTBD §9 — no CSS blur.
    teaser: text("teaser").notNull().default("یه دعوت منتظرته"),
    // Argon2id/scrypt hash; NULL = publicly open invite (no password).
    passwordHash: text("password_hash"),
    coverUrl: text("cover_url"),
    // Invitation card art (J2): explicit user image choice (e.g. the envelope
    // sticker). Same shape/semantics as plan.art_choice — NULL = auto card.
    artChoice: jsonb("art_choice"),
    startAt: timestamp("start_at", { withTimezone: true }),
    endAt: timestamp("end_at", { withTimezone: true }),
    locationSummary: text("location_summary"),
    status: text("status", { enum: ["active", "cancelled"] }).notNull().default("active"),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    maxUses: integer("max_uses"),
    usesCount: integer("uses_count").notNull().default(0),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("invite_status_chk", sql`${t.status} IN ('active', 'cancelled')`),
    check("invite_uses_nonneg_chk", sql`${t.usesCount} >= 0`),
    check("invite_max_uses_chk", sql`${t.maxUses} IS NULL OR ${t.maxUses} > 0`),
    // never over-consume
    check(
      "invite_uses_within_max_chk",
      sql`${t.maxUses} IS NULL OR ${t.usesCount} <= ${t.maxUses}`,
    ),
    index("invite_plan_idx").on(t.planId),
    index("invite_created_by_idx").on(t.createdBy),
  ],
);

export const inviteAccessGrant = pgTable(
  "invite_access_grant",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    inviteId: text("invite_id")
      .notNull()
      .references(() => invite.id, { onDelete: "cascade" }),
    // SHA-256 of the opaque grant token (the raw token is never stored).
    grantTokenHash: text("grant_token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("invite_grant_invite_idx").on(t.inviteId),
    index("invite_grant_token_hash_idx").on(t.grantTokenHash),
  ],
);
