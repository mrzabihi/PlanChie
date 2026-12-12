import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { devCreatePlan, devListPublishedPublic } from "../plan/dev-store";
import { collectDiscoveryContentSnapshot, collectDiscoveryPlans } from "./source";

const NOW = Date.UTC(2026, 11, 7, 10, 0, 0);
const prev = process.env.AUTH_DEV_MODE;

beforeAll(() => {
  process.env.AUTH_DEV_MODE = "1";
});
afterAll(() => {
  if (prev === undefined) delete process.env.AUTH_DEV_MODE;
  else process.env.AUTH_DEV_MODE = prev;
});

/**
 * Privacy by default (TD-12 / non-negotiable #7): a private plan must never
 * leak into the discovery read path, the content snapshot, or any count —
 * even when its `status` is "published".
 */
describe("privacy by default — discovery read path", () => {
  it("never surfaces a private plan, regardless of published status", () => {
    const priv = devCreatePlan({
      hostId: "u-priv",
      title: "پلن خصوصی مخفی",
      description: null,
      world: "آرامش",
      deliveryMode: "onsite",
      visibility: "private",
      priceModel: "free",
      joinPolicy: "invite_only",
      hostModel: "individual",
      scope: "self",
      status: "published",
      capacity: null,
    });

    // 1. excluded from the published-public seam
    expect(devListPublishedPublic().some((p) => p.id === priv.id)).toBe(false);

    // 2. excluded from the discovery read
    const r = collectDiscoveryPlans({}, NOW);
    expect(r.items.some((p) => p.id === priv.id)).toBe(false);

    // 3. excluded from the content operations snapshot
    const s = collectDiscoveryContentSnapshot(NOW);
    expect(s.items.some((p) => p.id === priv.id)).toBe(false);
  });
});
