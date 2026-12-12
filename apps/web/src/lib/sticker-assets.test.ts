import { describe, expect, it } from "vitest";
import {
  NEARBY_STICKERS,
  stickerAlt,
  stickerIconPath,
  stickerIndexForServer,
  stickerPath,
} from "./sticker-assets";

/**
 * Phase 4 — the registry-backed sticker resolver. Every semantic id used by a
 * page must resolve to a real asset path, so a re-sync can never leave a
 * dangling reference behind.
 */
describe("sticker-assets", () => {
  it("resolves every NEARBY_STICKERS id to a real path", () => {
    for (const [name, id] of Object.entries(NEARBY_STICKERS)) {
      const path = stickerPath(id);
      expect(path, `${name} (${id}) must resolve`).toBeTruthy();
      expect(path).toMatch(/^\/brand\/stickers\/v1\/webp\/\d{3}-.+\.webp$/);
    }
  });

  it("returns a Persian alt for every NEARBY_STICKERS id", () => {
    for (const id of Object.values(NEARBY_STICKERS)) {
      expect(stickerAlt(id).length).toBeGreaterThan(0);
    }
  });

  it("returns null for an unknown id (no fabricated path)", () => {
    expect(stickerPath(99999)).toBeNull();
    expect(stickerAlt(99999)).toBe("");
  });

  it("icon path falls back to the webp when no icon variant exists", () => {
    const icon = stickerIconPath(NEARBY_STICKERS.map);
    expect(icon).toBeTruthy();
    expect(icon).toMatch(/^\/brand\/stickers\/v1\//);
  });

  // The NO 6 pack (ids 449–816) must be a first-class citizen of the merged
  // registry — not a separate gallery. These ids are the ones wired into
  // TOPIC_STICKERS for Iranian destinations and adventure activities.
  it("resolves NO 6 pack ids (449–816) to real paths", () => {
    for (const id of [449, 452, 489, 724, 749, 786, 816]) {
      const path = stickerPath(id);
      expect(path, `NO 6 id ${id} must resolve`).toBeTruthy();
      expect(path).toMatch(/^\/brand\/stickers\/v1\/webp\/\d{3}-.+\.webp$/);
      expect(stickerAlt(id).length).toBeGreaterThan(0);
    }
  });

  it("the server index hands back RELATIVE paths (resolveArt adds the base)", () => {
    const idx = stickerIndexForServer();
    const rec = idx.get(449);
    expect(rec).not.toBeNull();
    // No leading slash and no /brand prefix — resolveArt prepends it.
    expect(rec!.path).toMatch(/^webp\/449-.+\.webp$/);
    expect(rec!.path!.startsWith("/")).toBe(false);
  });
});
