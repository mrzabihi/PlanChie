import { describe, expect, it } from "vitest";
import { parseArtChoice } from "./validate";

describe("parseArtChoice", () => {
  it("accepts a valid sticker choice", () => {
    const c = parseArtChoice({ kind: "sticker", id: 39, version: "v1" });
    expect(c).toEqual({ kind: "sticker", id: 39, version: "v1" });
  });

  it("accepts auto / none / upload", () => {
    expect(parseArtChoice({ kind: "auto" })).toEqual({ kind: "auto" });
    expect(parseArtChoice({ kind: "none" })).toEqual({ kind: "none" });
    expect(parseArtChoice({ kind: "upload", key: "media/abc.webp" })).toEqual({
      kind: "upload",
      key: "media/abc.webp",
    });
  });

  it("rejects a wrong version", () => {
    expect(parseArtChoice({ kind: "sticker", id: 39, version: "v2" })).toBeNull();
  });

  it("rejects a non-positive or non-integer id", () => {
    expect(parseArtChoice({ kind: "sticker", id: 0, version: "v1" })).toBeNull();
    expect(parseArtChoice({ kind: "sticker", id: -3, version: "v1" })).toBeNull();
    expect(parseArtChoice({ kind: "sticker", id: 1.5, version: "v1" })).toBeNull();
    expect(parseArtChoice({ kind: "sticker", id: "39", version: "v1" })).toBeNull();
  });

  it("rejects an unknown kind or extra shape", () => {
    expect(parseArtChoice({ kind: "sticker" })).toBeNull(); // missing id/version
    expect(parseArtChoice({ kind: "upload" })).toBeNull(); // missing key
    expect(parseArtChoice({ kind: "banana" })).toBeNull();
    expect(parseArtChoice("sticker")).toBeNull();
    expect(parseArtChoice(42)).toBeNull();
  });

  it("rejects an empty upload key", () => {
    expect(parseArtChoice({ kind: "upload", key: "   " })).toBeNull();
  });

  it("returns null for not-set values (auto at render time)", () => {
    expect(parseArtChoice(null)).toBeNull();
    expect(parseArtChoice(undefined)).toBeNull();
  });
});
