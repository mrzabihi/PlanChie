import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { collectDiscoveryContentSnapshot, collectDiscoveryPlans, collectSurprise } from "./source";

const NOW = Date.UTC(2026, 11, 7, 10, 0, 0);
const prev = process.env.AUTH_DEV_MODE;

beforeAll(() => {
  process.env.AUTH_DEV_MODE = "1";
});
afterAll(() => {
  if (prev === undefined) delete process.env.AUTH_DEV_MODE;
  else process.env.AUTH_DEV_MODE = prev;
});

describe("collectDiscoveryPlans — live derivation (TD-07)", () => {
  it("derives `live` from the server clock, not a hardcoded flag", () => {
    const r = collectDiscoveryPlans({}, NOW);
    // The two negative-offset seeds start before NOW and end after — genuinely live.
    expect(r.items.some((p) => p.live)).toBe(true);
  });

  it("`when=now` returns only live plans, all flagged live", () => {
    const r = collectDiscoveryPlans({ when: "now" }, NOW);
    expect(r.items.length).toBe(2);
    expect(r.items.every((p) => p.live)).toBe(true);
  });
});

describe("collectSurprise — live-first", () => {
  it("prefers a live plan with the honest live reason", () => {
    const s = collectSurprise({}, NOW);
    expect(s.plan?.live).toBe(true);
    expect(s.reason_fa).toContain("حالا در جریان");
  });
});

describe("collectDiscoveryContentSnapshot — content operations (TD-11)", () => {
  it("aggregates the demo universe with derived live + honest dataWired:false", () => {
    const s = collectDiscoveryContentSnapshot(NOW);
    expect(s.mode).toBe("demo");
    expect(s.dataWired).toBe(false);
    expect(s.total).toBe(s.items.length);
    expect(s.liveCount).toBe(2);
    expect(Object.keys(s.byWorld).length).toBeGreaterThan(0);
    expect(s.byDelivery.onsite + s.byDelivery.online + s.byDelivery.hybrid).toBe(s.total);
    expect(s.byPrice.free + s.byPrice.paid).toBe(s.total);
    expect(s.items.some((p) => p.live)).toBe(true);
  });
});
