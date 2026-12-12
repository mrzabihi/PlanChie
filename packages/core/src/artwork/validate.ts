/**
 * Persisted-artwork validation (§7 technical contract + non-negotiable #6).
 *
 * `art_choice` is a JSONB column that stores a *reference*, never the binary.
 * This module is the single gate that turns an untrusted value (client payload
 * or a raw DB row) into a well-typed `ArtChoice`. Shape is enforced strictly;
 * a sticker id's *membership* in the registry is checked at the web boundary
 * against the loaded index (the core package is index-agnostic), and `resolveArt`
 * degrades gracefully if an id is ever missing at render time. The registry now
 * merges NO 5 (ids 1–448) and NO 6 (ids 449–816) — 838 stickers total.
 */
import { z } from "zod";
import { STICKER_VERSION, type ArtChoice } from "./types";

/** The only shapes a persisted `art_choice` may take. */
export const artChoiceSchema = z.discriminatedUnion("kind", [
  // revert to deterministic auto-suggestion
  z.object({ kind: z.literal("auto") }),
  // an explicit sticker from the 448-set
  z.object({
    kind: z.literal("sticker"),
    id: z.number().int().positive(),
    version: z.literal(STICKER_VERSION),
  }),
  // a user upload — only the media-layer key
  z.object({ kind: z.literal("upload"), key: z.string().trim().min(1).max(256) }),
  // explicitly no artwork
  z.object({ kind: z.literal("none") }),
]);

export type ArtChoiceInput = z.infer<typeof artChoiceSchema>;

/**
 * Parse + validate an untrusted value into an `ArtChoice`.
 * Returns `null` for anything that isn't a well-formed choice (and for the
 * "not set" value `null`/`undefined`, which is treated as auto at render time).
 */
export function parseArtChoice(value: unknown): ArtChoice | null {
  if (value === null || value === undefined) return null;
  const r = artChoiceSchema.safeParse(value);
  return r.success ? (r.data as ArtChoice) : null;
}
