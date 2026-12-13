import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDraftPlan, getPlan, updateDraftPlan } from "./index";
import { devGetPlan } from "./dev-store";

/**
 * Owner directive 2026-12-13: three access levels, online/hybrid meeting link
 * with scheduled reveal, exact-address reveal time, and age/physical policy.
 * Dev no-DB path — the same validation the DB path runs.
 */

const HOST = "00000000-0000-4000-8000-0000000000bb";

beforeEach(() => {
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
});

afterEach(() => {
  delete process.env.AUTH_DEV_MODE;
});

async function makePlan(overrides: Record<string, unknown> = {}) {
  const { id } = await createDraftPlan(
    { title: "پلن دسترسی", deliveryMode: "onsite", ...overrides },
    { userId: HOST },
  );
  return id;
}

describe("visibility — three levels", () => {
  it("accepts confidential", async () => {
    const id = await makePlan({ visibility: "confidential" });
    expect(devGetPlan(id)?.visibility).toBe("confidential");
  });

  it("rejects an unknown level", async () => {
    await expect(makePlan({ visibility: "secret" })).rejects.toThrow();
  });
});

describe("online / hybrid meeting link", () => {
  it("stores the link and its reveal instant", async () => {
    const revealAt = "2026-12-20T16:00:00.000Z";
    const id = await makePlan({
      deliveryMode: "online",
      meetingLink: "https://meet.example.com/abc",
      meetingLinkRevealAt: revealAt,
    });
    const p = devGetPlan(id);
    expect(p?.meetingLink).toBe("https://meet.example.com/abc");
    expect(p?.meetingLinkRevealAt).toBe(revealAt);
  });

  it("rejects a non-URL meeting link", async () => {
    await expect(
      makePlan({ deliveryMode: "online", meetingLink: "not a url" }),
    ).rejects.toThrow();
  });

  it("surfaces the link through getPlan for the caller to gate", async () => {
    const id = await makePlan({
      deliveryMode: "hybrid",
      meetingLink: "https://meet.example.com/xyz",
    });
    const detail = await getPlan(id);
    expect(detail?.meetingLink).toBe("https://meet.example.com/xyz");
  });
});

describe("exact address + reveal", () => {
  it("stores the exact address and its reveal instant", async () => {
    const revealAt = "2026-12-20T15:00:00.000Z";
    const id = await makePlan({
      location: {
        venueName: "باغ",
        addressBand: "شرق تهران",
        addressExact: "خیابان نمونه، پلاک ۵",
        addressRevealAt: revealAt,
      },
    });
    const p = devGetPlan(id);
    expect(p?.location?.addressExact).toBe("خیابان نمونه، پلاک ۵");
    expect(p?.location?.addressRevealAt).toBe(revealAt);
  });

  it("exposes the exact address through getPlan for the caller to gate", async () => {
    const id = await makePlan({
      location: { venueName: "باغ", addressBand: "شرق تهران", addressExact: "پلاک ۵" },
    });
    const detail = await getPlan(id);
    expect(detail?.location?.addressExact).toBe("پلاک ۵");
  });
});

describe("age & physical policy", () => {
  it("stores age bounds, guardian flag and physical level", async () => {
    const id = await makePlan({
      ageMin: 18,
      ageMax: 60,
      requiresGuardian: true,
      physicalLevel: "moderate",
    });
    const p = devGetPlan(id);
    expect(p?.ageMin).toBe(18);
    expect(p?.ageMax).toBe(60);
    expect(p?.requiresGuardian).toBe(true);
    expect(p?.physicalLevel).toBe("moderate");
  });

  it("rejects an inverted age range", async () => {
    await expect(makePlan({ ageMin: 40, ageMax: 18 })).rejects.toThrow();
  });

  it("rejects an unknown physical level", async () => {
    await expect(makePlan({ physicalLevel: "impossible" })).rejects.toThrow();
  });
});

describe("update-draft carries the new fields", () => {
  it("patches the meeting link and reveal time", async () => {
    const id = await makePlan({ deliveryMode: "online" });
    await updateDraftPlan(
      id,
      { meetingLink: "https://meet.example.com/new", meetingLinkRevealAt: "2026-12-20T16:00:00.000Z" },
      { userId: HOST },
    );
    expect(devGetPlan(id)?.meetingLink).toBe("https://meet.example.com/new");
  });

  it("patches the exact address", async () => {
    const id = await makePlan({});
    await updateDraftPlan(
      id,
      { location: { venueName: "باغ", addressBand: "شرق", addressExact: "پلاک ۹" } },
      { userId: HOST },
    );
    expect(devGetPlan(id)?.location?.addressExact).toBe("پلاک ۹");
  });
});
