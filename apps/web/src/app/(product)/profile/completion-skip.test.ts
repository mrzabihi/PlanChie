import { describe, expect, it } from "vitest";
import {
  COMPLETION_SKIP_KEY,
  isCompletionSkipped,
  markCompletionSkipped,
  type SkipStorage,
} from "./completion-skip";

function memoryStorage(): SkipStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      data.set(k, v);
    },
  };
}

describe("completion skip (PR02)", () => {
  it("is not skipped by default", () => {
    expect(isCompletionSkipped(memoryStorage())).toBe(false);
  });

  it("marks the optional step skipped and reads it back", () => {
    const s = memoryStorage();
    markCompletionSkipped(s);
    expect(s.data.get(COMPLETION_SKIP_KEY)).toBe("1");
    expect(isCompletionSkipped(s)).toBe(true);
  });

  it("tolerates unavailable storage (private mode / blocked cookies)", () => {
    expect(isCompletionSkipped(null)).toBe(false);
    expect(isCompletionSkipped(undefined)).toBe(false);
    expect(() => markCompletionSkipped(null)).not.toThrow();
  });

  it("tolerates a storage that throws", () => {
    const throwing: SkipStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(isCompletionSkipped(throwing)).toBe(false);
    expect(() => markCompletionSkipped(throwing)).not.toThrow();
  });
});
