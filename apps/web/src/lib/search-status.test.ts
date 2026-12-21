import { describe, expect, it } from "vitest";
import {
  buildRetryParams,
  classifySearchError,
  classifySearchResponse,
  isEmptyState,
  isFailureState,
} from "./search-status";

describe("SR08 — response classification", () => {
  it("429 is rate_limited, not error", () => {
    expect(classifySearchResponse(429)).toBe("rate_limited");
  });

  it("2xx is ok", () => {
    expect(classifySearchResponse(200)).toBe("ok");
    expect(classifySearchResponse(204)).toBe("ok");
  });

  it("other failures are error", () => {
    expect(classifySearchResponse(500)).toBe("error");
    expect(classifySearchResponse(503)).toBe("error");
    expect(classifySearchResponse(404)).toBe("error");
  });

  it("an abort is ignored, a real rejection is an error", () => {
    const abort = new Error("aborted");
    abort.name = "AbortError";
    expect(classifySearchError(abort)).toBe("aborted");
    expect(classifySearchError(new TypeError("Failed to fetch"))).toBe("error");
    expect(classifySearchError("boom")).toBe("error");
  });
});

describe("SR08 — empty vs failure states are distinct", () => {
  it("only a successful zero-result answer is empty", () => {
    expect(isEmptyState("ready", 0)).toBe(true);
    expect(isEmptyState("ready", 3)).toBe(false);
    expect(isEmptyState("error", 0)).toBe(false);
    expect(isEmptyState("rate_limited", 0)).toBe(false);
    expect(isEmptyState("loading", 0)).toBe(false);
  });

  it("error and rate_limited are failure states", () => {
    expect(isFailureState("error")).toBe(true);
    expect(isFailureState("rate_limited")).toBe(true);
    expect(isFailureState("ready")).toBe(false);
    expect(isFailureState("idle")).toBe(false);
  });
});

describe("SR08 — retry preserves query and filter", () => {
  it("re-issues the same query and scope", () => {
    const params = buildRetryParams("  شب شعر  ", "channel");
    expect(params.get("q")).toBe("شب شعر");
    expect(params.get("scope")).toBe("channel");
  });

  it("omits scope when it is all", () => {
    const params = buildRetryParams("یوگا", "all");
    expect(params.get("q")).toBe("یوگا");
    expect(params.get("scope")).toBeNull();
  });
});
