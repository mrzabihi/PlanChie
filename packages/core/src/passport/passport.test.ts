import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { devResetPassportStore } from "./dev-store";
import { decideStamp, listStamps } from "./usecase";
import type { StampTarget } from "./types";

const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 7, 10, 0, 0);

function target(planId: string, world: string | null = "طبیعت", endsAt = NOW - HOUR): StampTarget {
  return { planId, world, endsAt: new Date(endsAt).toISOString() };
}

describe("passport (J4)", () => {
  beforeEach(() => {
    process.env.AUTH_DEV_MODE = "1";
    devResetPassportStore();
  });

  afterEach(() => {
    delete process.env.AUTH_DEV_MODE;
    devResetPassportStore();
  });

  it("one stamp per (user, experience): double «مهرش کن» → 1 row", async () => {
    const t = target("p1");
    decideStamp("u1", t, "earned", NOW);
    decideStamp("u1", t, "earned", NOW); // idempotent — no duplicate
    expect(await listStamps("u1")).toHaveLength(1);
  });

  it("no confirmation → zero stamps (skipped / deferred)", async () => {
    const t = target("p1");
    decideStamp("u1", t, "skipped", NOW);
    decideStamp("u1", t, "deferred", NOW);
    expect(await listStamps("u1")).toHaveLength(0);
  });

  it("cannot stamp an experience that has not ended", async () => {
    const future = target("p2", "طبیعت", NOW + HOUR);
    const r = decideStamp("u1", future, "earned", NOW);
    expect(r.stamp).toBeNull();
    expect(r.reason_fa).toContain("تمام نشده");
    expect(await listStamps("u1")).toHaveLength(0);
  });

  it("cannot stamp a plan with no end time", () => {
    const r = decideStamp("u1", { planId: "p3", world: "طبیعت", endsAt: null }, "earned", NOW);
    expect(r.stamp).toBeNull();
    expect(r.reason_fa).toContain("تمام نشده");
  });

  it("privacy: others' passports are never listed", async () => {
    decideStamp("u1", target("p1"), "earned", NOW);
    decideStamp("u2", target("p2"), "earned", NOW);
    expect((await listStamps("u1")).map((s) => s.planId)).toEqual(["p1"]);
    expect(await listStamps("u3")).toHaveLength(0);
  });

  it("records the world at earn time", () => {
    const r = decideStamp("u1", target("p1", "شبانه"), "earned", NOW);
    expect(r.stamp?.world).toBe("شبانه");
  });

  it("sorts newest first", async () => {
    decideStamp("u1", target("p-old", "طبیعت", NOW - 2 * HOUR), "earned", NOW - HOUR);
    decideStamp("u1", target("p-new", "طبیعت", NOW - HOUR), "earned", NOW);
    expect((await listStamps("u1")).map((s) => s.planId)).toEqual(["p-new", "p-old"]);
  });
});
