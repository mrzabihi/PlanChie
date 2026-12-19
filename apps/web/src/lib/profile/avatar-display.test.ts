import { describe, it, expect } from "vitest";
import { resolveAvatar } from "./avatar-display";

describe("resolveAvatar (PR05)", () => {
  it("renders a default avatar path as an image", () => {
    expect(resolveAvatar("/brand/avatars/01-thoughtful-man.webp", "علی")).toEqual({
      kind: "image",
      src: "/brand/avatars/01-thoughtful-man.webp",
    });
  });

  it("renders the owner photo route as an image", () => {
    expect(resolveAvatar("/api/profile/photo", "علی")).toEqual({
      kind: "image",
      src: "/api/profile/photo",
    });
  });

  it("renders an initials token with its colour and the name's first letter", () => {
    expect(resolveAvatar("initials:c6a154", "سارا")).toEqual({
      kind: "initials",
      color: "#c6a154",
      letter: "س",
    });
  });

  it("falls back to the first letter when there is no avatar", () => {
    expect(resolveAvatar(null, "مریم")).toEqual({ kind: "letter", letter: "م" });
    expect(resolveAvatar("", "")).toEqual({ kind: "letter", letter: "پ" });
  });

  it("never renders an external URL (no image beacons)", () => {
    expect(resolveAvatar("https://evil.example/x.png", "علی")).toEqual({
      kind: "letter",
      letter: "ع",
    });
    expect(resolveAvatar("//evil.example/x.png", "علی")).toEqual({
      kind: "letter",
      letter: "ع",
    });
  });
});
