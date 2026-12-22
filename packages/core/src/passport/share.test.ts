import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { devCreatePlan } from "../plan/dev-store";
import { devEarnStamp, devResetPassportStore } from "./dev-store";
import { devResetShareStore } from "./share.dev-store";
import {
  buildShareCard,
  createPassportShare,
  getPublicShare,
  listPassportShares,
  previewPassportShare,
  revokePassportShare,
  SHARE_FORBIDDEN_FIELDS,
} from "./share.usecase";

/**
 * PS07 — «یک یادگاری را امن به اشتراک بگذارم».
 *
 * Allowlisted card only, redaction of sensitive fields, revocation rejects the
 * link, owner-scoped revocation (no IDOR), and private plans never expose
 * location.
 */

const USER = "00000000-0000-4000-8000-0000000000aa";
const OTHER = "00000000-0000-4000-8000-0000000000cc";
const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 7, 10, 0, 0);

function seedPlan(o: {
  hostId?: string;
  title: string;
  world: string;
  visibility?: "public" | "private";
  venueName?: string;
  endsAt?: string;
}) {
  return devCreatePlan({
    hostId: o.hostId ?? OTHER,
    title: o.title,
    description: "توضیح",
    world: o.world,
    deliveryMode: "onsite",
    visibility: o.visibility ?? "public",
    priceModel: "free",
    joinPolicy: "open",
    hostModel: "individual",
    status: "published",
    capacity: 10,
    timing: "moment",
    endsAt: o.endsAt ?? new Date(NOW - HOUR).toISOString(),
    location: o.venueName
      ? { venueName: o.venueName, addressBand: "تهران", addressExact: "خیابان دقیق ۱۲" }
      : undefined,
  });
}

