import { beforeEach, describe, expect, it } from "vitest";
import {
  bumpSessionEpoch,
  currentSessionEpoch,
  isSessionEpochCurrent,
  resetSessionEpoch,
} from "./session-epoch";

describe("SE04 — session epoch", () => {
  beforeEach(() => resetSessionEpoch());

  it("starts at zero and stays current until bumped", () => {
    const captured = currentSessionEpoch();
    expect(isSessionEpochCurrent(captured)).toBe(true);
  });

  it("a response captured before logout is stale after the bump", () => {
    const captured = currentSessionEpoch();
    bumpSessionEpoch();
    expect(isSessionEpochCurrent(captured)).toBe(false);
  });

  it("a response captured after logout is current again", () => {
    bumpSessionEpoch();
    const captured = currentSessionEpoch();
    expect(isSessionEpochCurrent(captured)).toBe(true);
  });

  it("every bump invalidates all earlier captures", () => {
    const a = currentSessionEpoch();
    bumpSessionEpoch();
    const b = currentSessionEpoch();
    bumpSessionEpoch();
    expect(isSessionEpochCurrent(a)).toBe(false);
    expect(isSessionEpochCurrent(b)).toBe(false);
  });
});
