import { sql } from "drizzle-orm";
import { check, date, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./identity";

/**
 * Identity profile — the account holder's own, private identity record
 * (J4 + GINI M3b). One row per user.
 *
 * Sensitive fields:
 *  - `national_id_enc` holds the کد ملی ENCRYPTED at rest (never plaintext in
 *    production). The core layer normalizes the raw 10-digit input; the DB
 *    adapter is responsible for encrypting before write.
 *  - `birth_date` is date-only and only ever rendered in the account owner's
 *    own private passport/profile view (never a public read path).
 *
 * Nothing in this table is part of a public query.
 */
export const userProfile = pgTable("user_profile", {
  userId: uuid("user_id")
    .primaryKey()
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),

  firstNameFa: text("first_name_fa"),
  lastNameFa: text("last_name_fa"),
  firstNameEn: text("first_name_en"),
  lastNameEn: text("last_name_en"),

  birthDate: date("birth_date", { mode: "string" }),
  fatherNameFa: text("father_name_fa"),
  nationalIdEnc: text("national_id_enc"),
  avatarUrl: text("avatar_url"),
  // SE06 — legacy non-internal avatar values moved here by migration 0051 so
  // they are preserved (never dropped) and can be restored on revert.
  legacyAvatarUrl: text("legacy_avatar_url"),
  cityFa: text("city_fa"),
  cityEn: text("city_en"),
  provinceFa: text("province_fa"),
  provinceEn: text("province_en"),
  countryFa: text("country_fa"),
  countryEn: text("country_en"),
  bio: text("bio"),

  // ST02 — per-field visibility. `public` = visible to any signed-in viewer on
  // search / collaborator cards; `private` = owner only. Defaults are
  // privacy-first: the three fields the collaborator picker already exposed
  // (name, handle, avatar) stay public; everything else defaults to private.
  nameVisibility: text("name_visibility").notNull().default("public"),
  handleVisibility: text("handle_visibility").notNull().default("public"),
  avatarVisibility: text("avatar_visibility").notNull().default("public"),
  bioVisibility: text("bio_visibility").notNull().default("private"),
  cityVisibility: text("city_visibility").notNull().default("private"),
  birthDateVisibility: text("birth_date_visibility").notNull().default("private"),
  activitiesVisibility: text("activities_visibility").notNull().default("private"),

  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  // SE06 — avatar_url must be an internal path or an initials token.
  check(
    "user_profile_avatar_url_chk",
    sql`${t.avatarUrl} IS NULL OR ${t.avatarUrl} LIKE '/%' OR ${t.avatarUrl} ~ '^initials:[0-9a-fA-F]{3,8}$'`,
  ),
]);
