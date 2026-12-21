import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Brand asset registry — every file under `Visual Identity/` (the real
 * brandbook, illustration packs, fonts, logos, avatars, stickers) is indexed
 * here so the database is the single source of truth for what the project
 * owns.
 *
 * The bytes live in git (the `Visual Identity/` tree); this table stores the
 * metadata needed to find, verify and de-duplicate them:
 *   - `path` is the POSIX path relative to `Visual Identity/` (unique).
 *   - `sha256` is the content hash (indexed for duplicate detection).
 *   - `byte_size` is the file size in bytes.
 *   - `width`/`height` are populated for raster images when readable.
 *
 * Migration 0050. Additive and idempotent: the sync script upserts by `path`
 * and never deletes rows for files that still exist.
 */
export const brandAsset = pgTable(
  "brand_asset",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** POSIX path relative to `Visual Identity/`, e.g. `Assets/Logo/logo.svg`. */
    path: text("path").notNull(),
    /** Top-level bucket: `Assets`, `root`, etc. */
    category: text("category").notNull(),
    /** Pack/folder name when the file lives inside a named pack. */
    pack: text("pack"),
    /** File name including extension. */
    filename: text("filename").notNull(),
    /** Lower-case extension without the dot (`webp`, `png`, `svg`, …). */
    ext: text("ext").notNull(),
    /** Best-effort MIME type derived from the extension. */
    mime: text("mime").notNull(),
    /** File size in bytes. */
    byteSize: integer("byte_size").notNull(),
    /** Lower-case hex SHA-256 of the file content. */
    sha256: text("sha256").notNull(),
    /** Raster image width in pixels, when known. */
    width: integer("width"),
    /** Raster image height in pixels, when known. */
    height: integer("height"),
    /** Whether the asset is safe to serve publicly (no raw brandbook source). */
    isPublic: boolean("is_public").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("brand_asset_path_uq").on(t.path),
    index("brand_asset_sha256_idx").on(t.sha256),
    index("brand_asset_category_idx").on(t.category),
    index("brand_asset_ext_idx").on(t.ext),
    check("brand_asset_byte_size_chk", sql`${t.byteSize} >= 0`),
    check("brand_asset_sha256_chk", sql`${t.sha256} ~ '^[0-9a-f]{64}$'`),
  ],
);
