import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { devResetUserStore, devCreateUser, devSetUserHandle } from "../auth/dev-store";
import { devResetProfileStore, devUpsertProfile } from "./dev-store";
import { updateMyVisibility } from "./visibility.usecase";
import { buildPublicProfileView } from "./public-view";
import { devResetPlanStore, devCreatePlan } from "../plan/dev-store";
import { devResetMagazineStore } from "../magazine/dev-store";
import { createMemory, submitMemoryForPublication, reviewMemory } from "../magazine/memory.usecase";
import type { MagazineActor } from "../magazine/editorial.usecase";

const reviewer: MagazineActor = { userId: "u_review", permissions: ["story.review.submitted"] };

beforeEach(() => {
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
  devResetUserStore();
  devResetProfileStore();
  devResetPlanStore();
  devResetMagazineStore();
});

afterEach(() => {
  delete process.env.AUTH_DEV_MODE;
});

describe("buildPublicProfileView «نمایش برای دیگران» (PR07)", () => {
  it("defaults are privacy-first: bio, city, birthDate and activities are null", async () => {
    const u = devCreateUser({ identifierHash: "pv1", isEmail: false, displayName: "سارا" });
    devSetUserHandle(u.id, "sara");
    devUpsertProfile(u.id, {
      firstNameFa: "سارا",
      lastNameFa: "احمدی",
      bio: "معرفی خصوصی",
      cityFa: "تهران",
      provinceFa: "تهران",
      birthDate: "1995-03-21",
    });

    const view = await buildPublicProfileView(u.id);
    expect(view.displayName).toBe("سارا احمدی");
    expect(view.handle).toBe("sara");
    expect(view.bio).toBeNull();
    expect(view.city).toBeNull();
    expect(view.province).toBeNull();
    expect(view.birthDate).toBeNull();
    expect(view.activities).toBeNull();
  });

  it("a field the owner makes public appears in the preview", async () => {
    const u = devCreateUser({ identifierHash: "pv2", isEmail: false, displayName: "سارا" });
    devUpsertProfile(u.id, {
      bio: "معرفی عمومی",
      cityFa: "تهران",
      provinceFa: "تهران",
      birthDate: "1995-03-21",
    });
    await updateMyVisibility(u.id, { bio: "public", city: "public", birthDate: "public" });

    const view = await buildPublicProfileView(u.id);
    expect(view.bio).toBe("معرفی عمومی");
    expect(view.city).toBe("تهران، تهران");
    expect(view.birthDate).toBe("1995-03-21");
  });

  it("hiding name and handle redacts them to null for others", async () => {
    const u = devCreateUser({ identifierHash: "pv3", isEmail: false, displayName: "سارا" });
    devSetUserHandle(u.id, "sara");
    await updateMyVisibility(u.id, { name: "private", handle: "private" });

    const view = await buildPublicProfileView(u.id);
    expect(view.displayName).toBeNull();
    expect(view.handle).toBeNull();
  });

  it("activities only include public published plans, never private or draft ones", async () => {
    const u = devCreateUser({ identifierHash: "pv4", isEmail: false, displayName: "سارا" });
    await updateMyVisibility(u.id, { activities: "public" });
    const base = {
      hostId: u.id,
      description: null,
      world: "food",
      deliveryMode: "onsite" as const,
      priceModel: "free" as const,
      joinPolicy: "open" as const,
      hostModel: "individual" as const,
      capacity: null,
    };
    devCreatePlan({ ...base, title: "پلن عمومی", visibility: "public", status: "published" });
    devCreatePlan({ ...base, title: "پلن خصوصی", visibility: "private", status: "published" });
    devCreatePlan({ ...base, title: "پیش‌نویس", visibility: "public", status: "draft" });

    const view = await buildPublicProfileView(u.id);
    expect(view.activities?.map((a) => a.title)).toEqual(["پلن عمومی"]);
  });

  it("private memories never appear; only the consented public snapshot does", async () => {
    const u = devCreateUser({ identifierHash: "pv5", isEmail: false, displayName: "سارا" });
    const actor: MagazineActor = { userId: u.id, permissions: [] };

    const privateOnly = await createMemory(
      { title: "خاطرهٔ خصوصی", body: "متن خصوصی" },
      actor,
    );
    const published = await createMemory(
      { title: "خاطرهٔ من", body: "متن خصوصی خاطره" },
      actor,
    );
    await submitMemoryForPublication(
      {
        memoryId: published.id,
        publicTitle: "نسخهٔ عمومی",
        publicBody: "متن عمومیِ پاک‌شده",
        consent: true,
      },
      actor,
    );
    await reviewMemory({ memoryId: published.id, decision: "approve" }, reviewer);

    const view = await buildPublicProfileView(u.id);
    expect(view.memories.map((m) => m.id)).toEqual([published.id]);
    expect(view.memories[0]?.title).toBe("نسخهٔ عمومی");
    expect(view.memories[0]?.body).toBe("متن عمومیِ پاک‌شده");
    expect(view.memories.some((m) => m.id === privateOnly.id)).toBe(false);
  });

  it("never includes sensitive identity data (national id, father name, email)", async () => {
    const u = devCreateUser({ identifierHash: "pv6", isEmail: false, displayName: "سارا" });
    devUpsertProfile(u.id, {
      firstNameFa: "سارا",
      fatherNameFa: "پدر",
      nationalIdEnc: "0012345678",
      bio: "معرفی",
    });
    await updateMyVisibility(u.id, { bio: "public" });

    const view = await buildPublicProfileView(u.id);
    const json = JSON.stringify(view);
    expect(json).not.toContain("0012345678");
    expect(json).not.toContain("پدر");
    expect(json).not.toContain("email");
  });

  it("friends is reported honestly as unavailable (no friends model exists)", async () => {
    const u = devCreateUser({ identifierHash: "pv7", isEmail: false, displayName: "سارا" });
    const view = await buildPublicProfileView(u.id);
    expect(view.friends.available).toBe(false);
    expect(view.friends.note.length).toBeGreaterThan(0);
  });

  it("requires a user id", async () => {
    await expect(buildPublicProfileView("")).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
