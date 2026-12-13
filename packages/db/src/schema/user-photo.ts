import { customType, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./identity";

/**
 * Uploaded profile photo — the account holder's own photo, stored as cleaned
 * bytes (EXIF/metadata stripped before write). One active photo per user; a new
 * upload replaces the previous row. Served only through an owner-scoped API
 * route, never a public static path.
 *
 * `avatar_url` on `user_profile` remains the *active image source* pointer: it
 * may reference a default avatar path, an initials token, or this photo's
 * `/api/profile/photo` route. Avatar choice and uploaded photo are independent
 * (choosing a default avatar does not delete the uploaded photo).
 */
const bytea = customType<{ data: Buffer; notNull: false; default: false }>({
  dataType() {
    return "bytea";
  },
});

export const userPhoto = pgTable(
  "user_photo",
  {
    userId: uuid("user_id")
      .primaryKey()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Cleaned image bytes (metadata removed). */
    data: bytea("data").notNull(),
    /** "image/jpeg" | "image/png". */
    mime: text("mime").notNull(),
    /** Byte length of the cleaned data (for the <1MB invariant + headers). */
    byteSize: text("byte_size").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("user_photo_updated_idx").on(t.updatedAt)],
);
