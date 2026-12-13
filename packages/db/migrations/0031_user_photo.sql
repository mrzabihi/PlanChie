-- Uploaded profile photo (cleaned bytes, EXIF stripped before write).
-- One row per user; a new upload replaces the previous row. Served only through
-- an owner-scoped API route, never a public static path.
CREATE TABLE IF NOT EXISTS "user_photo" (
  "user_id" uuid PRIMARY KEY NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "data" bytea NOT NULL,
  "mime" text NOT NULL,
  "byte_size" text NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "user_photo_updated_idx" ON "user_photo" ("updated_at");
