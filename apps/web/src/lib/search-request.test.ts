import { describe, expect, it } from "vitest";
import {
  isComposing,
  SEARCH_DEBOUNCE_MS,
  SearchRequestGate,
  shouldFetchQuery,
} from "./search-request";

describe("SR03 — SearchRequestGate ordering", () => {
  it("only the latest request is accepted", () => {
    const gate = new SearchRequestGate();
    const first = gate.begin();
    const second = gate.begin();
    expect(gate.isLatest(first.id)).toBe(false);
    expect(gate.isLatest(second.id)).toBe(true);
  });

  it("starting a new request aborts the previous one", () => {
    const gate = new SearchRequestGate();
    const first = gate.begin();
    expect(first.signal.aborted).toBe(false);
    gate.begin();
    expect(first.signal.aborted).toBe(true);
  });

  it("abort() cancels the in-flight request", () => {
    const gate = new SearchRequestGate();
    const t = gate.begin();
    gate.abort();
    expect(t.signal.aborted).toBe(true);
  });

  it("sequence numbers are monotonic", () => {
    const gate = new SearchRequestGate();
    const a = gate.begin();
    const b = gate.begin();
    const c = gate.begin();
    expect(a.id).toBeLessThan(b.id);
    expect(b.id).toBeLessThan(c.id);
  });
});

describe("SR03 — Enter dedupe", () => {
  it("submits a new query once", () => {
    const gate = new SearchRequestGate();
    expect(gate.shouldSubmit("کتاب")).toBe(true);
    expect(gate.shouldSubmit("کتاب")).toBe(false);
  });

  it("trims before comparing", () => {
    const gate = new SearchRequestGate();
    expect(gate.shouldSubmit("کتاب")).toBe(true);
    expect(gate.shouldSubmit("  کتاب  ")).toBe(false);
  });

  it("a different query submits again", () => {
    const gate = new SearchRequestGate();
    expect(gate.shouldSubmit("کتاب")).toBe(true);
    expect(gate.shouldSubmit("سینما")).toBe(true);
  });

  it("resetSubmit allows re-submitting the same query after a clear", () => {
    const gate = new SearchRequestGate();
    expect(gate.shouldSubmit("کتاب")).toBe(true);
    gate.resetSubmit();
    expect(gate.shouldSubmit("کتاب")).toBe(true);
  });
});

describe("SR03 — composition and empty queries", () => {
  it("detects an active IME composition", () => {
    expect(isComposing({ isComposing: true }, false)).toBe(true);
    expect(isComposing({ isComposing: false }, true)).toBe(true);
    expect(isComposing({ isComposing: false }, false)).toBe(false);
    expect(isComposing(undefined, false)).toBe(false);
  });

  it("does not fetch for an empty or whitespace query", () => {
    expect(shouldFetchQuery("")).toBe(false);
    expect(shouldFetchQuery("   ")).toBe(false);
    expect(shouldFetchQuery("کتاب")).toBe(true);
  });

  it("debounce window is a positive number", () => {
    expect(SEARCH_DEBOUNCE_MS).toBeGreaterThan(0);
  });
});