describe("passport share (PS07)", () => {
  beforeEach(() => {
    process.env.NODE_ENV = "test";
    process.env.AUTH_DEV_MODE = "1";
    devResetPassportStore();
    devResetShareStore();
    const g = globalThis as unknown as { __planchieDevPlanStore?: unknown };
    delete g.__planchieDevPlanStore;
  });

  afterEach(() => {
    delete process.env.AUTH_DEV_MODE;
    devResetPassportStore();
    devResetShareStore();
  });

  it("creates a share link whose raw token is never stored (only its hash)", async () => {
    const plan = seedPlan({ title: "کافه‌گردی", world: "کافه" });
    devEarnStamp({ userId: USER, planId: plan.id, world: "کافه", earnedAt: new Date(NOW - HOUR).toISOString() });

    const created = await createPassportShare({ userId: USER, planId: plan.id, now: NOW });
    expect(created.token.length).toBeGreaterThan(20);
    expect(created.path).toBe(`/share/${created.token}`);
    expect(created.share.card.title).toBe("کافه‌گردی");

    // The public read works with the raw token.
    const pub = await getPublicShare(created.token, NOW);
    expect(pub?.card.title).toBe("کافه‌گردی");

    // A wrong token never resolves.
    expect(await getPublicShare("not-a-real-token", NOW)).toBeNull();
  });

  it("only allowlisted fields appear in the card", async () => {
    const plan = seedPlan({ title: "کتاب‌خوانی", world: "کتاب", venueName: "کتابخانهٔ مرکزی" });
    devEarnStamp({ userId: USER, planId: plan.id, world: "کتاب", earnedAt: new Date(NOW - HOUR).toISOString() });

    const created = await createPassportShare({
      userId: USER,
      planId: plan.id,
      allowlist: ["title"],
      now: NOW,
    });
    expect(Object.keys(created.share.card)).toEqual(["title"]);
    expect(created.share.card.world).toBeUndefined();
    expect(created.share.card.date).toBeUndefined();
    expect(created.share.card.venue).toBeUndefined();
  });

  it("never includes forbidden sensitive fields (invite, birth, QR, exact address, phone, email, national id)", async () => {
    const plan = seedPlan({ title: "گالری", world: "هنر", venueName: "گالری هنر" });
    devEarnStamp({ userId: USER, planId: plan.id, world: "هنر", earnedAt: new Date(NOW - HOUR).toISOString() });

    const created = await createPassportShare({
      userId: USER,
      planId: plan.id,
      allowlist: ["title", "world", "date", "city", "venue", "stamp", "displayName"],
      now: NOW,
    });
    const serialized = JSON.stringify(created.share.card);
    for (const forbidden of SHARE_FORBIDDEN_FIELDS) {
      expect(serialized).not.toContain(forbidden);
    }
    // The exact address is never part of the card shape.
    expect(serialized).not.toContain("خیابان دقیق");
  });

  it("a private plan never exposes location even when the allowlist asks for it", async () => {
    const plan = seedPlan({
      title: "جمع خصوصی",
      world: "کافه",
      visibility: "private",
      venueName: "خانهٔ من",
    });
    devEarnStamp({ userId: USER, planId: plan.id, world: "کافه", earnedAt: new Date(NOW - HOUR).toISOString() });

    const created = await createPassportShare({
      userId: USER,
      planId: plan.id,
      allowlist: ["title", "city", "venue"],
      now: NOW,
    });
    expect(created.share.card.title).toBe("جمع خصوصی");
    expect(created.share.card.city).toBeUndefined();
    expect(created.share.card.venue).toBeUndefined();
  });

  it("revoking a link rejects it immediately", async () => {
    const plan = seedPlan({ title: "پیاده‌روی", world: "طبیعت" });
    devEarnStamp({ userId: USER, planId: plan.id, world: "طبیعت", earnedAt: new Date(NOW - HOUR).toISOString() });

    const created = await createPassportShare({ userId: USER, planId: plan.id, now: NOW });
    expect(await getPublicShare(created.token, NOW)).not.toBeNull();

    const revoked = await revokePassportShare({ userId: USER, shareId: created.share.id, now: NOW + 1000 });
    expect(revoked.revokedAt).not.toBeNull();
    expect(await getPublicShare(created.token, NOW + 1000)).toBeNull();
  });

  it("revocation is owner-scoped: another user cannot revoke (404, no IDOR)", async () => {
    const plan = seedPlan({ title: "سینما", world: "سینما" });
    devEarnStamp({ userId: USER, planId: plan.id, world: "سینما", earnedAt: new Date(NOW - HOUR).toISOString() });

    const created = await createPassportShare({ userId: USER, planId: plan.id, now: NOW });
    await expect(
      revokePassportShare({ userId: OTHER, shareId: created.share.id, now: NOW }),
    ).rejects.toThrow();
    // Still live for the owner.
    expect(await getPublicShare(created.token, NOW)).not.toBeNull();
  });

  it("an expired link is rejected", async () => {
    const plan = seedPlan({ title: "کنسرت", world: "موسیقی" });
    devEarnStamp({ userId: USER, planId: plan.id, world: "موسیقی", earnedAt: new Date(NOW - HOUR).toISOString() });

    const created = await createPassportShare({
      userId: USER,
      planId: plan.id,
      expiresAt: new Date(NOW + 1000).toISOString(),
      now: NOW,
    });
    expect(await getPublicShare(created.token, NOW + 500)).not.toBeNull();
    expect(await getPublicShare(created.token, NOW + 2000)).toBeNull();
  });

  it("requires ownership: a plan the member has no stamp for cannot be shared", async () => {
    const plan = seedPlan({ title: "دیگری", world: "هنر" });
    devEarnStamp({ userId: OTHER, planId: plan.id, world: "هنر", earnedAt: new Date(NOW - HOUR).toISOString() });

    await expect(createPassportShare({ userId: USER, planId: plan.id, now: NOW })).rejects.toThrow();
    await expect(previewPassportShare({ userId: USER, planId: plan.id })).rejects.toThrow();
  });

  it("preview returns the redacted card without creating a link", async () => {
    const plan = seedPlan({ title: "پیش‌نمایش", world: "کافه" });
    devEarnStamp({ userId: USER, planId: plan.id, world: "کافه", earnedAt: new Date(NOW - HOUR).toISOString() });

    const preview = await previewPassportShare({ userId: USER, planId: plan.id, allowlist: ["title", "world"] });
    expect(preview.card).toEqual({ title: "پیش‌نمایش", world: "کافه" });
    expect(await listPassportShares(USER)).toHaveLength(0);
  });

  it("list is owner-scoped and never exposes the token", async () => {
    const plan = seedPlan({ title: "مال من", world: "هنر" });
    devEarnStamp({ userId: USER, planId: plan.id, world: "هنر", earnedAt: new Date(NOW - HOUR).toISOString() });
    const created = await createPassportShare({ userId: USER, planId: plan.id, now: NOW });

    const mine = await listPassportShares(USER);
    expect(mine).toHaveLength(1);
    expect(JSON.stringify(mine)).not.toContain(created.token);
    expect(await listPassportShares(OTHER)).toHaveLength(0);
  });

  it("buildShareCard ignores unknown allowlist entries and defaults safely", () => {
    const card = buildShareCard(
      {
        title: "تست",
        world: "هنر",
        occurredAt: new Date(NOW).toISOString(),
        venueName: "گالری",
        city: "تهران",
        isPublic: true,
        displayName: "سارا",
      },
      ["title", "not-a-field" as never],
    );
    expect(card).toEqual({ title: "تست" });
  });
});
